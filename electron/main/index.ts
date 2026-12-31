import { app, BrowserWindow, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { broadcastToRenderer, registerIpcHandlers } from './ipc-handlers';
import { AlphaOsuService } from './services/alphaosu';
import { CuratedLibraryService, resolveCuratedDataPath } from './services/curated-library';
import { DownloadManager } from './services/download-manager';
import {
  detectLazerInstallation,
  detectOsuInstallation,
  LocalOsuService,
  spawnOszInLazer,
} from './services/local-osu';
import { OsuSearchService } from './services/osu-search';
import { AppStore } from './services/store';

let mainWindow: BrowserWindow | null = null;

function isDevServerAvailable(): boolean {
  return process.env.KEYDROP_DEV === '1' || !app.isPackaged && fs.existsSync(path.resolve(process.cwd(), 'vite.config.mts')) && !fs.existsSync(path.resolve(__dirname, '../../../dist/index.html'));
}

async function createMainWindow(store: AppStore): Promise<BrowserWindow> {
  const settings = store.getSettings();
  const win = new BrowserWindow({
    width: 1300,
    height: 840,
    minWidth: 1040,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: settings.theme === 'dark' ? '#0d1017' : '#f5f6f8',
    title: settings.language === 'en' ? 'KEYDROP — osu!mania downloader' : 'KEYDROP — Osu!Mania 谱面下载器',
    webPreferences: {
      preload: path.resolve(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        void shell.openExternal(url);
      }
    } catch {
      // ignore
    }
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || (isDevServerAvailable() ? 'http://localhost:5173' : '');
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    const prodHtml = path.resolve(__dirname, '../../../dist/index.html');
    void win.loadFile(prodHtml);
  }

  return win;
}

async function bootstrap(): Promise<void> {
  const userDataDir = app.getPath('userData');
  const defaultDownloadDir = path.join(app.getPath('documents'), 'KEYDROP-Downloads');
  const store = new AppStore(userDataDir, defaultDownloadDir);
  const localOsu = new LocalOsuService();
  const search = new OsuSearchService(store);
  const curated = new CuratedLibraryService(resolveCuratedDataPath(), localOsu, search);
  const alphaosu = new AlphaOsuService(fetch, search, (user) => {
    store.updateSettings({
      alphaUsername: user?.username ?? '',
      alphaSession: user,
    });
  });

  const downloads = new DownloadManager(store, localOsu, {
    lazerLauncher: async (oszPath) => {
      const curSettings = store.getSettings();
      if (curSettings.lazerExePath) {
        await spawnOszInLazer(oszPath, curSettings.lazerExePath);
      } else {
        const error = await shell.openPath(oszPath);
        if (error) throw new Error(error);
      }
    },
    onQueueUpdated: (tasks) => {
      broadcastToRenderer(() => mainWindow, 'downloads:queueUpdated', tasks);
    },
    onOwnedUpdated: () => {
      broadcastToRenderer(() => mainWindow, 'localOsu:ownedUpdated', localOsu.getStatus());
    },
  });

  // Restore persisted AlphaOsu session so user doesn't need to re-login on restart
  let settings = store.getSettings();
  if (settings.alphaSession?.uid) {
    alphaosu.restoreSession(settings.alphaSession);
  }

  // Auto-detect osu! stable & lazer installations if not yet configured
  if (!settings.lazerExePath) {
    const detectedLazer = detectLazerInstallation();
    if (detectedLazer?.exePath) {
      settings = store.updateSettings({ lazerExePath: detectedLazer.exePath });
    }
  }
  if (!settings.songsDir) {
    const detected = detectOsuInstallation();
    if (detected) {
      settings = store.updateSettings({
        osuDir: detected.osuDir,
        songsDir: detected.songsDir,
      });
    } else if (settings.lazerExePath && settings.clientType === 'stable') {
      settings = store.updateSettings({
        clientType: 'lazer',
        importMode: 'lazer_auto_import',
      });
    } else if (
      settings.importMode === 'extract_to_songs' ||
      settings.importMode === 'save_osz_to_songs'
    ) {
      settings = store.updateSettings({ importMode: 'save_osz_to_dir' });
    }
  }

  registerIpcHandlers({
    store,
    localOsu,
    search,
    curated,
    alphaosu,
    downloads,
    getWindow: () => mainWindow,
  });

  mainWindow = await createMainWindow(store);

  // Initial scan in background after window creation
  if (settings.clientType === 'lazer') {
    void localOsu
      .scanLazerLibrary(settings.downloadDir, settings.lazerImportedSids, settings.lazerExePath)
      .then((status) => {
        broadcastToRenderer(() => mainWindow, 'localOsu:ownedUpdated', status);
      });
  } else if (settings.songsDir && fs.existsSync(settings.songsDir)) {
    void localOsu.scanSongsDir(settings.songsDir, settings.osuDir).then((status) => {
      broadcastToRenderer(() => mainWindow, 'localOsu:ownedUpdated', status);
    });
  }

  if (process.env.KEYDROP_SMOKE_TEST === '1') {
    const logPath = process.env.KEYDROP_SMOKE_LOG;
    const writeLog = (msg: string) => {
      if (logPath) fs.appendFileSync(logPath, msg + '\n');
    };
    const runSmoke = async () => {
      try {
        writeLog('runSmoke started, url=' + mainWindow!.webContents.getURL());
        await new Promise((r) => setTimeout(r, 1400));
        const info = await mainWindow!.webContents.executeJavaScript(`
          (async () => {
            const hasApi = Boolean(window.osuApi && window.osuApi.curated);
            const curated = hasApi ? await window.osuApi.curated.list() : [];
            const title = document.title;
            const rootLen = document.getElementById('root')?.innerHTML.length || 0;
            const cardCount = document.querySelectorAll('.beatmap-card').length;
            return { hasApi, curatedCount: curated.length, title, rootLen, cardCount };
          })()
        `);
        if (process.env.KEYDROP_SCREENSHOT_PATH) {
          const img = await mainWindow!.webContents.capturePage();
          fs.writeFileSync(process.env.KEYDROP_SCREENSHOT_PATH, img.toPNG());
        }
        writeLog('KEYDROP_SMOKE_RESULT: ' + JSON.stringify(info));
        app.exit(info.hasApi && info.curatedCount > 0 && info.rootLen > 100 && info.cardCount > 0 ? 0 : 1);
      } catch (err) {
        writeLog('KEYDROP_SMOKE_ERROR: ' + (err instanceof Error ? err.stack || err.message : String(err)));
        app.exit(1);
      }
    };
    mainWindow.webContents.on('console-message', (_e, level, msg) => {
      writeLog(`RENDERER[${level}]: ${msg}`);
    });
    mainWindow.webContents.once('dom-ready', () => void runSmoke());
  }
}

app.whenReady().then(() => {
  bootstrap().catch((err) => {
    const logPath = process.env.KEYDROP_SMOKE_LOG;
    if (logPath) {
      fs.appendFileSync(logPath, 'BOOTSTRAP_ERROR: ' + (err instanceof Error ? err.stack || err.message : String(err)) + '\n');
    }
    console.error('KEYDROP bootstrap failed:', err);
    if (process.env.KEYDROP_SMOKE_TEST === '1') app.exit(1);
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void bootstrap();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
