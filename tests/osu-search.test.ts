import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppStore } from '../electron/main/services/store';
import { OsuSearchService } from '../electron/main/services/osu-search';

describe('OsuSearchService', () => {
  let tmpDir: string;
  let store: AppStore;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keydrop-search-'));
    store = new AppStore(tmpDir, path.join(tmpDir, 'dl'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('filters out converts and non-matching keys/stars from osu.direct results', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify([
          {
            id: 347650,
            title: 'Triumph & Regret',
            artist: 'typeMARS',
            creator: '[ A v a l o n ]',
            status: 'ranked',
            bpm: 175,
            play_count: 2400000,
            favourite_count: 5000,
            tags: '4k pp farm',
            beatmaps: [
              {
                id: 767046,
                beatmapset_id: 347650,
                version: '[4K] Regret',
                mode: 'mania',
                convert: false,
                cs: 4,
                difficulty_rating: 5.48,
                bpm: 175,
                total_length: 319,
                accuracy: 8.5,
                drain: 8.5,
                count_circles: 3818,
                count_sliders: 35,
                playcount: 2400000,
                passcount: 647000,
              },
              {
                id: 999001,
                beatmapset_id: 347650,
                version: 'Standard Convert',
                mode: 'osu',
                convert: true,
                cs: 4,
                difficulty_rating: 5.0,
                bpm: 175,
                total_length: 319,
                accuracy: 8,
                drain: 8,
                count_circles: 500,
                count_sliders: 100,
                playcount: 100,
                passcount: 50,
              },
            ],
          },
          {
            id: 241526,
            title: '7K Only Map',
            artist: 'Artist',
            creator: 'Mapper',
            status: 'ranked',
            bpm: 180,
            play_count: 100000,
            favourite_count: 1000,
            tags: '7k',
            beatmaps: [
              {
                id: 557821,
                beatmapset_id: 241526,
                version: '7K Hard',
                mode: 'mania',
                convert: false,
                cs: 7,
                difficulty_rating: 5.2,
                bpm: 180,
                total_length: 120,
                accuracy: 8,
                drain: 8,
                count_circles: 1000,
                count_sliders: 50,
                playcount: 1000,
                passcount: 500,
              },
            ],
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const svc = new OsuSearchService(store, fakeFetch);
    const res = await svc.search({
      query: 'key=4 star>5',
      keys: 4,
      status: 'ranked',
    });

    expect(res.source).toBe('osudirect');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].sid).toBe(347650);
    expect(res.items[0].diffs).toHaveLength(1);
    expect(res.items[0].diffs[0].patternCategory).toBe('rice');
    expect(store.getCachedSid(767046)).toBe(347650);
  });

  it('falls back to Sayobot when osu.direct fails', async () => {
    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('osu.direct')) {
        return new Response('Service Unavailable', { status: 503 });
      }
      if (url.includes('api.sayobot.cn/?post')) {
        return new Response(
          JSON.stringify({
            data: [{ sid: 347650, title: 'Triumph & Regret', artist: 'typeMARS' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.sayobot.cn/v2/beatmapinfo')) {
        return new Response(
          JSON.stringify({
            data: {
              sid: 347650,
              approved: 1,
              title: 'Triumph & Regret',
              artist: 'typeMARS',
              creator: '[ A v a l o n ]',
              bpm: 175,
              play_count: 2400000,
              favourite_count: 5000,
              tags: '4k',
              bid_data: [
                {
                  bid: 767046,
                  version: 'Regret',
                  mode: 3,
                  CS: 4,
                  star: 5.48,
                  length: 319,
                  OD: 8.5,
                  HP: 8.5,
                  circles: 3818,
                  sliders: 35,
                  playcount: 2400000,
                  passcount: 647000,
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not found', { status: 404 });
    };

    const svc = new OsuSearchService(store, fakeFetch);
    const res = await svc.search({ query: '', keys: 4, status: 'ranked' });

    expect(res.source).toBe('sayobot');
    expect(res.items).toHaveLength(1);
    expect(res.items[0].sid).toBe(347650);
  });

  it('resolves bid and sid lists via Sayobot and caches them', async () => {
    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('K=767046&T=1')) {
        return new Response(
          JSON.stringify({
            data: {
              sid: 347650,
              approved: 1,
              title: 'Triumph & Regret',
              artist: 'typeMARS',
              creator: '[ A v a l o n ]',
              bpm: 175,
              play_count: 1000,
              favourite_count: 100,
              tags: '',
              bid_data: [
                {
                  bid: 767046,
                  version: 'Regret',
                  mode: 3,
                  CS: 4,
                  star: 5.48,
                  length: 319,
                  OD: 8.5,
                  HP: 8.5,
                  circles: 3818,
                  sliders: 35,
                  playcount: 1000,
                  passcount: 500,
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      return new Response('Not found', { status: 404 });
    };

    const svc = new OsuSearchService(store, fakeFetch);
    const resolved = await svc.resolveByIds([{ kind: 'bid', id: 767046, rawLine: '767046' }]);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].item?.sid).toBe(347650);
    expect(store.getCachedBeatmapSet(347650)?.title).toBe('Triumph & Regret');
  });
});
