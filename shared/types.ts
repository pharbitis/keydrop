export type MapStatus =
  | 'ranked'
  | 'qualified'
  | 'loved'
  | 'approved'
  | 'pending'
  | 'wip'
  | 'graveyard';

export type ClientType = 'stable' | 'lazer';
export type PatternCategory = 'rice' | 'hb' | 'ln';
export type ImportMode =
  | 'save_osz_to_songs'
  | 'extract_to_songs'
  | 'save_osz_to_dir'
  | 'lazer_auto_import';
export type MirrorId = 'sayobot' | 'osudirect' | 'beatconnect';
export type PackageVariant = 'novideo' | 'full' | 'mini';
export type ThemeMode = 'light' | 'dark';
export type Language = 'zh-CN' | 'en';

export type CuratedTier =
  | 'beginner_0_1k'
  | 'advance_1k_4k'
  | 'dan_6_8'
  | 'dan_9_10'
  | 'dan_alpha_beta'
  | 'dan_gamma_delta';

export type CuratedPriority = '优先' | '普通' | '困难' | '极难';

export interface CuratedEntry {
  bid: number;
  sid: number;
  title: string;
  artist: string;
  creator: string;
  version: string;
  tier: CuratedTier;
  mod: '-' | 'DT' | 'HT' | 'EZ';
  stars: number;
  bpm: number;
  lengthSec: number;
  keys: number;
  patternType: '常规' | 'HB' | 'LN';
  tags: string[];
  note: string;
  priority: CuratedPriority;
  bpCount?: number;
  avgPp?: number;
}

export interface AlphaOsuRecItem {
  bid: number;
  sid?: number;
  title: string;
  artist?: string;
  version: string;
  mod: string;
  stars: number;
  keys: number;
  passPercent: number;
  newRecordPercent: number;
  expectedPpGain: number;
  ppIncrement?: number;
  estimatedPp?: number;
  predictAccuracy?: number;
  currentPp?: number | null;
  lengthSec?: number;
  bpm?: number;
}

export interface BeatmapDiff {
  bid: number;
  sid: number;
  version: string;
  mode: 'mania' | 'osu' | 'taiko' | 'fruits';
  keys: number;
  stars: number;
  bpm: number;
  lengthSec: number;
  od: number | null;
  hp: number | null;
  circles: number;
  sliders: number;
  lnRatio: number | null;
  nps: number;
  playcount: number;
  passcount: number;
  passRate: number;
  patternCategory: PatternCategory;
  autoTags: string[];
}

export interface BeatmapSetItem {
  sid: number;
  title: string;
  titleUnicode?: string;
  artist: string;
  artistUnicode?: string;
  creator: string;
  status: MapStatus;
  bpm: number;
  playCount: number;
  favouriteCount: number;
  coverUrl: string;
  previewUrl: string;
  sourceTags: string[];
  diffs: BeatmapDiff[];
  owned?: boolean;
  curatedMeta?: CuratedEntry;
  alphaMeta?: AlphaOsuRecItem;
  practice?: PracticeTarget;
  savedSnapshot?: BeatmapTagSnapshot;
}

export interface PracticeTarget {
  bid: number;
  mod: string;
  version: string;
}

export interface SearchQueryParams {
  query: string;
  source?: SearchResult['source']; // Keep continuation offsets tied to the same provider.
  keys?: number | null; // null/undefined = all keys, e.g. 4 or 7
  minStars?: number | null;
  maxStars?: number | null;
  minBpm?: number | null;
  maxBpm?: number | null;
  minLength?: number | null;
  maxLength?: number | null;
  status?: MapStatus | 'all';
  patternCategory?: PatternCategory | 'all';
  sort?: 'plays_desc' | 'favourites_desc' | 'ranked_desc' | 'stars_asc' | 'stars_desc';
  offset?: number;
  limit?: number;
}

export interface SearchResult {
  items: BeatmapSetItem[];
  source: 'osudirect' | 'sayobot';
  hasMore: boolean;
  nextOffset: number;
  warning?: string;
}

export interface ParsedSearchSyntax {
  textQuery: string;
  keys?: number;
  minStars?: number;
  maxStars?: number;
  minBpm?: number;
  maxBpm?: number;
  minLength?: number;
  maxLength?: number;
  status?: MapStatus;
}

export interface ParsedImportItem {
  kind: 'sid' | 'bid';
  id: number;
  rawLine: string;
  note?: string;
}

export interface ParsedImportResult {
  items: ParsedImportItem[];
  totalLines: number;
  duplicatesRemoved: number;
  ignoredLines: number;
}

export interface CustomTag {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface BeatmapTagSnapshot {
  sid: number;
  practice?: PracticeTarget;
  title: string;
  artist: string;
  creator: string;
  status: MapStatus;
  bpm: number;
  coverUrl: string;
  previewUrl: string;
  keys: number[];
  minStars: number;
  maxStars: number;
  patternCategories: PatternCategory[];
  autoTags: string[];
}

export interface BeatmapUserAnnotation {
  sid: number;
  tagIds: string[];
  note: string;
  updatedAt: number;
  snapshot: BeatmapTagSnapshot;
}

export interface UserTagStore {
  version: number;
  tags: CustomTag[];
  annotations: Record<string, BeatmapUserAnnotation>;
}

export interface AppSettings {
  clientType: ClientType;
  osuDir: string;
  songsDir: string;
  lazerExePath: string;
  lazerImportedSids: number[];
  downloadDir: string;
  importMode: ImportMode;
  preferredMirror: MirrorId;
  packageVariant: PackageVariant;
  concurrency: number;
  theme: ThemeMode;
  language: Language;
  alphaUsername: string;
  alphaSession: AlphaOsuUserMeta | null;
  defaultKeyCount: number | null;
  skipOwnedOnBatch: boolean;
}

export type DownloadStatus =
  | 'queued'
  | 'downloading'
  | 'verifying'
  | 'importing'
  | 'completed'
  | 'skipped'
  | 'failed'
  | 'cancelled';

export interface DownloadRequestItem {
  sid: number;
  title: string;
  artist: string;
  creator?: string;
  coverUrl?: string;
}

export interface DownloadTask {
  id: string;
  sid: number;
  title: string;
  artist: string;
  coverUrl: string;
  status: DownloadStatus;
  mirror: MirrorId | null;
  attemptedMirrors: MirrorId[];
  bytesReceived: number;
  totalBytes: number;
  progress: number; // 0..100
  speedBytesPerSec: number;
  targetPath?: string;
  lazerState?: 'saved' | 'sent' | 'confirmed' | 'failed';
  error?: string;
  createdAt: number;
  finishedAt?: number;
}

export interface DownloadHistoryItem {
  sid: number;
  title: string;
  artist: string;
  mirror: MirrorId | null;
  sizeBytes: number;
  targetPath?: string;
  lazerState?: DownloadTask['lazerState'];
  status: 'completed' | 'failed';
  error?: string;
  timestamp: number;
}

export interface LocalOsuStatus {
  clientType: ClientType;
  detected: boolean;
  osuDir: string;
  songsDir: string;
  lazerDetected: boolean;
  lazerExePath: string;
  ownedCount: number;
  ownedSids: number[];
  lastScannedAt: number;
}

export interface AlphaOsuUserMeta {
  username: string;
  uid?: string;
  userId?: number;
  keyCount?: number;
  gameMode?: number;
  defaultMods?: string[];
  pp?: number;
  globalRank?: number;
  countryRank?: number;
  avatarUrl?: string;
}

export interface AlphaOsuLoginResult {
  success: boolean;
  user?: AlphaOsuUserMeta;
  message?: string;
  rankRestricted?: boolean;
}

export interface AlphaOsuRecommendParams {
  minStars?: number;
  maxStars?: number;
  minPassPercent?: number;
  maxPassPercent?: number;
  minNewRecordPercent?: number;
  keyCount?: number[];
  mods?: string[];
  page?: number;
  pageSize?: number;
}

export interface AlphaOsuRecommendResult {
  success: boolean;
  items: BeatmapSetItem[];
  total: number;
  message?: string;
  rankRestricted?: boolean;
}

export interface ResolvedImportEntry {
  input: ParsedImportItem;
  item?: BeatmapSetItem;
  error?: string;
}

export interface OsuDesktopApi {
  settings: {
    get: () => Promise<AppSettings>;
    update: (patch: Partial<AppSettings>) => Promise<AppSettings>;
    pickDirectory: (title: string) => Promise<string | null>;
    pickExecutable: (title: string) => Promise<string | null>;
  };
  localOsu: {
    getStatus: () => Promise<LocalOsuStatus>;
    rescan: () => Promise<LocalOsuStatus>;
    autoDetect: () => Promise<LocalOsuStatus>;
    openSongsFolder: () => Promise<void>;
    openDownloadFolder: () => Promise<void>;
    openPath: (targetPath: string) => Promise<void>;
    importOszToLazer: (filePaths: string[]) => Promise<{ launched: number; error?: string }>;
    onOwnedUpdated: (cb: (status: LocalOsuStatus) => void) => () => void;
  };
  search: {
    query: (params: SearchQueryParams) => Promise<SearchResult>;
    resolveByIds: (items: ParsedImportItem[]) => Promise<ResolvedImportEntry[]>;
  };
  curated: {
    list: () => Promise<BeatmapSetItem[]>;
    hydrate: (sids: number[]) => Promise<BeatmapSetItem[]>;
  };
  alphaosu: {
    getSession: () => Promise<AlphaOsuUserMeta | null>;
    login: (username: string) => Promise<AlphaOsuLoginResult>;
    logout: () => Promise<void>;
    getRecommendations: (params: AlphaOsuRecommendParams) => Promise<AlphaOsuRecommendResult>;
    getConfig: () => Promise<{ dataUpdatedTime?: number; reachable: boolean }>;
  };
  tags: {
    getStore: () => Promise<UserTagStore>;
    createTag: (name: string, color: string) => Promise<UserTagStore>;
    updateTag: (id: string, name: string, color: string) => Promise<UserTagStore>;
    deleteTag: (id: string) => Promise<UserTagStore>;
    setMapAnnotation: (
      sid: number,
      tagIds: string[],
      note: string,
      snapshot: BeatmapTagSnapshot
    ) => Promise<UserTagStore>;
    batchAddTag: (
      tagId: string,
      snapshots: BeatmapTagSnapshot[]
    ) => Promise<UserTagStore>;
    exportBackup: () => Promise<{ savedPath?: string; cancelled?: boolean }>;
    importBackup: () => Promise<{ store?: UserTagStore; importedCount?: number; cancelled?: boolean; error?: string }>;
  };
  downloads: {
    getQueue: () => Promise<DownloadTask[]>;
    getHistory: () => Promise<DownloadHistoryItem[]>;
    enqueue: (items: DownloadRequestItem[], options?: { skipOwned?: boolean }) => Promise<{
      added: number;
      skippedOwned: number;
      skippedDuplicate: number;
    }>;
    cancel: (taskId: string) => Promise<void>;
    retry: (taskId: string) => Promise<void>;
    confirmLazerImport: (taskId: string) => Promise<void>;
    retryAllFailed: () => Promise<void>;
    clearCompleted: () => Promise<void>;
    onQueueUpdated: (cb: (tasks: DownloadTask[]) => void) => () => void;
  };
  shell: {
    openExternal: (url: string) => Promise<void>;
  };
}
