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
      const lnRatio = patternCategory === 'ln' ? 0.72 : patternCategory === 'hb' ? 0.28 : 0.05;
      return {
        sid: entry.sid,
        title: entry.title,
        artist: entry.artist,
        creator: entry.creator,
        status: 'ranked',
        bpm: entry.bpm,
        playCount: entry.bpCount ? entry.bpCount * 80 : 0,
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
            od: 8,
            hp: 8,
            circles: 0,
            sliders: 0,
            lnRatio,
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

    await Promise.all(
      [...setFilter].slice(0, 12).map(async (sid) => {
        const fetched = await this.searchService!.fetchSetBySid(sid);
        if (fetched) hydratedMap.set(sid, fetched);
      })
    );

    return base.map((item) => {
      const full = hydratedMap.get(item.sid);
      if (!full) return item;
      return {
        ...full,
        owned: this.localOsu.hasSid(item.sid),
        curatedMeta: item.curatedMeta,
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
