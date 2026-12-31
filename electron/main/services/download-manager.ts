import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  DownloadRequestItem,
  DownloadTask,
  MirrorId,
  PackageVariant,
} from '../../../shared/types';
import { isValidZipFile, LocalOsuService } from './local-osu';
import type { AppStore } from './store';

const ALL_MIRRORS: MirrorId[] = ['sayobot', 'osudirect', 'beatconnect'];
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KEYDROP/1.0';

export function buildMirrorDownloadUrl(
  mirror: MirrorId,
  sid: number,
  variant: PackageVariant
): string {
  switch (mirror) {
    case 'sayobot':
      return `https://dl.sayobot.cn/beatmaps/download/${variant}/${sid}`;
    case 'osudirect':
      return variant === 'full'
        ? `https://osu.direct/api/d/${sid}`
        : `https://osu.direct/api/d/${sid}?noVideo=1`;
    case 'beatconnect':
      return `https://beatconnect.io/b/${sid}`;
  }
}

export interface DownloadManagerOptions {
  urlBuilder?: (mirror: MirrorId, sid: number, variant: PackageVariant) => string;
  retryDelayMs?: number;
  lazerLauncher?: (oszPath: string) => Promise<void>;
  onQueueUpdated?: (tasks: DownloadTask[]) => void;
  onOwnedUpdated?: () => void;
}

export class DownloadManager {
  private tasks: DownloadTask[] = [];
  private controllers = new Map<string, AbortController>();
  private activeCount = 0;
  private idleResolvers: Array<() => void> = [];
  private lastBroadcastAt = 0;
  private lazerLaunchChain: Promise<void> = Promise.resolve();

  private readonly urlBuilder: (mirror: MirrorId, sid: number, variant: PackageVariant) => string;
  private readonly retryDelayMs: number;
  private readonly tempDir: string;

  constructor(
    private readonly store: AppStore,
    private readonly localOsu: LocalOsuService,
    private readonly options: DownloadManagerOptions = {}
  ) {
    this.urlBuilder = options.urlBuilder ?? buildMirrorDownloadUrl;
    this.retryDelayMs = options.retryDelayMs ?? 450;
    this.tempDir = path.join(os.tmpdir(), 'keydrop-osz-parts');
    fs.mkdirSync(this.tempDir, { recursive: true });
  }

  getQueue(): DownloadTask[] {
    return this.tasks.map((t) => ({ ...t, attemptedMirrors: [...t.attemptedMirrors] }));
  }

  enqueue(
    items: DownloadRequestItem[],
    opts: { skipOwned?: boolean } = {}
  ): { added: number; skippedOwned: number; skippedDuplicate: number } {
    const settings = this.store.getSettings();
    const skipOwned = opts.skipOwned ?? settings.skipOwnedOnBatch;
    let added = 0;
    let skippedOwned = 0;
    let skippedDuplicate = 0;

    for (const item of items) {
      if (!item.sid || item.sid <= 0) continue;

      if (skipOwned && this.localOsu.hasSid(item.sid)) {
        skippedOwned++;
        continue;
      }

      const activeDup = this.tasks.some(
        (t) =>
          t.sid === item.sid &&
          (t.status === 'queued' ||
            t.status === 'downloading' ||
            t.status === 'verifying' ||
            t.status === 'importing')
      );
      if (activeDup) {
        skippedDuplicate++;
        continue;
      }

      const task: DownloadTask = {
        id: `dl_${item.sid}_${crypto.randomBytes(3).toString('hex')}`,
        sid: item.sid,
        title: item.title || `Beatmap #${item.sid}`,
        artist: item.artist || 'Unknown',
        coverUrl: item.coverUrl || `https://assets.ppy.sh/beatmaps/${item.sid}/covers/card.jpg`,
        status: 'queued',
        mirror: null,
        attemptedMirrors: [],
        bytesReceived: 0,
        totalBytes: 0,
        progress: 0,
        speedBytesPerSec: 0,
        createdAt: Date.now(),
      };
      this.tasks.unshift(task);
      added++;
    }

    if (added > 0) {
      this.broadcast(true);
      this.pump();
    }

    return { added, skippedOwned, skippedDuplicate };
  }

  cancel(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.status === 'importing') return;
    if (task.status === 'queued') {
      task.status = 'cancelled';
      task.finishedAt = Date.now();
      this.broadcast(true);
      this.checkIdle();
      return;
    }
    const ctrl = this.controllers.get(taskId);
    if (ctrl) {
      task.status = 'cancelled';
      ctrl.abort();
      this.broadcast(true);
    }
  }

  retry(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.status !== 'failed' && task.status !== 'cancelled') return;

    this.resetTask(task);
    this.broadcast(true);
    this.pump();
  }

  private resetTask(task: DownloadTask): void {
    task.status = 'queued';
    task.error = undefined;
    task.finishedAt = undefined;
    if (task.lazerState === 'failed' && task.targetPath) return;
    task.attemptedMirrors = [];
    task.mirror = null;
    task.bytesReceived = 0;
    task.totalBytes = 0;
    task.progress = 0;
    task.speedBytesPerSec = 0;
  }

  retryAllFailed(): void {
    for (const task of this.tasks) {
      if (task.status === 'failed') this.resetTask(task);
    }
    this.broadcast(true);
    this.pump();
  }

  confirmLazerImport(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (this.store.getSettings().clientType !== 'lazer' || !task ||
        task.status !== 'completed' || !task.lazerState || task.lazerState === 'confirmed') return;
    this.store.recordLazerImportedSid(task.sid);
    this.localOsu.markOwned(task.sid);
    task.lazerState = 'confirmed';
    this.broadcast(true);
    this.options.onOwnedUpdated?.();
  }

  async sendToLazer(paths: string[]): Promise<{ launched: number; error?: string }> {
    const requested = new Set(paths);
    const candidates = this.tasks.filter((task) => {
      if (!task.targetPath || task.status !== 'completed' ||
          (task.lazerState !== 'saved' && task.lazerState !== 'sent')) return false;
      return requested.delete(task.targetPath);
    });
    const results = await Promise.all(candidates.map((task) => this.launchLazer(task)));
    const launched = results.filter(Boolean).length;
    const missed = candidates.length - launched + requested.size;
    return { launched, ...(missed ? { error: `有 ${missed} 个导入请求未发送，请查看下载队列` } : {}) };
  }

  // A successful launch only acknowledges dispatch. Confirmation is explicit in the queue.
  private async launchLazer(task: DownloadTask): Promise<boolean> {
    task.status = 'importing';
    task.finishedAt = undefined;
    task.speedBytesPerSec = 0;
    this.broadcast(true);
    const attempt = this.lazerLaunchChain.then(async () => {
      if (this.store.getSettings().clientType !== 'lazer') throw new Error('请先切换至 osu!lazer');
      if (!task.targetPath || !fs.existsSync(task.targetPath)) throw new Error('文件已移动或删除，请重新下载');
      if (!this.options.lazerLauncher) throw new Error('未配置 osu!lazer 导入启动器');
      await this.options.lazerLauncher(task.targetPath);
      await new Promise((resolve) => setTimeout(resolve, 450));
    });
    // Allow the next item to start even if this launcher failed.
    this.lazerLaunchChain = attempt.catch(() => undefined);
    try {
      await attempt;
      task.status = 'completed';
      task.lazerState = 'sent';
      task.error = undefined;
    } catch (error) {
      task.status = 'failed';
      task.lazerState = 'failed';
      task.error = `导入失败：${error instanceof Error ? error.message : String(error)}`;
    }
    task.finishedAt = Date.now();
    this.store.appendHistory({
      sid: task.sid, title: task.title, artist: task.artist, mirror: task.mirror,
      sizeBytes: task.bytesReceived, targetPath: task.targetPath, status: task.status,
      lazerState: task.lazerState, error: task.error, timestamp: task.finishedAt,
    });
    this.broadcast(true);
    this.checkIdle();
    return task.status === 'completed';
  }

  clearCompleted(): void {
    this.tasks = this.tasks.filter(
      (t) => t.status !== 'completed' && t.status !== 'skipped' && t.status !== 'cancelled'
    );
    this.broadcast(true);
  }

  waitForIdle(): Promise<void> {
    const hasPending = this.tasks.some(
      (t) =>
        t.status === 'queued' ||
        t.status === 'downloading' ||
        t.status === 'verifying' ||
        t.status === 'importing'
    );
    if (!hasPending && this.activeCount === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.idleResolvers.push(resolve);
    });
  }

  private pump(): void {
    const settings = this.store.getSettings();
    const limit = Math.max(1, Math.min(5, settings.concurrency || 3));

    while (this.activeCount < limit) {
      // Pick oldest queued task (FIFO)
      const next = [...this.tasks].reverse().find((t) => t.status === 'queued');
      if (!next) break;
      this.activeCount++;
      void this.runTask(next).finally(() => {
        this.activeCount--;
        this.pump();
        this.checkIdle();
      });
    }
  }

  private checkIdle(): void {
    const hasPending = this.tasks.some(
      (t) =>
        t.status === 'queued' ||
        t.status === 'downloading' ||
        t.status === 'verifying' ||
        t.status === 'importing'
    );
    if (!hasPending && this.activeCount === 0) {
      const resolvers = this.idleResolvers.splice(0);
      for (const resolve of resolvers) resolve();
    }
  }

  private getMirrorOrder(preferred: MirrorId): MirrorId[] {
    return [preferred, ...ALL_MIRRORS.filter((m) => m !== preferred)];
  }

  private async runTask(task: DownloadTask): Promise<void> {
    if (task.lazerState === 'failed' && task.targetPath) {
      await this.launchLazer(task);
      return;
    }
    const settings = this.store.getSettings();
    const mirrors = this.getMirrorOrder(settings.preferredMirror);
    const partPath = path.join(this.tempDir, `${task.id}.osz.part`);
    const controller = new AbortController();
    this.controllers.set(task.id, controller);

    let lastError = '所有镜像源均下载失败';
    let downloadedOk = false;

    try {
      for (let i = 0; i < mirrors.length; i++) {
        if (controller.signal.aborted) {
          task.status = 'cancelled';
          task.finishedAt = Date.now();
          this.broadcast(true);
          return;
        }

        const mirror = mirrors[i];
        task.status = 'downloading';
        task.mirror = mirror;
        task.attemptedMirrors.push(mirror);
        task.bytesReceived = 0;
        task.totalBytes = 0;
        task.progress = 0;
        task.speedBytesPerSec = 0;
        this.broadcast(true);

        try {
          const url = this.urlBuilder(mirror, task.sid, settings.packageVariant);
          await this.streamToPartFile(url, partPath, task, controller.signal);

          task.status = 'verifying';
          this.broadcast(true);
          if (!isValidZipFile(partPath)) {
            throw new Error(`镜像 ${mirror} 返回的不是有效 .osz 压缩包`);
          }
          downloadedOk = true;
          break;
        } catch (err) {
          await fs.promises.unlink(partPath).catch(() => undefined);
          if (controller.signal.aborted) {
            task.status = 'cancelled';
            task.finishedAt = Date.now();
            this.broadcast(true);
            return;
          }
          lastError = err instanceof Error ? err.message : String(err);
          if (i < mirrors.length - 1 && this.retryDelayMs > 0) {
            await new Promise((r) => setTimeout(r, this.retryDelayMs));
          }
        }
      }

      if (!downloadedOk) {
        task.status = 'failed';
        task.error = lastError;
        task.finishedAt = Date.now();
        this.store.appendHistory({
          sid: task.sid,
          title: task.title,
          artist: task.artist,
          mirror: task.mirror,
          sizeBytes: 0,
          status: 'failed',
          error: lastError,
          timestamp: Date.now(),
        });
        this.broadcast(true);
        return;
      }

      // Import phase
      task.status = 'importing';
      task.progress = 100;
      this.broadcast(true);

      const stat = fs.statSync(partPath);
      const hasSongsDir = Boolean(settings.songsDir && fs.existsSync(settings.songsDir));
      let targetPath = '';

      if (settings.clientType === 'lazer' || settings.importMode === 'lazer_auto_import') {
        targetPath = await this.localOsu.saveOszFile(
          partPath,
          settings.downloadDir,
          { sid: task.sid, artist: task.artist, title: task.title },
          false
        );
        task.targetPath = targetPath;
        task.lazerState = 'saved';
        if (settings.importMode === 'lazer_auto_import') {
          await this.launchLazer(task);
          return;
        }
      } else if (settings.importMode === 'extract_to_songs' && hasSongsDir) {
        targetPath = await this.localOsu.extractOszToSongs(partPath, settings.songsDir, {
          sid: task.sid,
          artist: task.artist,
          title: task.title,
        });
        await fs.promises.unlink(partPath).catch(() => undefined);
      } else if (settings.importMode === 'save_osz_to_songs' && hasSongsDir) {
        targetPath = await this.localOsu.saveOszFile(
          partPath,
          settings.songsDir,
          { sid: task.sid, artist: task.artist, title: task.title },
          true
        );
      } else {
        targetPath = await this.localOsu.saveOszFile(
          partPath,
          settings.downloadDir,
          { sid: task.sid, artist: task.artist, title: task.title },
          false
        );
      }

      task.status = 'completed';
      task.targetPath = targetPath;
      task.speedBytesPerSec = 0;
      task.finishedAt = Date.now();

      this.store.appendHistory({
        sid: task.sid,
        title: task.title,
        artist: task.artist,
        mirror: task.mirror,
        sizeBytes: stat.size,
        targetPath,
        lazerState: task.lazerState,
        status: 'completed',
        timestamp: Date.now(),
      });

      this.broadcast(true);
      this.options.onOwnedUpdated?.();
    } catch (err) {
      await fs.promises.unlink(partPath).catch(() => undefined);
      task.status = 'failed';
      task.error = err instanceof Error ? err.message : String(err);
      task.finishedAt = Date.now();
      this.broadcast(true);
    } finally {
      this.controllers.delete(task.id);
    }
  }

  private async streamToPartFile(
    url: string,
    partPath: string,
    task: DownloadTask,
    signal: AbortSignal
  ): Promise<void> {
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), 30000);
    const onParentAbort = () => timeoutController.abort();
    signal.addEventListener('abort', onParentAbort, { once: true });

    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: timeoutController.signal,
        headers: { 'User-Agent': USER_AGENT },
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        throw new Error(`镜像返回非压缩包内容 (${contentType})`);
      }

      const total = Number(res.headers.get('content-length') || 0);
      task.totalBytes = Number.isFinite(total) ? total : 0;

      if (!res.body) {
        throw new Error('响应流为空');
      }

      const fileStream = fs.createWriteStream(partPath);
      const reader = res.body.getReader();
      let received = 0;
      let sampleStart = Date.now();
      let sampleBytes = 0;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          clearTimeout(timer);
          if (value && value.byteLength > 0) {
            received += value.byteLength;
            sampleBytes += value.byteLength;
            if (!fileStream.write(value)) {
              await new Promise<void>((resolve) => fileStream.once('drain', resolve));
            }
            const now = Date.now();
            const dt = (now - sampleStart) / 1000;
            if (dt >= 0.25) {
              task.speedBytesPerSec = Math.round(sampleBytes / dt);
              sampleStart = now;
              sampleBytes = 0;
            }
            task.bytesReceived = received;
            task.progress =
              task.totalBytes > 0 ? Math.min(99, Math.round((received / task.totalBytes) * 100)) : 50;
            this.broadcast(false);
          }
        }
      } finally {
        await new Promise<void>((resolve, reject) => {
          fileStream.end((err?: Error | null) => (err ? reject(err) : resolve()));
        });
      }
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', onParentAbort);
    }
  }

  private broadcast(force: boolean): void {
    const now = Date.now();
    if (!force && now - this.lastBroadcastAt < 180) return;
    this.lastBroadcastAt = now;
    this.options.onQueueUpdated?.(this.getQueue());
  }
}
