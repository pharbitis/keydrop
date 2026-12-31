import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { CuratedLibraryService } from '../electron/main/services/curated-library';
import { LocalOsuService } from '../electron/main/services/local-osu';
import { AppStore } from '../electron/main/services/store';
import { OsuSearchService } from '../electron/main/services/osu-search';

describe('curated difficulty metadata', () => {
  it('keeps unknowns empty and only fills numbers from the matching BID', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keydrop-diffs-'));
    try {
      const store = new AppStore(dir, dir);
      const search = new OsuSearchService(store);
      const library = new CuratedLibraryService('data/curated-mania-4k.json', new LocalOsuService(), search);
      const entries = library.listAll();
      expect(entries.every(item => item.diffs[0].lnRatio === null && item.diffs[0].od === null && item.diffs[0].hp === null)).toBe(true);
      const first = entries.find(a => entries.some(b => a.sid === b.sid && a.diffs[0].bid !== b.diffs[0].bid))!;
      const target = entries.find(b => first.sid === b.sid && first.diffs[0].bid !== b.diffs[0].bid)!;
      const metrics = { ...target.diffs[0], lnRatio: 0.325, hp: 6, od: 7, stars: 11 };
      const query = vi.spyOn(search, 'fetchSetBySid').mockResolvedValue({ ...first, diffs: [metrics] });
      const hydrated = await library.hydrateSids([first.sid, target.sid]);
      expect(query).toHaveBeenCalledTimes(1);
      expect(hydrated[entries.indexOf(first)].diffs[0].lnRatio).toBeNull();
      expect(hydrated[entries.indexOf(target)].diffs[0]).toMatchObject({
        bid: target.diffs[0].bid, stars: target.diffs[0].stars, lnRatio: 0.325, hp: 6, od: 7,
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('persists whole pages without an older write overwriting a newer page', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keydrop-pages-'));
    try {
      const store = new AppStore(dir, dir);
      const items = new CuratedLibraryService('data/curated-mania-4k.json', new LocalOsuService()).listAll();
      await Promise.all([store.cacheBeatmapPage(items), store.cacheBeatmapPage([{ ...items[0], title: 'Updated' }])]);
      const restored = new AppStore(dir, dir);
      expect(restored.getCachedBeatmapSet(items[0].sid)?.title).toBe('Updated');
      for (const item of items) expect(restored.getCachedSid(item.diffs[0].bid)).toBe(item.sid);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
