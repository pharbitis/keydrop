import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AlphaOsuRecommendParams,
  AppSettings,
  BeatmapTagSnapshot,
  DownloadRequestItem,
  ParsedImportItem,
  SearchQueryParams,
} from '../../shared/types';
import type { AlphaOsuService } from './services/alphaosu';
import type { CuratedLibraryService } from './services/curated-library';
import type { DownloadManager } from './services/download-manager';
import {
  detectLazerInstallation,
  detectOsuInstallation,
  spawnOszInLazer,
  type LocalOsuService,
} from './services/local-osu';
import type { OsuSearchService } from './services/osu-search';
import type { AppStore } from './services/store';

export interface IpcServices {
  store: AppStore;
  localOsu: LocalOsuService;
  search: OsuSearchService;
  curated: CuratedLibraryService;
  alphaosu: AlphaOsuService;
  downloads: DownloadManager;
  getWindow: () => BrowserWindow | null;
}

export function broadcastToRenderer(
  getWindow: () => BrowserWindow | null,
  channel: string,
  payload: unknown
): void {
  const win = getWindow();
  if (win && !win.isDestroyed()) {
    win.webContents.send(channel, payload);
  }
}

export function registerIpcHandlers(services: IpcServices): void {
  const { store, localOsu, search, curated, alphaosu, downloads, getWindow } = services;

  // Settings
  ipcMain.handle('settings:get', () => store.getSettings());

  ipcMain.handle('settings:update', async (_evt, patch: Partial<AppSettings>) => {
    const prev = store.getSettings();
    const next = store.updateSettings(patch);
    const modeChanged =
      patch.clientType !== undefined && patch.clientType !== prev.clientType;
    const stableDirChanged =
      patch.songsDir !== undefined && patch.songsDir !== prev.songsDir;
    const lazerChanged =
      (patch.lazerExePath !== undefined && patch.lazerExePath !== prev.lazerExePath) ||
      (patch.downloadDir !== undefined && patch.downloadDir !== prev.downloadDir);

    if (modeChanged || stableDirChanged || lazerChanged) {
      const status =
        next.clientType === 'lazer'
          ? await localOsu.scanLazerLibrary(
              next.downloadDir,
              next.lazerImportedSids,
              next.lazerExePath
            )
          : await localOsu.scanSongsDir(next.songsDir, next.osuDir);
      broadcastToRenderer(getWindow, 'localOsu:ownedUpdated', status);
    }
    return next;
  });

  ipcMain.handle('settings:pickDirectory', async (_evt, title: string) => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: title || '选择文件夹',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('settings:pickExecutable', async (_evt, title: string) => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: title || '选择 osu!lazer 可执行文件 (osu!.exe)',
      filters: [{ name: 'Executable', extensions: ['exe', 'app', 'AppImage'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  // Local osu!
  ipcMain.handle('localOsu:getStatus', () => localOsu.getStatus());

  ipcMain.handle('localOsu:rescan', async () => {
    const settings = store.getSettings();
    const status =
      settings.clientType === 'lazer'
        ? await localOsu.scanLazerLibrary(
            settings.downloadDir,
            settings.lazerImportedSids,
            settings.lazerExePath
          )
        : await localOsu.scanSongsDir(settings.songsDir, settings.osuDir);
    broadcastToRenderer(getWindow, 'localOsu:ownedUpdated', status);
    return status;
  });

  ipcMain.handle('localOsu:autoDetect', async () => {
    const settings = store.getSettings();
    if (settings.clientType === 'lazer') {
      const foundLazer = detectLazerInstallation();
      if (foundLazer?.exePath) {
        const next = store.updateSettings({ lazerExePath: foundLazer.exePath });
        const status = await localOsu.scanLazerLibrary(
          next.downloadDir,
          next.lazerImportedSids,
          next.lazerExePath
        );
        broadcastToRenderer(getWindow, 'localOsu:ownedUpdated', status);
        return status;
      }
      return localOsu.getStatus();
    }

    const found = detectOsuInstallation();
    if (found) {
      store.updateSettings({ osuDir: found.osuDir, songsDir: found.songsDir });
      const status = await localOsu.scanSongsDir(found.songsDir, found.osuDir);
      broadcastToRenderer(getWindow, 'localOsu:ownedUpdated', status);
      return status;
    }
    return localOsu.getStatus();
  });

  ipcMain.handle('localOsu:importOszToLazer', async (_evt, filePaths: string[]) => {
    const settings = store.getSettings();
    let launched = 0;
    try {
      for (const fp of filePaths) {
        if (!fp || !fs.existsSync(fp)) continue;
        if (settings.lazerExePath && fs.existsSync(settings.lazerExePath)) {
          spawnOszInLazer(fp, settings.lazerExePath);
        } else {
          const errMsg = await shell.openPath(fp);
          if (errMsg) throw new Error(errMsg);
        }
        launched++;
        if (filePaths.length > 1) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }
      return { launched };
    } catch (err) {
      return {
        launched,
        error: err instanceof Error ? err.message : '唤起 osu!lazer 导入失败',
      };
    }
  });

  ipcMain.handle('localOsu:openSongsFolder', async () => {
    const settings = store.getSettings();
    if (settings.songsDir && fs.existsSync(settings.songsDir)) {
      await shell.openPath(settings.songsDir);
    }
  });

  ipcMain.handle('localOsu:openDownloadFolder', async () => {
    const settings = store.getSettings();
    fs.mkdirSync(settings.downloadDir, { recursive: true });
    await shell.openPath(settings.downloadDir);
  });

  ipcMain.handle('localOsu:openPath', async (_evt, targetPath: string) => {
    if (targetPath && fs.existsSync(targetPath)) {
      await shell.openPath(targetPath);
    }
  });

  // Search & Batch ID Resolution
  ipcMain.handle('search:query', async (_evt, params: SearchQueryParams) => {
    const res = await search.search(params);
    return {
      ...res,
      items: res.items.map((item) => ({
        ...item,
        owned: localOsu.hasSid(item.sid),
      })),
    };
  });

  ipcMain.handle('search:resolveByIds', async (_evt, items: ParsedImportItem[]) => {
    const resolved = await search.resolveByIds(items);
    return resolved.map((entry) =>
      entry.item
        ? { ...entry, item: { ...entry.item, owned: localOsu.hasSid(entry.item.sid) } }
        : entry
    );
  });

  // Curated 4K PP library
  ipcMain.handle('curated:list', () => curated.listAll());

  ipcMain.handle('curated:hydrate', async (_evt, sids: number[]) => curated.hydrateSids(sids));

  // AlphaOsu
  ipcMain.handle('alphaosu:getSession', () => alphaosu.getCurrentUser());

  ipcMain.handle('alphaosu:login', async (_evt, username: string) => {
    const res = await alphaosu.login(username);
    if (res.success && res.user) {
      store.updateSettings({
        alphaUsername: res.user.username,
        alphaSession: res.user,
      });
    }
    return res;
  });

  ipcMain.handle('alphaosu:logout', () => {
    alphaosu.logout();
    store.updateSettings({ alphaUsername: '', alphaSession: null });
  });

  ipcMain.handle('alphaosu:getRecommendations', async (_evt, params: AlphaOsuRecommendParams) => {
    const res = await alphaosu.getRecommendations(params);
    return {
      ...res,
      items: res.items.map((item) => ({
        ...item,
        owned: localOsu.hasSid(item.sid),
      })),
    };
  });

  ipcMain.handle('alphaosu:getConfig', () => alphaosu.getConfig());

  // Custom Tags & Collections
  ipcMain.handle('tags:getStore', () => store.getTagStore());

  ipcMain.handle('tags:createTag', (_evt, name: string, color: string) =>
    store.createTag(name, color)
  );

  ipcMain.handle('tags:updateTag', (_evt, id: string, name: string, color: string) =>
    store.updateTag(id, name, color)
  );

  ipcMain.handle('tags:deleteTag', (_evt, id: string) => store.deleteTag(id));

  ipcMain.handle(
    'tags:setMapAnnotation',
    (_evt, sid: number, tagIds: string[], note: string, snapshot: BeatmapTagSnapshot) =>
      store.setMapAnnotation(sid, tagIds, note, snapshot)
  );

  ipcMain.handle('tags:batchAddTag', (_evt, tagId: string, snapshots: BeatmapTagSnapshot[]) =>
    store.batchAddTag(tagId, snapshots)
  );

  ipcMain.handle('tags:exportBackup', async () => {
    const win = getWindow();
    const res = await dialog.showSaveDialog(win ?? undefined!, {
      title: '导出个人 Tag 与歌单备份',
      defaultPath: `keydrop-tags-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { cancelled: true };
    fs.writeFileSync(res.filePath, store.exportTagsJson(), 'utf-8');
    return { savedPath: res.filePath };
  });

  ipcMain.handle('tags:importBackup', async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: '导入个人 Tag 与歌单备份',
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return { cancelled: true };
    try {
      const raw = fs.readFileSync(res.filePaths[0], 'utf-8');
      const imported = store.importTagsJson(raw);
      return { store: imported.store, importedCount: imported.importedCount };
    } catch (err) {
      return { error: err instanceof Error ? err.message : '导入失败' };
    }
  });

  // Downloads
  ipcMain.handle('downloads:getQueue', () => downloads.getQueue());
  ipcMain.handle('downloads:getHistory', () => store.getHistory());
  ipcMain.handle(
    'downloads:enqueue',
    (_evt, items: DownloadRequestItem[], options?: { skipOwned?: boolean }) =>
      downloads.enqueue(items, options)
  );
  ipcMain.handle('downloads:cancel', (_evt, taskId: string) => downloads.cancel(taskId));
  ipcMain.handle('downloads:retry', (_evt, taskId: string) => downloads.retry(taskId));
  ipcMain.handle('downloads:retryAllFailed', () => downloads.retryAllFailed());
  ipcMain.handle('downloads:clearCompleted', () => downloads.clearCompleted());

  // Safe external links
  ipcMain.handle('shell:openExternal', async (_evt, url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        await shell.openExternal(url);
      }
    } catch {
      // Ignore malformed URLs
    }
  });

  // Expose path helper implicitly via openDownloadFolder/openSongsFolder
  void path;
}
