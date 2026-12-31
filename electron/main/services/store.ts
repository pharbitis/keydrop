import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { beatmapSelectionId } from '../../../shared/beatmap-selection';
import type {
  AppSettings,
  BeatmapSetItem,
  BeatmapTagSnapshot,
  DownloadHistoryItem,
  UserTagStore,
} from '../../../shared/types';

interface MetadataCacheFile {
  version: number;
  bidToSid: Record<string, { sid: number; ts: number }>;
  sets: Record<string, { item: BeatmapSetItem; ts: number }>;
}

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CACHED_SETS = 3000;
const MAX_HISTORY_ITEMS = 500;

function createDefaultTags(): UserTagStore {
  const now = Date.now();
  return {
    version: 1,
    tags: [
      { id: 'tag_pp', name: '待刷PP', color: '#e94b7c', createdAt: now },
      { id: 'tag_warmup', name: '热手图', color: '#0ea5e9', createdAt: now + 1 },
      { id: 'tag_goodfeel', name: '手感极佳', color: '#10b981', createdAt: now + 2 },
      { id: 'tag_stamina', name: '耐力练习', color: '#f59e0b', createdAt: now + 3 },
    ],
    annotations: {},
  };
}

function createDefaultSettings(defaultDownloadDir: string): AppSettings {
  return {
    clientType: 'stable',
    osuDir: '',
    songsDir: '',
    lazerExePath: '',
    lazerImportedSids: [],
    downloadDir: defaultDownloadDir,
    importMode: 'save_osz_to_songs',
    preferredMirror: 'sayobot',
    packageVariant: 'novideo',
    concurrency: 3,
    theme: 'light',
    language: 'zh-CN',
    alphaUsername: '',
    alphaSession: null,
    defaultKeyCount: 4,
    skipOwnedOnBatch: true,
  };
}

function atomicWriteJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function safeReadJson<T>(filePath: string, fallback: () => T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback();
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as T;
    }
    return fallback();
  } catch {
    return fallback();
  }
}

export class AppStore {
  private readonly settingsPath: string;
  private readonly tagsPath: string;
  private readonly cachePath: string;
  private readonly historyPath: string;

  private settings: AppSettings;
  private tagStore: UserTagStore;
  private cache: MetadataCacheFile;
  private cacheWrite: Promise<void> = Promise.resolve();
  private cacheDirty = false;
  private history: DownloadHistoryItem[];

  constructor(userDataDir: string, defaultDownloadDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.settingsPath = path.join(userDataDir, 'settings.json');
    this.tagsPath = path.join(userDataDir, 'user-tags.json');
    this.cachePath = path.join(userDataDir, 'metadata-cache.json');
    this.historyPath = path.join(userDataDir, 'download-history.json');

    const defaults = createDefaultSettings(defaultDownloadDir);
    const loadedSettings = safeReadJson<Partial<AppSettings>>(this.settingsPath, () => ({}));
    this.settings = {
      ...defaults,
      ...loadedSettings,
      language: loadedSettings.language === 'en' ? 'en' : 'zh-CN',
      lazerImportedSids: Array.isArray(loadedSettings.lazerImportedSids)
        ? [...new Set(loadedSettings.lazerImportedSids.map(Number).filter((n) => Number.isFinite(n) && n > 0))]
        : [],
      alphaSession:
        loadedSettings.alphaSession && typeof loadedSettings.alphaSession === 'object'
          ? loadedSettings.alphaSession
          : null,
    };
    if (!this.settings.downloadDir) {
      this.settings.downloadDir = defaultDownloadDir;
    }

    const loadedTags = safeReadJson<UserTagStore>(this.tagsPath, createDefaultTags);
    this.tagStore = {
      version: 1,
      tags: Array.isArray(loadedTags.tags) ? loadedTags.tags : createDefaultTags().tags,
      annotations:
        loadedTags.annotations && typeof loadedTags.annotations === 'object'
          ? loadedTags.annotations
          : {},
    };

    const loadedCache = safeReadJson<MetadataCacheFile>(this.cachePath, () => ({
      version: 1,
      bidToSid: {},
      sets: {},
    }));
    this.cache = {
      version: 1,
      bidToSid: loadedCache.bidToSid ?? {},
      sets: loadedCache.sets ?? {},
    };

    const loadedHistory = safeReadJson<DownloadHistoryItem[]>(this.historyPath, () => []);
    this.history = Array.isArray(loadedHistory) ? loadedHistory : [];
  }

  getSettings(): AppSettings {
    return {
      ...this.settings,
      lazerImportedSids: [...this.settings.lazerImportedSids],
      alphaSession: this.settings.alphaSession ? { ...this.settings.alphaSession } : null,
    };
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const next: AppSettings = {
      ...this.settings,
      ...patch,
    };
    next.concurrency = Math.max(1, Math.min(5, Math.round(Number(next.concurrency) || 3)));
    next.language = next.language === 'en' ? 'en' : 'zh-CN';
    if (Array.isArray(next.lazerImportedSids)) {
      next.lazerImportedSids = [
        ...new Set(next.lazerImportedSids.map(Number).filter((n) => Number.isFinite(n) && n > 0)),
      ];
    }
    this.settings = next;
    atomicWriteJson(this.settingsPath, this.settings);
    return this.getSettings();
  }

  recordLazerImportedSid(sid: number): void {
    if (!Number.isFinite(sid) || sid <= 0) return;
    if (this.settings.lazerImportedSids.includes(sid)) return;
    this.settings.lazerImportedSids = [...this.settings.lazerImportedSids, sid];
    atomicWriteJson(this.settingsPath, this.settings);
  }

  getTagStore(): UserTagStore {
    return structuredClone(this.tagStore);
  }

  createTag(name: string, color: string): UserTagStore {
    const trimmed = name.trim();
    if (!trimmed) return this.getTagStore();
    const existing = this.tagStore.tags.find(
      (t) => t.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      existing.color = color || existing.color;
    } else {
      this.tagStore.tags.push({
        id: `tag_${crypto.randomBytes(4).toString('hex')}`,
        name: trimmed,
        color: color || '#e94b7c',
        createdAt: Date.now(),
      });
    }
    atomicWriteJson(this.tagsPath, this.tagStore);
    return this.getTagStore();
  }

  updateTag(id: string, name: string, color: string): UserTagStore {
    const target = this.tagStore.tags.find((t) => t.id === id);
    if (target) {
      if (name.trim()) target.name = name.trim();
      if (color) target.color = color;
      atomicWriteJson(this.tagsPath, this.tagStore);
    }
    return this.getTagStore();
  }

  deleteTag(id: string): UserTagStore {
    this.tagStore.tags = this.tagStore.tags.filter((t) => t.id !== id);
    for (const [sidKey, ann] of Object.entries(this.tagStore.annotations)) {
      ann.tagIds = ann.tagIds.filter((tid) => tid !== id);
      if (ann.tagIds.length === 0 && !ann.note.trim()) {
        delete this.tagStore.annotations[sidKey];
      }
    }
    atomicWriteJson(this.tagsPath, this.tagStore);
    return this.getTagStore();
  }

  setMapAnnotation(
    sid: number,
    tagIds: string[],
    note: string,
    snapshot: BeatmapTagSnapshot
  ): UserTagStore {
    const validTagIds = new Set(this.tagStore.tags.map((t) => t.id));
    const cleaned = [...new Set(tagIds.filter((id) => validTagIds.has(id)))];
    const cleanNote = note.trim();
    if (snapshot.sid !== sid) throw new Error('谱面快照与曲包 ID 不匹配');
    const key = beatmapSelectionId(snapshot);

    if (cleaned.length === 0 && !cleanNote) {
      delete this.tagStore.annotations[key];
    } else {
      this.tagStore.annotations[key] = {
        sid,
        tagIds: cleaned,
        note: cleanNote,
        updatedAt: Date.now(),
        snapshot,
      };
    }
    atomicWriteJson(this.tagsPath, this.tagStore);
    return this.getTagStore();
  }

  batchAddTag(tagId: string, snapshots: BeatmapTagSnapshot[]): UserTagStore {
    if (!this.tagStore.tags.some((t) => t.id === tagId)) {
      return this.getTagStore();
    }
    const now = Date.now();
    for (const snap of snapshots) {
      const key = beatmapSelectionId(snap);
      const prev = this.tagStore.annotations[key];
      const mergedTagIds = prev ? [...new Set([...prev.tagIds, tagId])] : [tagId];
      this.tagStore.annotations[key] = {
        sid: snap.sid,
        tagIds: mergedTagIds,
        note: prev?.note ?? '',
        updatedAt: now,
        snapshot: snap,
      };
    }
    atomicWriteJson(this.tagsPath, this.tagStore);
    return this.getTagStore();
  }

  exportTagsJson(): string {
    return JSON.stringify(this.tagStore, null, 2);
  }

  importTagsJson(rawJson: string): { store: UserTagStore; importedCount: number } {
    const parsed = JSON.parse(rawJson) as Partial<UserTagStore>;
    if (!parsed || !Array.isArray(parsed.tags) || typeof parsed.annotations !== 'object') {
      throw new Error('无效的 Tag 备份文件格式');
    }

    const idMap = new Map<string, string>();
    for (const incomingTag of parsed.tags) {
      if (!incomingTag?.name?.trim()) continue;
      const existing = this.tagStore.tags.find(
        (t) => t.name.toLowerCase() === incomingTag.name.trim().toLowerCase()
      );
      if (existing) {
        idMap.set(incomingTag.id, existing.id);
      } else {
        const newId = `tag_${crypto.randomBytes(4).toString('hex')}`;
        this.tagStore.tags.push({
          id: newId,
          name: incomingTag.name.trim(),
          color: incomingTag.color || '#e94b7c',
          createdAt: incomingTag.createdAt || Date.now(),
        });
        idMap.set(incomingTag.id, newId);
      }
    }

    let importedCount = 0;
    for (const ann of Object.values(parsed.annotations ?? {})) {
      if (!ann?.snapshot || !Number.isSafeInteger(ann.sid) || ann.sid <= 0 || ann.snapshot.sid !== ann.sid) continue;
      const target = ann.snapshot.practice;
      if (target && (!Number.isSafeInteger(target.bid) || target.bid <= 0 ||
          typeof target.mod !== 'string' || typeof target.version !== 'string')) continue;
      const sidKey = beatmapSelectionId(ann.snapshot);
      const mappedIds = (ann.tagIds ?? [])
        .map((oldId) => idMap.get(oldId))
        .filter((x): x is string => Boolean(x));
      const prev = this.tagStore.annotations[sidKey];
      const mergedTagIds = [...new Set([...(prev?.tagIds ?? []), ...mappedIds])];
      const mergedNote = ann.note?.trim() || prev?.note || '';
      if (mergedTagIds.length === 0 && !mergedNote) continue;
      this.tagStore.annotations[sidKey] = {
        sid: Number(ann.sid),
        tagIds: mergedTagIds,
        note: mergedNote,
        updatedAt: Date.now(),
        snapshot: ann.snapshot,
      };
      importedCount++;
    }

    atomicWriteJson(this.tagsPath, this.tagStore);
    return { store: this.getTagStore(), importedCount };
  }

  cacheBidToSid(bid: number, sid: number): Promise<void> {
    this.cache.bidToSid[String(bid)] = { sid, ts: Date.now() };
    return this.persistCache();
  }

  getCachedSid(bid: number): number | undefined {
    const entry = this.cache.bidToSid[String(bid)];
    if (!entry) return undefined;
    if (Date.now() - entry.ts > CACHE_TTL_MS) {
      delete this.cache.bidToSid[String(bid)];
      return undefined;
    }
    return entry.sid;
  }

  cacheBeatmapSet(item: BeatmapSetItem): Promise<void> {
    return this.cacheBeatmapPage([item]);
  }

  async cacheBeatmapPage(items: BeatmapSetItem[]): Promise<void> {
    if (items.length === 0) return;
    const now = Date.now();
    for (const item of items) {
      this.cache.sets[String(item.sid)] = { item, ts: now };
      for (const diff of item.diffs) {
        this.cache.bidToSid[String(diff.bid)] = { sid: item.sid, ts: now };
      }
    }
    const keys = Object.keys(this.cache.sets);
    if (keys.length > MAX_CACHED_SETS) {
      keys
        .sort((a, b) => this.cache.sets[a].ts - this.cache.sets[b].ts)
        .slice(0, keys.length - MAX_CACHED_SETS)
        .forEach((k) => delete this.cache.sets[k]);
    }
    await this.persistCache();
  }

  getCachedBeatmapSet(sid: number): BeatmapSetItem | undefined {
    const entry = this.cache.sets[String(sid)];
    if (!entry) return undefined;
    if (Date.now() - entry.ts > CACHE_TTL_MS) {
      delete this.cache.sets[String(sid)];
      return undefined;
    }
    return structuredClone(entry.item);
  }

  getHistory(): DownloadHistoryItem[] {
    return [...this.history];
  }

  appendHistory(item: DownloadHistoryItem): void {
    this.history.unshift(item);
    if (this.history.length > MAX_HISTORY_ITEMS) {
      this.history = this.history.slice(0, MAX_HISTORY_ITEMS);
    }
    atomicWriteJson(this.historyPath, this.history);
  }

  // Metadata is disposable. Serialize writes so a slow older page cannot
  // replace a newer one, and combine updates queued in the same turn.
  private persistCache(): Promise<void> {
    if (this.cacheDirty) return this.cacheWrite;
    this.cacheDirty = true;
    this.cacheWrite = this.cacheWrite.then(async () => {
      this.cacheDirty = false;
      const tmp = `${this.cachePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
      try {
        await fs.promises.writeFile(tmp, JSON.stringify(this.cache), 'utf8');
        await fs.promises.rename(tmp, this.cachePath);
      } catch {
        await fs.promises.unlink(tmp).catch(() => undefined);
      }
    });
    return this.cacheWrite;
  }
}
