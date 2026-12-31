import type {
  AlphaOsuLoginResult,
  AlphaOsuRecItem,
  AlphaOsuRecommendParams,
  AlphaOsuRecommendResult,
  AlphaOsuUserMeta,
  BeatmapSetItem,
  PatternCategory,
} from '../../../shared/types';
import type { OsuSearchService } from './osu-search';

const BASE_URL = 'https://alphaosu.keytoix.vip';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KEYDROP/1.0';

function extractCookieHeader(headers: Headers): string {
  const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const rawCookies =
    typeof getSetCookie === 'function'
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
  return n <= 1 ? Number((n * 100).toFixed(2)) : Number(n.toFixed(2));
}

function parseMapName(rawName: string): { title: string; version: string } {
  const idx = rawName.lastIndexOf(' - ');
  if (idx > 0 && idx < rawName.length - 3) {
    return {
      title: rawName.slice(0, idx).trim(),
      version: rawName.slice(idx + 3).trim(),
    };
  }
  return { title: rawName.trim(), version: '' };
}

function extractSidFromCoverUrl(url: unknown): number {
  if (typeof url !== 'string') return 0;
  const match = url.match(/\/beatmaps\/(\d+)\//i);
  return match ? Number(match[1]) : 0;
}

function extractBidFromRow(row: any): number {
  if (Number.isFinite(Number(row.beatmapId)) && Number(row.beatmapId) > 0) {
    return Number(row.beatmapId);
  }
  if (Number.isFinite(Number(row.bid)) && Number(row.bid) > 0) {
    return Number(row.bid);
  }
  if (typeof row.mapLink === 'string') {
    const m = row.mapLink.match(/\/(?:beatmaps|b)\/(\d+)/i);
    if (m) return Number(m[1]);
  }
  if (typeof row.id === 'string') {
    const first = Number(row.id.split('/')[0]);
    if (Number.isFinite(first) && first > 0) return first;
  }
  return 0;
}

function formatModLabel(rawMod: unknown): string {
  if (Array.isArray(rawMod)) {
    const cleaned = rawMod.map((m) => String(m).toUpperCase()).filter((m) => m && m !== 'NM');
    return cleaned.length > 0 ? cleaned.join('') : '-';
  }
  const s = String(rawMod ?? '').trim().toUpperCase();
  if (!s || s === 'NM') return '-';
  return s;
}

function mapAlphaError(code: number | undefined, rawMsg: string, username?: string): {
  message: string;
  rankRestricted: boolean;
} {
  if (code === 10404 || /not found|rank|10000|9999|exist|收录|排名|未找到/i.test(rawMsg)) {
    return {
      rankRestricted: true,
      message: `AlphaOsu 暂未收录${username ? `「${username}」` : '该账号'}（目前仅支持 mania 世界前 9,999 或国区前 10,000 名）。你可以直接使用内置「段位精选库」，或输入好友/上榜玩家用户名参考推荐。`,
    };
  }
  if (code === 10403 || /invalid uid/i.test(rawMsg)) {
    return { rankRestricted: false, message: 'AlphaOsu 会话 UID 无效，请重新输入用户名连接。' };
  }
  if (code === 10513) {
    return { rankRestricted: false, message: 'AlphaOsu 刷新过于频繁，请稍后再试。' };
  }
  if (code === 10503) {
    return { rankRestricted: false, message: 'AlphaOsu 暂时无法连接到 osu! 服务，请稍后重试。' };
  }
  if (code === 10500) {
    return { rankRestricted: false, message: 'AlphaOsu 服务器开小差了，请稍后重试。' };
  }
  return { rankRestricted: false, message: rawMsg || 'AlphaOsu 请求失败' };
}

function buildPatternFromSliderRatio(sliderRatio: number, lengthSec: number, bpm: number): {
  lnRatio: number;
  patternCategory: PatternCategory;
  autoTags: string[];
} {
  const lnRatio = Number.isFinite(sliderRatio) ? Math.max(0, Math.min(1, sliderRatio)) : 0;
  let patternCategory: PatternCategory = 'rice';
  const autoTags: string[] = [];

  if (lnRatio >= 0.4) {
    patternCategory = 'ln';
    autoTags.push('LN(面)');
  } else if (lnRatio >= 0.15) {
    patternCategory = 'hb';
    autoTags.push('HB(混合)');
  } else {
    autoTags.push('常规(米)');
  }

  if (bpm >= 210) autoTags.push('高速BPM');
  if (lengthSec >= 240) autoTags.push('耐力长图');
  else if (lengthSec > 0 && lengthSec <= 105) autoTags.push('短小水图');

  return { lnRatio, patternCategory, autoTags };
}

export class AlphaOsuService {
  private uid = '';
  private cookieHeader = '';
  private currentUser: AlphaOsuUserMeta | null = null;

  constructor(
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly searchService?: OsuSearchService,
    private readonly onSessionUpdated?: (user: AlphaOsuUserMeta | null) => void
  ) {}

  getCurrentUser(): AlphaOsuUserMeta | null {
    return this.currentUser ? { ...this.currentUser } : null;
  }

  restoreSession(user: AlphaOsuUserMeta | null | undefined): void {
    if (!user || !user.uid || !user.username) {
      this.uid = '';
      this.currentUser = null;
      return;
    }
    this.uid = String(user.uid);
    this.currentUser = { ...user, uid: String(user.uid) };
  }

  logout(): void {
    this.uid = '';
    this.cookieHeader = '';
    this.currentUser = null;
    this.onSessionUpdated?.(null);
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
        const mapped = mapAlphaError(json?.code, json?.message || `HTTP ${res.status}`, trimmed);
        return {
          success: false,
          rankRestricted: mapped.rankRestricted,
          message: mapped.message,
        };
      }

      const d = json.data ?? {};
      const resolvedUid = d.uid !== undefined && d.uid !== null ? String(d.uid) : d.userId ? String(d.userId) : '';
      if (!resolvedUid) {
        return {
          success: false,
          message: 'AlphaOsu 登录响应未返回有效 UID，请确认用户名正确后重试。',
        };
      }

      this.uid = resolvedUid;
      if (cookie) {
        this.cookieHeader = cookie;
      }

      this.currentUser = {
        username: String(d.username ?? d.name ?? trimmed),
        uid: resolvedUid,
        userId: Number.isFinite(Number(resolvedUid)) ? Number(resolvedUid) : undefined,
        keyCount: d.keyCount !== undefined ? Number(d.keyCount) : undefined,
        gameMode: d.gameMode !== undefined ? Number(d.gameMode) : 3,
        defaultMods: Array.isArray(d.mod) ? d.mod.map(String) : undefined,
        pp: d.pp !== undefined ? Number(d.pp) : undefined,
        globalRank: d.globalRank !== undefined ? Number(d.globalRank) : undefined,
        countryRank: d.countryRank !== undefined ? Number(d.countryRank) : undefined,
        avatarUrl: d.avatarUrl ? String(d.avatarUrl) : undefined,
      };

      this.onSessionUpdated?.(this.currentUser);
      return { success: true, user: this.currentUser };
    } catch (err) {
      return {
        success: false,
        message: `无法连接 AlphaOsu：${err instanceof Error ? err.message : '网络异常'}，可先使用内置段位精选库。`,
      };
    }
  }

  async getRecommendations(
    params: AlphaOsuRecommendParams,
    allowRelogin = true
  ): Promise<AlphaOsuRecommendResult> {
    if (!this.uid) {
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
    qs.set('pageSize', String(params.pageSize ?? 24));

    const minPass = (params.minPassPercent ?? 20) / 100;
    const maxPass = (params.maxPassPercent ?? 100) / 100;
    qs.set('passPercent', `${minPass},${maxPass}`);

    const minNew = (params.minNewRecordPercent ?? 20) / 100;
    qs.set('newRecordPercent', `${minNew},1`);

    if (params.minStars !== undefined || params.maxStars !== undefined) {
      qs.set('difficulty', `${params.minStars ?? 0},${params.maxStars ?? 15}`);
    }
    if (params.keyCount && params.keyCount.length === 1) {
      qs.set('keyCount', String(params.keyCount[0]));
    }
    if (params.mods && params.mods.length > 0) {
      qs.set('mod', params.mods.join(','));
    }

    try {
      const res = await this.fetchImpl(`${BASE_URL}/api/v1/self/maps/recommend?${qs.toString()}`, {
        signal: AbortSignal.timeout(12000),
        headers: {
          'User-Agent': USER_AGENT,
          uid: this.uid,
          ...(this.cookieHeader ? { Cookie: this.cookieHeader } : {}),
        },
      });

      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        code?: number;
        message?: string;
        data?: any;
      } | null;

      if (!res.ok || !json || json.success === false) {
        const isUidError =
          json?.code === 10403 || /invalid uid/i.test(json?.message || '');
        if (isUidError && allowRelogin && this.currentUser?.username) {
          const relogin = await this.login(this.currentUser.username);
          if (relogin.success) {
            return this.getRecommendations(params, false);
          }
        }

        const mapped = mapAlphaError(json?.code, json?.message || `HTTP ${res.status}`);
        return {
          success: false,
          items: [],
          total: 0,
          rankRestricted: mapped.rankRestricted,
          message: mapped.message,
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
        const bid = extractBidFromRow(row);
        let sid =
          Number(row.beatmapSetId ?? row.beatmapsetId ?? row.sid ?? 0) ||
          extractSidFromCoverUrl(row.mapCoverUrl);

        if (!sid && bid && this.searchService) {
          const resolved = await this.searchService.fetchSetByBid(bid);
          if (resolved) sid = resolved.sid;
        }
        if (!sid) continue;

        const parsedName =
          typeof row.mapName === 'string' && row.mapName.trim()
            ? parseMapName(row.mapName)
            : { title: String(row.title ?? row.name ?? `Beatmap #${sid}`), version: String(row.version ?? '') };

        const stars = Number(Number(row.difficulty ?? row.star ?? row.stars ?? 0).toFixed(2));
        const keys = Math.round(Number(row.keyCount ?? row.cs ?? 4));
        const bpm = Math.round(Number(row.bpm ?? 0));
        const lengthSec = Math.round(Number(row.length ?? row.totalLength ?? 0));
        const modLabel = formatModLabel(row.mod ?? row.mods);

        const expectedPpGain = Number(
          Number(row.ppIncrementExpect ?? row.ppIncrement ?? row.expectedPpGain ?? 0).toFixed(2)
        );
        const ppIncrement = Number(Number(row.ppIncrement ?? expectedPpGain).toFixed(2));
        const predictPP = row.predictPP ?? row.predictPp;
        const predictAcc = row.predictAccuracy !== undefined && row.predictAccuracy !== null
          ? normalizePercent(row.predictAccuracy)
          : undefined;

        const alphaMeta: AlphaOsuRecItem = {
          bid,
          sid,
          title: parsedName.title,
          artist: row.artist ? String(row.artist) : undefined,
          version: parsedName.version,
          mod: modLabel,
          stars,
          keys,
          passPercent: normalizePercent(row.passPercent ?? row.passProbability),
          newRecordPercent: normalizePercent(row.newRecordPercent ?? row.recordProbability),
          expectedPpGain,
          ppIncrement,
          estimatedPp: predictPP !== undefined && predictPP !== null ? Number(Number(predictPP).toFixed(1)) : undefined,
          predictAccuracy: predictAcc,
          currentPp: row.currentPP !== undefined && row.currentPP !== null ? Number(Number(row.currentPP).toFixed(1)) : null,
          lengthSec,
          bpm,
        };

        const pattern = buildPatternFromSliderRatio(Number(row.sliderRatio ?? 0), lengthSec, bpm);

        items.push({
          sid,
          title: alphaMeta.title,
          artist: alphaMeta.artist ?? '',
          creator: String(row.creator ?? 'AlphaOsu'),
          status: 'ranked',
          bpm,
          playCount: 0,
          favouriteCount: 0,
          coverUrl:
            typeof row.mapCoverUrl === 'string' && row.mapCoverUrl
              ? row.mapCoverUrl
              : `https://assets.ppy.sh/beatmaps/${sid}/covers/card.jpg`,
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
              od: null,
              hp: null,
              circles: 0,
              sliders: 0,
              nps: 0,
              playcount: 0,
              passcount: 0,
              passRate: alphaMeta.passPercent / 100,
              ...pattern,
              lnRatio: row.sliderRatio == null ? null : pattern.lnRatio,
            },
          ],
          alphaMeta,
        });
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
