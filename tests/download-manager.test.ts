import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { AppStore } from '../electron/main/services/store';
import { LocalOsuService } from '../electron/main/services/local-osu';
import { DownloadManager } from '../electron/main/services/download-manager';
import type { MirrorId } from '../shared/types';

function createValidOszBuffer(sid: number): Buffer {
  const zip = new AdmZip();
  zip.addFile(
    'map.osu',
    Buffer.from(`osu file format v14\n[Metadata]\nBeatmapSetID:${sid}\nTitle:Map ${sid}\n`)
  );
  zip.addFile('audio.mp3', Buffer.alloc(2048, 0x41));
  return zip.toBuffer();
}

describe('DownloadManager', () => {
  let tmpDir: string;
  let songsDir: string;
  let server: http.Server;
  let baseUrl: string;
  let activeRequests = 0;
  let maxConcurrentRequests = 0;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keydrop-dl-'));
    songsDir = path.join(tmpDir, 'Songs');
    fs.mkdirSync(songsDir, { recursive: true });
    activeRequests = 0;
    maxConcurrentRequests = 0;

    server = http.createServer((req, res) => {
      const url = req.url ?? '';
      activeRequests++;
      maxConcurrentRequests = Math.max(maxConcurrentRequests, activeRequests);

      const finish = () => {
        activeRequests--;
      };

      if (url.startsWith('/sayobot/')) {
        res.statusCode = 503;
        res.end('Mirror busy');
        finish();
        return;
      }

      if (url.startsWith('/osudirect/')) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html');
        res.end('<html><body>Cloudflare rate limit error page</body></html>');
        finish();
        return;
      }

      if (url.startsWith('/beatconnect/')) {
        const sid = Number(url.split('/').pop());
        const buf = createValidOszBuffer(sid);
        setTimeout(() => {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Content-Length', String(buf.length));
          res.end(buf);
          finish();
        }, 40);
        return;
      }

      res.statusCode = 404;
      res.end('Not found');
      finish();
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('fails over across mirrors rejecting 503 and HTML pages, then extracts valid osz to Songs', async () => {
    const store = new AppStore(tmpDir, path.join(tmpDir, 'dl'));
    store.updateSettings({
      songsDir,
      osuDir: tmpDir,
      importMode: 'extract_to_songs',
      preferredMirror: 'sayobot',
      concurrency: 2,
    });

    const localOsu = new LocalOsuService();
    await localOsu.scanSongsDir(songsDir, tmpDir);

    const urlBuilder = (mirror: MirrorId, sid: number) => `${baseUrl}/${mirror}/${sid}`;
    const mgr = new DownloadManager(store, localOsu, { urlBuilder, retryDelayMs: 5 });

    const summary = mgr.enqueue([{ sid: 347650, title: 'Triumph & Regret', artist: 'typeMARS' }]);
    expect(summary.added).toBe(1);

    await mgr.waitForIdle();
    const tasks = mgr.getQueue();
    expect(tasks[0].status).toBe('completed');
    expect(tasks[0].mirror).toBe('beatconnect');
    expect(tasks[0].attemptedMirrors).toEqual(['sayobot', 'osudirect', 'beatconnect']);
    expect(localOsu.hasSid(347650)).toBe(true);
    expect(fs.existsSync(path.join(tasks[0].targetPath!, 'map.osu'))).toBe(true);
  });

  it('enforces bounded concurrency and skips owned beatmaps on batch enqueue', async () => {
    fs.mkdirSync(path.join(songsDir, '100001 Owned - Song'));
    const store = new AppStore(tmpDir, path.join(tmpDir, 'dl'));
    store.updateSettings({
      songsDir,
      osuDir: tmpDir,
      importMode: 'extract_to_songs',
      preferredMirror: 'beatconnect',
      concurrency: 2,
    });

    const localOsu = new LocalOsuService();
    await localOsu.scanSongsDir(songsDir, tmpDir);

    const urlBuilder = (mirror: MirrorId, sid: number) => `${baseUrl}/${mirror}/${sid}`;
    const mgr = new DownloadManager(store, localOsu, { urlBuilder, retryDelayMs: 5 });

    const res = mgr.enqueue(
      [
        { sid: 100001, title: 'Owned', artist: 'A' },
        { sid: 100002, title: 'Map2', artist: 'A' },
        { sid: 100003, title: 'Map3', artist: 'A' },
        { sid: 100004, title: 'Map4', artist: 'A' },
        { sid: 100005, title: 'Map5', artist: 'A' },
      ],
      { skipOwned: true }
    );

    expect(res.skippedOwned).toBe(1);
    expect(res.added).toBe(4);

    await mgr.waitForIdle();
    expect(maxConcurrentRequests).toBeLessThanOrEqual(2);
    expect(mgr.getQueue().every((t) => t.status === 'completed')).toBe(true);
  });

  it('downloads .osz and invokes lazer import launcher in osu!lazer auto-import mode', async () => {
    const dlDir = path.join(tmpDir, 'lazer-dl');
    const store = new AppStore(tmpDir, dlDir);
    store.updateSettings({
      clientType: 'lazer',
      importMode: 'lazer_auto_import',
      downloadDir: dlDir,
      preferredMirror: 'beatconnect',
      concurrency: 2,
    });

    const localOsu = new LocalOsuService();
    const launchedPaths: string[] = [];
    const urlBuilder = (mirror: MirrorId, sid: number) => `${baseUrl}/${mirror}/${sid}`;
    const mgr = new DownloadManager(store, localOsu, {
      urlBuilder,
      retryDelayMs: 5,
      lazerLauncher: async (oszPath) => {
        launchedPaths.push(oszPath);
      },
    });

    mgr.enqueue([{ sid: 777123, title: 'Lazer Map', artist: 'Artist' }]);
    await mgr.waitForIdle();

    const task = mgr.getQueue()[0];
    expect(task.status).toBe('completed');
    expect(task.targetPath?.endsWith('.osz')).toBe(true);
    expect(fs.existsSync(task.targetPath!)).toBe(true);
    expect(launchedPaths).toEqual([task.targetPath]);
    expect(task.lazerState).toBe('sent');
    expect(localOsu.hasSid(777123)).toBe(false);
    expect(store.getSettings().lazerImportedSids).toEqual([]);
    mgr.confirmLazerImport(task.id);
    expect(mgr.getQueue()[0].lazerState).toBe('confirmed');
    expect(localOsu.hasSid(777123)).toBe(true);
    expect(store.getSettings().lazerImportedSids).toContain(777123);
  });

  it('retains the failed lazer package and retries only the launch, including after a rescan', async () => {
    const dir = path.join(tmpDir, 'pending');
    const store = new AppStore(tmpDir, dir);
    store.updateSettings({ clientType: 'lazer', importMode: 'lazer_auto_import', preferredMirror: 'beatconnect' });
    const local = new LocalOsuService();
    let downloads = 0;
    const launched: string[] = [];
    const mgr = new DownloadManager(store, local, {
      urlBuilder: (mirror, sid) => {
        downloads++;
        return `${baseUrl}/${mirror}/${sid}`;
      },
      lazerLauncher: async (fp) => {
        launched.push(fp);
        if (launched.length === 1) throw new Error('missing executable');
      },
    });
    mgr.enqueue([{ sid: 777456, title: 'Map', artist: 'Artist' }]);
    await mgr.waitForIdle();
    const [failed] = mgr.getQueue();
    expect(failed).toMatchObject({ status: 'failed', lazerState: 'failed' });
    expect(failed.error).toContain('missing executable');
    expect(fs.existsSync(failed.targetPath!)).toBe(true);
    expect(store.getSettings().lazerImportedSids).toEqual([]);
    await local.scanLazerLibrary(dir, store.getSettings().lazerImportedSids, '');
    expect(local.hasSid(failed.sid)).toBe(false);
    mgr.retry(failed.id);
    await mgr.waitForIdle();
    expect(downloads).toBe(1);
    expect(launched).toEqual([failed.targetPath, failed.targetPath]);
    expect(mgr.getQueue()[0]).toMatchObject({ status: 'completed', lazerState: 'sent' });
    expect(store.getHistory()[1].lazerState).toBe('failed');
    expect(local.hasSid(failed.sid)).toBe(false);
  });

  it('leaves save-only packages unowned and can dispatch them manually', async () => {
    const dir = path.join(tmpDir, 'manual');
    const store = new AppStore(tmpDir, dir);
    store.updateSettings({ clientType: 'lazer', importMode: 'save_osz_to_dir', preferredMirror: 'beatconnect' });
    const local = new LocalOsuService();
    const sent: string[] = [];
    const mgr = new DownloadManager(store, local, {
      urlBuilder: (mirror, sid) => `${baseUrl}/${mirror}/${sid}`,
      lazerLauncher: async (fp) => { sent.push(fp); },
    });
    mgr.enqueue([{ sid: 777789, title: 'Map', artist: 'Artist' }]);
    await mgr.waitForIdle();
    const [saved] = mgr.getQueue();
    expect(saved.lazerState).toBe('saved');
    expect(sent).toEqual([]);
    expect(local.hasSid(saved.sid)).toBe(false);
    expect(store.getSettings().lazerImportedSids).toEqual([]);
    expect(await mgr.sendToLazer([saved.targetPath!])).toEqual({ launched: 1 });
    expect(sent).toEqual([saved.targetPath]);
    expect(mgr.getQueue()[0].lazerState).toBe('sent');
    expect(local.hasSid(saved.sid)).toBe(false);
    mgr.confirmLazerImport(saved.id);
    await local.scanLazerLibrary(dir, store.getSettings().lazerImportedSids, '');
    expect(local.hasSid(saved.sid)).toBe(true);
  });
});
