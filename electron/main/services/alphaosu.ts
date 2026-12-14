import { analyzeManiaDiff } from '../../../shared/pattern-analyzer';
import type {
  AlphaOsuLoginResult,
  AlphaOsuRecItem,
  AlphaOsuRecommendParams,
  AlphaOsuRecommendResult,
  AlphaOsuUserMeta,
  BeatmapSetItem,
} from '../../../shared/types';
import type { OsuSearchService } from './osu-search';

const BASE_URL = 'https://alphaosu.keytoix.vip';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KEYDROP/1.0';

function extractCookieHeader(headers: Headers): string {
  const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const rawCookies = typeof getSetCookie === 'function'
    ? getSetCookie.call(headers)
    : headers.get('set-cookie')
      ? [headers.get('set-cookie') as string]
      : [];

  return rawCookies
    .map((line) => line.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

function normalizePercent(val: unknown): number {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return 0;
  return n <= 1 ? Number((n * 100).toFixed(1)) : Number(n.toFixed(1));
}

export class AlphaOsuService {
  private cookieHeader = '';
  private currentUser: AlphaOsuUserMeta | null = null;

  constructor(
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly searchService?: OsuSearchService
  ) {}

  getCurrentUser(): AlphaOsuUserMeta | null {
    return this.currentUser ? { ...this.currentUser } : null;
  }

  logout(): void {
    this.cookieHeader = '';
    this.currentUser = null;
  }

  async getConfig(): Promise<{ dataUpdatedTime?: number; reachable: boolean }> {
    try {
      const res = await this.fetchImpl(`${BASE_URL}/api/v1/config`, {
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': USER_AGENT },
      });
      if (!res.ok) return { reachable: false };
      const json = (await res.json()) as { data?: { dataUpdatedTime?: number } };
      return {
        reachable: true,
        dataUpdatedTime: json.data?.dataUpdatedTime,
      };
    } catch {
      return { reachable: false };
    }
  }

  async login(username: string): Promise<AlphaOsuLoginResult> {
    const trimmed = username.trim();
    if (!trimmed) {
      return { success: false, message: '请输入 osu! 用户名' };
    }

    try {
      const res = await this.fetchImpl(`${BASE_URL}/api/v1/login`, {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: JSON.stringify({ username: trimmed }),
      });

      const cookie = extractCookieHeader(res.headers);
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        code?: number;
        message?: string;
        data?: any;
      } | null;

      if (!res.ok || !json || json.success === false) {
        const rawMsg = json?.message || `HTTP ${res.status}`;
        const looksRankRestricted =
          /not found|rank|10000|9999|exist|收录|排名|未找到/i.test(rawMsg) ||
          res.status === 404 ||
          json?.code === 404;

        return {
          success: false,
          rankRestricted: looksRankRestricted,
          message: looksRankRestricted
            ? `AlphaOsu 暂未收录「${trimmed}」（目前仅支持 mania 世界前 9,999 或国区前 10,000 名）。你可以直接使用内置「段位精选库」，或输入好友/上榜玩家用户名参考推荐。`
            : `AlphaOsu 登录失败：${rawMsg}`,
        };
      }

      if (cookie) {
        this.cookieHeader = cookie;
      }

      const d = json.data ?? {};
      this.currentUser = {
        username: String(d.username ?? d.name ?? trimmed),
        userId: d.userId ? Number(d.userId) : d.id ? Number(d.id) : undefined,
        pp: d.pp !== undefined ? Number(d.pp) : undefined,
        globalRank: d.globalRank !== undefined ? Number(d.globalRank) : undefined,
        countryRank: d.countryRank !== undefined ? Number(d.countryRank) : undefined,
        avatarUrl: d.avatarUrl ? String(d.avatarUrl) : undefined,
      };

      return { success: true, user: this.currentUser };
    } catch (err) {
      return {
        success: false,
        message: `无法连接 AlphaOsu：${err instanceof Error ? err.message : '网络异常'}，可先使用内置段位精选库。`,
      };
    }
  }

  async getRecommendations(params: AlphaOsuRecommendParams): Promise<AlphaOsuRecommendResult> {
    if (!this.currentUser && !this.cookieHeader) {
      return {
        success: false,
        items: [],
        total: 0,
        message: '请先输入 osu! 用户名登录 AlphaOsu',
      };
    }

    const qs = new URLSearchParams();
    qs.set('gameMode', '3');
    qs.set('rule', '4');
    qs.set('current', String(params.page ?? 1));
    qs.set('pageSize', String(params.pageSize ?? 30));

    const minPass = (params.minPassPercent ?? 20) / 100;
    const maxPass = (params.maxPassPercent ?? 100) / 100;
    qs.set('passPercent', `${minPass},${maxPass}`);

    const minNew = (params.minNewRecordPercent ?? 20) / 100;
    qs.set('newRecordPercent', `${minNew},1`);

    if (params.minStars !== undefined || params.maxStars !== undefined) {
      qs.set('difficulty', `${params.minStars ?? 0},${params.maxStars ?? 15}`);
    }
    if (params.keyCount && params.keyCount.length > 0) {
      qs.set('keyCount', params.keyCount.join(','));
    }
    if (params.mods && params.mods.length > 0) {
      qs.set('mods', params.mods.join(','));
    }

    try {
      const res = await this.fetchImpl(`${BASE_URL}/api/v1/self/maps/recommend?${qs.toString()}`, {
        signal: AbortSignal.timeout(12000),
        headers: {
          'User-Agent': USER_AGENT,
          ...(this.cookieHeader ? { Cookie: this.cookieHeader } : {}),
        },
      });

      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: any;
      } | null;

      if (!res.ok || !json || json.success === false) {
        return {
          success: false,
          items: [],
          total: 0,
          message: json?.message || `获取 AlphaOsu 推荐失败 (HTTP ${res.status})`,
        };
      }

      const rawList: any[] = Array.isArray(json.data?.list)
        ? json.data.list
        : Array.isArray(json.data?.records)
          ? json.data.records
          : Array.isArray(json.data)
            ? json.data
            : [];

      const total = Number(json.data?.total ?? rawList.length);
      const items: BeatmapSetItem[] = [];

      for (const row of rawList) {
        const bid = Number(row.beatmapId ?? row.bid ?? row.id ?? 0);
        let sid = Number(row.beatmapSetId ?? row.beatmapsetId ?? row.sid ?? 0);
        if (!sid && bid && this.searchService) {
          const resolved = await this.searchService.fetchSetByBid(bid);
          if (resolved) sid = resolved.sid;
        }
        if (!sid) continue;

        const stars = Number(Number(row.difficulty ?? row.star ?? row.stars ?? 0).toFixed(2));
        const keys = Math.round(Number(row.keyCount ?? row.cs ?? 4));
        const bpm = Math.round(Number(row.bpm ?? 0));
        const lengthSec = Math.round(Number(row.length ?? row.totalLength ?? 0));

        const alphaMeta: AlphaOsuRecItem = {
          bid,
          sid,
          title: String(row.title ?? row.name ?? `Beatmap #${sid}`),
          artist: row.artist ? String(row.artist) : undefined,
          version: String(row.version ?? ''),
          mod: String(row.mods ?? row.mod ?? '-'),
          stars,
          keys,
          passPercent: normalizePercent(row.passPercent ?? row.passProbability),
          newRecordPercent: normalizePercent(row.newRecordPercent ?? row.recordProbability),
          expectedPpGain: Number(Number(row.ppIncrement ?? row.expectedPpGain ?? row.ppGain ?? 0).toFixed(2)),
          estimatedPp: row.predictPp !== undefined ? Number(Number(row.predictPp).toFixed(1)) : undefined,
          lengthSec,
          bpm,
        };

        const cached = this.searchService ? await this.searchService.fetchSetBySid(sid) : null;
        if (cached) {
          items.push({ ...cached, alphaMeta });
        } else {
          const analysis = analyzeManiaDiff({
            circles: Number(row.countCircles ?? 0),
            sliders: Number(row.countSliders ?? 0),
            lengthSec,
            playcount: Number(row.playcount ?? 0),
            passcount: Number(row.passcount ?? 0),
            bpm,
            stars,
          });
          items.push({
            sid,
            title: alphaMeta.title,
            artist: alphaMeta.artist ?? '',
            creator: String(row.creator ?? ''),
            status: 'ranked',
            bpm,
            playCount: Number(row.playcount ?? 0),
            favouriteCount: 0,
            coverUrl: `https://assets.ppy.sh/beatmaps/${sid}/covers/card.jpg`,
            previewUrl: `https://b.ppy.sh/preview/${sid}.mp3`,
            sourceTags: [],
            diffs: [
              {
                bid,
                sid,
                version: alphaMeta.version,
                mode: 'mania',
                keys,
                stars,
                bpm,
                lengthSec,
                od: Number(row.od ?? 0),
                hp: Number(row.hp ?? 0),
                circles: Number(row.countCircles ?? 0),
                sliders: Number(row.countSliders ?? 0),
                playcount: Number(row.playcount ?? 0),
                passcount: Number(row.passcount ?? 0),
                ...analysis,
              },
            ],
            alphaMeta,
          });
        }
      }

      return { success: true, items, total };
    } catch (err) {
      return {
        success: false,
        items: [],
        total: 0,
        message: `AlphaOsu 请求超时或失败：${err instanceof Error ? err.message : '网络异常'}`,
      };
    }
  }
}
