import { analyzeManiaDiff } from '../../../shared/pattern-analyzer';
import { parseSearchSyntax } from '../../../shared/search-syntax';
import type {
  BeatmapDiff,
  BeatmapSetItem,
  MapStatus,
  ParsedImportItem,
  ResolvedImportEntry,
  SearchQueryParams,
  SearchResult,
} from '../../../shared/types';
import type { AppStore } from './store';

const USER_AGENT = 'KEYDROP-OsuManiaDownloader/1.0';

function mapStatusFromNumber(approved: number): MapStatus {
  switch (approved) {
    case 1:
      return 'ranked';
    case 2:
      return 'approved';
    case 3:
      return 'qualified';
    case 4:
      return 'loved';
    case 0:
      return 'pending';
    case -1:
      return 'wip';
    default:
      return 'graveyard';
  }
}

function mapStatusToOsuDirectCode(status?: MapStatus | 'all'): string | undefined {
  switch (status) {
    case 'ranked':
      return '1';
    case 'approved':
      return '2';
    case 'qualified':
      return '3';
    case 'loved':
      return '4';
    case 'pending':
      return '0';
    case 'wip':
      return '-1';
    case 'graveyard':
      return '-2';
    default:
      return undefined;
  }
}

function mapStatusToSayobotClass(status?: MapStatus | 'all'): number {
  switch (status) {
    case 'ranked':
    case 'approved':
      return 1;
    case 'qualified':
      return 2;
    case 'loved':
      return 4;
    case 'pending':
    case 'wip':
      return 8;
    case 'graveyard':
      return 16;
    default:
      return 1 | 2 | 4 | 8 | 16;
  }
}

function normalizeOsuDirectSet(raw: any): BeatmapSetItem | null {
  if (!raw || !Number.isFinite(Number(raw.id))) return null;
  const sid = Number(raw.id);
  const rawBeatmaps = Array.isArray(raw.beatmaps) ? raw.beatmaps : [];
  const maniaDiffs: BeatmapDiff[] = [];

  for (const bm of rawBeatmaps) {
    const isMania = bm.mode === 'mania' || bm.mode_int === 3;
    if (!isMania || bm.convert === true) continue;
    const analysis = analyzeManiaDiff({
      circles: bm.count_circles ?? 0,
      sliders: bm.count_sliders ?? 0,
      lengthSec: bm.total_length ?? bm.hit_length ?? 0,
      playcount: bm.playcount ?? 0,
      passcount: bm.passcount ?? 0,
      bpm: bm.bpm ?? raw.bpm ?? 0,
      stars: bm.difficulty_rating ?? 0,
    });

    maniaDiffs.push({
      bid: Number(bm.id),
      sid,
      version: String(bm.version ?? ''),
      mode: 'mania',
      keys: Math.round(Number(bm.cs ?? 4)),
      stars: Number((Number(bm.difficulty_rating ?? 0)).toFixed(2)),
      bpm: Math.round(Number(bm.bpm ?? raw.bpm ?? 0)),
      lengthSec: Math.round(Number(bm.total_length ?? bm.hit_length ?? 0)),
      od: Number(bm.accuracy ?? 0),
      hp: Number(bm.drain ?? 0),
      circles: Number(bm.count_circles ?? 0),
      sliders: Number(bm.count_sliders ?? 0),
      playcount: Number(bm.playcount ?? 0),
      passcount: Number(bm.passcount ?? 0),
      ...analysis,
    });
  }

  if (maniaDiffs.length === 0) return null;
  maniaDiffs.sort((a, b) => a.stars - b.stars);

  const statusRaw = String(raw.status ?? 'ranked').toLowerCase() as MapStatus;
  return {
    sid,
    title: String(raw.title ?? ''),
    titleUnicode: raw.title_unicode ? String(raw.title_unicode) : undefined,
    artist: String(raw.artist ?? ''),
    artistUnicode: raw.artist_unicode ? String(raw.artist_unicode) : undefined,
    creator: String(raw.creator ?? ''),
    status: statusRaw,
    bpm: Math.round(Number(raw.bpm ?? maniaDiffs[0].bpm ?? 0)),
    playCount: Number(raw.play_count ?? 0),
    favouriteCount: Number(raw.favourite_count ?? 0),
    coverUrl: `https://assets.ppy.sh/beatmaps/${sid}/covers/card.jpg`,
    previewUrl: `https://b.ppy.sh/preview/${sid}.mp3`,
    sourceTags: String(raw.tags ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 12),
    diffs: maniaDiffs,
  };
}

export function normalizeSayobotInfo(data: any): BeatmapSetItem | null {
  if (!data || !Number.isFinite(Number(data.sid))) return null;
  const sid = Number(data.sid);
  const bidData = Array.isArray(data.bid_data) ? data.bid_data : [];
  const maniaDiffs: BeatmapDiff[] = [];

  for (const bm of bidData) {
    if (Number(bm.mode) !== 3) continue;
    const analysis = analyzeManiaDiff({
      circles: bm.circles ?? 0,
      sliders: bm.sliders ?? 0,
      lengthSec: bm.length ?? 0,
      playcount: bm.playcount ?? 0,
      passcount: bm.passcount ?? 0,
      bpm: data.bpm ?? 0,
      stars: bm.star ?? 0,
    });

    maniaDiffs.push({
      bid: Number(bm.bid),
      sid,
      version: String(bm.version ?? ''),
      mode: 'mania',
      keys: Math.round(Number(bm.CS ?? 4)),
      stars: Number((Number(bm.star ?? 0)).toFixed(2)),
      bpm: Math.round(Number(data.bpm ?? 0)),
      lengthSec: Math.round(Number(bm.length ?? 0)),
      od: Number(bm.OD ?? 0),
      hp: Number(bm.HP ?? 0),
      circles: Number(bm.circles ?? 0),
      sliders: Number(bm.sliders ?? 0),
      playcount: Number(bm.playcount ?? 0),
      passcount: Number(bm.passcount ?? 0),
      ...analysis,
    });
  }

  if (maniaDiffs.length === 0) return null;
  maniaDiffs.sort((a, b) => a.stars - b.stars);

  return {
    sid,
    title: String(data.title ?? ''),
    titleUnicode: data.titleU ? String(data.titleU) : undefined,
    artist: String(data.artist ?? ''),
    artistUnicode: data.artistU ? String(data.artistU) : undefined,
    creator: String(data.creator ?? ''),
    status: mapStatusFromNumber(Number(data.approved ?? 1)),
    bpm: Math.round(Number(data.bpm ?? 0)),
    playCount: Number(data.play_count ?? 0),
    favouriteCount: Number(data.favourite_count ?? 0),
    coverUrl: `https://assets.ppy.sh/beatmaps/${sid}/covers/card.jpg`,
    previewUrl: `https://b.ppy.sh/preview/${sid}.mp3`,
    sourceTags: String(data.tags ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 12),
    diffs: maniaDiffs,
  };
}

function matchesDiffFilters(diff: BeatmapDiff, filters: NormalizedFilters): boolean {
  if (filters.keys && diff.keys !== filters.keys) return false;
  if (filters.minStars !== undefined && diff.stars < filters.minStars) return false;
  if (filters.maxStars !== undefined && diff.stars > filters.maxStars) return false;
  if (filters.minBpm !== undefined && diff.bpm < filters.minBpm) return false;
  if (filters.maxBpm !== undefined && diff.bpm > filters.maxBpm) return false;
  if (filters.minLength !== undefined && diff.lengthSec < filters.minLength) return false;
  if (filters.maxLength !== undefined && diff.lengthSec > filters.maxLength) return false;
  if (filters.patternCategory && filters.patternCategory !== 'all') {
    if (diff.patternCategory !== filters.patternCategory) return false;
  }
  return true;
}

interface NormalizedFilters {
  textQuery: string;
  keys?: number;
  minStars?: number;
  maxStars?: number;
  minBpm?: number;
  maxBpm?: number;
  minLength?: number;
  maxLength?: number;
  status: MapStatus | 'all';
  patternCategory: 'rice' | 'hb' | 'ln' | 'all';
  sort: NonNullable<SearchQueryParams['sort']>;
  offset: number;
  limit: number;
}

export class OsuSearchService {
  constructor(
    private readonly store: AppStore,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  private normalizeFilters(params: SearchQueryParams): NormalizedFilters {
    const parsed = parseSearchSyntax(params.query ?? '');
    return {
      textQuery: parsed.textQuery,
      keys: parsed.keys ?? (params.keys ?? undefined),
      minStars: parsed.minStars ?? (params.minStars ?? undefined),
      maxStars: parsed.maxStars ?? (params.maxStars ?? undefined),
      minBpm: parsed.minBpm ?? (params.minBpm ?? undefined),
      maxBpm: parsed.maxBpm ?? (params.maxBpm ?? undefined),
      minLength: parsed.minLength ?? (params.minLength ?? undefined),
      maxLength: parsed.maxLength ?? (params.maxLength ?? undefined),
      status: parsed.status ?? params.status ?? 'ranked',
      patternCategory: params.patternCategory ?? 'all',
      sort: params.sort ?? 'plays_desc',
      offset: Math.max(0, params.offset ?? 0),
      limit: Math.max(10, Math.min(50, params.limit ?? 24)),
    };
  }

  async search(params: SearchQueryParams): Promise<SearchResult> {
    const filters = this.normalizeFilters(params);

    // Direct numeric ID search shortcut (sid or bid)
    if (/^\d{4,8}$/.test(filters.textQuery)) {
      const id = Number(filters.textQuery);
      const bySid = await this.fetchSetBySid(id);
      const byBid = bySid ? null : await this.fetchSetByBid(id);
      const found = bySid ?? byBid;
      return {
        items: found ? [found] : [],
        source: 'sayobot',
        hasMore: false,
        nextOffset: 0,
      };
    }

    // Try osu.direct first (returns full diffs in one call), fall back to Sayobot
    try {
      const items = await this.searchOsuDirect(filters);
      return {
        items,
        source: 'osudirect',
        hasMore: items.length >= Math.min(8, filters.limit),
        nextOffset: filters.offset + filters.limit,
      };
    } catch {
      const items = await this.searchSayobot(filters);
      return {
        items,
        source: 'sayobot',
        hasMore: items.length >= Math.min(8, filters.limit),
        nextOffset: filters.offset + filters.limit,
        warning: 'osu.direct 暂不可达，已自动切换至 Sayobot（小夜镜像）检索',
      };
    }
  }

  private async searchOsuDirect(filters: NormalizedFilters): Promise<BeatmapSetItem[]> {
    const qs = new URLSearchParams();
    qs.set('mode', '3');
    // Fetch a slightly wider batch so post-filtering (keys/stars/pattern) yields a full page
    const fetchAmount = Math.min(60, filters.limit * 2);
    qs.set('amount', String(fetchAmount));
    qs.set('offset', String(filters.offset));

    const statusCode = mapStatusToOsuDirectCode(filters.status);
    if (statusCode !== undefined) qs.set('status', statusCode);
    if (filters.textQuery) qs.set('query', filters.textQuery);

    if (filters.sort === 'plays_desc') qs.set('sort', 'play_count:desc');
    else if (filters.sort === 'favourites_desc') qs.set('sort', 'favourite_count:desc');
    else if (filters.sort === 'ranked_desc') qs.set('sort', 'ranked_date:desc');

    const res = await this.fetchImpl(`https://osu.direct/api/v2/search?${qs.toString()}`, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) {
      throw new Error(`osu.direct HTTP ${res.status}`);
    }
    const rawList = await res.json();
    if (!Array.isArray(rawList)) {
      throw new Error('osu.direct returned non-array payload');
    }

    const items: BeatmapSetItem[] = [];
    for (const raw of rawList) {
      const normalized = normalizeOsuDirectSet(raw);
      if (!normalized) continue;
      this.store.cacheBeatmapSet(normalized);
      const matchingDiffs = normalized.diffs.filter((d) => matchesDiffFilters(d, filters));
      if (matchingDiffs.length === 0) continue;
      items.push({ ...normalized, diffs: matchingDiffs });
    }

    this.applyClientSort(items, filters.sort);
    return items.slice(0, filters.limit);
  }

  private async searchSayobot(filters: NormalizedFilters): Promise<BeatmapSetItem[]> {
    const payload: Record<string, unknown> = {
      cmd: 'beatmaplist',
      limit: Math.min(30, filters.limit),
      offset: filters.offset,
      type: 'search',
      mode: 8, // mania bitmask
      class: mapStatusToSayobotClass(filters.status),
      keyword: filters.textQuery,
    };
    if (filters.keys) payload.cs = [filters.keys, filters.keys];
    if (filters.minStars !== undefined || filters.maxStars !== undefined) {
      payload.stars = [filters.minStars ?? 0, filters.maxStars ?? 15];
    }
    if (filters.minBpm !== undefined || filters.maxBpm !== undefined) {
      payload.bpm = [filters.minBpm ?? 0, filters.maxBpm ?? 999];
    }
    if (filters.minLength !== undefined || filters.maxLength !== undefined) {
      payload.length = [filters.minLength ?? 0, filters.maxLength ?? 3600];
    }

    const res = await this.fetchImpl('https://api.sayobot.cn/?post', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Sayobot HTTP ${res.status}`);
    }
    const json = (await res.json()) as { data?: Array<{ sid: number }> };
    const sids = (json.data ?? []).map((x) => Number(x.sid)).filter((id) => id > 0);

    const hydrated = await this.mapWithConcurrency(sids, 6, (sid) => this.fetchSetBySid(sid));
    const items: BeatmapSetItem[] = [];
    for (const item of hydrated) {
      if (!item) continue;
      const matchingDiffs = item.diffs.filter((d) => matchesDiffFilters(d, filters));
      if (matchingDiffs.length === 0) continue;
      items.push({ ...item, diffs: matchingDiffs });
    }

    this.applyClientSort(items, filters.sort);
    return items;
  }

  private applyClientSort(items: BeatmapSetItem[], sort: NormalizedFilters['sort']): void {
    if (sort === 'stars_asc') {
      items.sort((a, b) => (a.diffs[0]?.stars ?? 0) - (b.diffs[0]?.stars ?? 0));
    } else if (sort === 'stars_desc') {
      items.sort(
        (a, b) =>
          (b.diffs[b.diffs.length - 1]?.stars ?? 0) - (a.diffs[a.diffs.length - 1]?.stars ?? 0)
      );
    } else if (sort === 'favourites_desc') {
      items.sort((a, b) => b.favouriteCount - a.favouriteCount);
    } else if (sort === 'plays_desc') {
      items.sort((a, b) => b.playCount - a.playCount);
    }
  }

  async fetchSetBySid(sid: number): Promise<BeatmapSetItem | null> {
    const cached = this.store.getCachedBeatmapSet(sid);
    if (cached) return cached;

    try {
      const res = await this.fetchImpl(`https://api.sayobot.cn/v2/beatmapinfo?K=${sid}&T=0`, {
        signal: AbortSignal.timeout(8000),
        headers: { 'User-Agent': USER_AGENT },
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: unknown };
        const item = normalizeSayobotInfo(json.data);
        if (item) {
          this.store.cacheBeatmapSet(item);
          return item;
        }
      }
    } catch {
      // Fallback to osu.direct
    }

    try {
      const res = await this.fetchImpl(`https://osu.direct/api/v2/s/${sid}`, {
        signal: AbortSignal.timeout(8000),
        headers: { 'User-Agent': USER_AGENT },
      });
      if (res.ok) {
        const json = await res.json();
        const item = normalizeOsuDirectSet(json);
        if (item) {
          this.store.cacheBeatmapSet(item);
          return item;
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  async fetchSetByBid(bid: number): Promise<BeatmapSetItem | null> {
    const cachedSid = this.store.getCachedSid(bid);
    if (cachedSid) {
      const cachedSet = this.store.getCachedBeatmapSet(cachedSid);
      if (cachedSet) return cachedSet;
    }

    try {
      const res = await this.fetchImpl(`https://api.sayobot.cn/v2/beatmapinfo?K=${bid}&T=1`, {
        signal: AbortSignal.timeout(8000),
        headers: { 'User-Agent': USER_AGENT },
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: unknown };
        const item = normalizeSayobotInfo(json.data);
        if (item) {
          this.store.cacheBeatmapSet(item);
          this.store.cacheBidToSid(bid, item.sid);
          return item;
        }
      }
    } catch {
      // Fallback to osu.direct
    }

    try {
      const res = await this.fetchImpl(`https://osu.direct/api/v2/b/${bid}`, {
        signal: AbortSignal.timeout(8000),
        headers: { 'User-Agent': USER_AGENT },
      });
      if (res.ok) {
        const bm = (await res.json()) as { beatmapset_id?: number };
        if (bm?.beatmapset_id) {
          this.store.cacheBidToSid(bid, bm.beatmapset_id);
          return this.fetchSetBySid(bm.beatmapset_id);
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  async resolveByIds(inputs: ParsedImportItem[]): Promise<ResolvedImportEntry[]> {
    return this.mapWithConcurrency(inputs, 5, async (input): Promise<ResolvedImportEntry> => {
      try {
        const item =
          input.kind === 'sid'
            ? await this.fetchSetBySid(input.id)
            : await this.fetchSetByBid(input.id);
        if (!item) {
          return { input, error: `未找到对应的 mania 谱面 (${input.kind}=${input.id})` };
        }
        return { input, item };
      } catch (err) {
        return {
          input,
          error: err instanceof Error ? err.message : '解析失败',
        };
      }
    });
  }

  private async mapWithConcurrency<T, R>(
    items: T[],
    concurrency: number,
    worker: (item: T) => Promise<R>
  ): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let idx = 0;
    const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (idx < items.length) {
        const current = idx++;
        results[current] = await worker(items[current]);
      }
    });
    await Promise.all(runners);
    return results;
  }
}
