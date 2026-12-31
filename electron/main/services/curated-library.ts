import fs from 'node:fs';
import path from 'node:path';
import type { BeatmapSetItem, CuratedEntry, PatternCategory } from '../../../shared/types';
import type { LocalOsuService } from './local-osu';
import type { OsuSearchService } from './osu-search';

function mapCuratedPattern(pt: CuratedEntry['patternType']): PatternCategory {
  if (pt === 'LN') return 'ln';
  if (pt === 'HB') return 'hb';
  return 'rice';
}

export class CuratedLibraryService {
  private entries: CuratedEntry[] = [];

  constructor(
    dataFilePath: string,
    private readonly localOsu: LocalOsuService,
    private readonly searchService?: OsuSearchService
  ) {
    this.loadFromFile(dataFilePath);
  }

  private loadFromFile(dataFilePath: string): void {
    try {
      if (fs.existsSync(dataFilePath)) {
        const raw = fs.readFileSync(dataFilePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.entries = parsed as CuratedEntry[];
        }
      }
    } catch {
      this.entries = [];
    }
  }

  listAll(): BeatmapSetItem[] {
    return this.entries.map((entry) => {
      const patternCategory = mapCuratedPattern(entry.patternType);
      return {
        sid: entry.sid,
        title: entry.title,
        artist: entry.artist,
        creator: entry.creator,
        status: 'ranked',
        bpm: entry.bpm,
        playCount: 0,
        favouriteCount: 0,
        coverUrl: `https://assets.ppy.sh/beatmaps/${entry.sid}/covers/card.jpg`,
        previewUrl: `https://b.ppy.sh/preview/${entry.sid}.mp3`,
        sourceTags: entry.tags,
        owned: this.localOsu.hasSid(entry.sid),
        curatedMeta: entry,
        diffs: [
          {
            bid: entry.bid,
            sid: entry.sid,
            version: entry.version,
            mode: 'mania',
            keys: entry.keys,
            stars: entry.stars,
            bpm: entry.bpm,
            lengthSec: entry.lengthSec,
            od: null,
            hp: null,
            circles: 0,
            sliders: 0,
            lnRatio: null,
            nps: 0,
            playcount: 0,
            passcount: 0,
            passRate: 0,
            patternCategory,
            autoTags: [
              patternCategory === 'ln'
                ? 'LN(面)'
                : patternCategory === 'hb'
                  ? 'HB(混合)'
                  : '常规(米)',
              ...entry.tags,
            ],
          },
        ],
      };
    });
  }

  async hydrateSids(sids: number[]): Promise<BeatmapSetItem[]> {
    const base = this.listAll();
    if (!this.searchService || sids.length === 0) return base;
    const setFilter = new Set(sids);
    const hydratedMap = new Map<number, BeatmapSetItem>();
    const pending = [...new Set(base.map(item => item.sid).filter(sid => setFilter.has(sid)))];
    // One request per set, even when several difficulties or mods are visible.
    for (let offset = 0; offset < pending.length; offset += 4) {
      await Promise.all(pending.slice(offset, offset + 4).map(async (sid) => {
        const fetched = await this.searchService!.fetchSetBySid(sid).catch(() => null);
        if (fetched) hydratedMap.set(sid, fetched);
      }));
    }

    return base.map((item) => {
      const full = hydratedMap.get(item.sid);
      const target = full?.diffs.find(diff => diff.bid === item.curatedMeta?.bid);
      if (!target) return item;
      return {
        ...item,
        // Leave mod-adjusted stars, duration, and curated notes intact.
        diffs: [{ ...item.diffs[0], od: target.od, hp: target.hp, lnRatio: target.lnRatio,
          circles: target.circles, sliders: target.sliders }],
      };
    });
  }
}

export function resolveCuratedDataPath(): string {
  const candidates = [
    path.resolve(__dirname, '../../../../data/curated-mania-4k.json'),
    path.resolve(__dirname, '../../../data/curated-mania-4k.json'),
    path.resolve(process.cwd(), 'data/curated-mania-4k.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}
