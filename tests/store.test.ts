import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppStore } from '../electron/main/services/store';
import type { BeatmapTagSnapshot } from '../shared/types';
import { CuratedLibraryService } from '../electron/main/services/curated-library';
import { LocalOsuService } from '../electron/main/services/local-osu';
import { beatmapSelectionId, downloadSets, selectBeatmaps } from '../shared/beatmap-selection';
import { buildTagSnapshot } from '../src/utils/format';

function makeSnapshot(sid: number, title = 'Test Map'): BeatmapTagSnapshot {
  return {
    sid,
    title,
    artist: 'Artist',
    creator: 'Mapper',
    status: 'ranked',
    bpm: 180,
    coverUrl: `https://assets.ppy.sh/beatmaps/${sid}/covers/card.jpg`,
    previewUrl: `https://b.ppy.sh/preview/${sid}.mp3`,
    keys: [4],
    minStars: 4.5,
    maxStars: 5.5,
    patternCategories: ['rice'],
    autoTags: ['常规(米)'],
  };
}

describe('AppStore', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keydrop-store-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('initializes default settings and starter custom tags', () => {
    const store = new AppStore(tmpDir, path.join(tmpDir, 'downloads'));
    const settings = store.getSettings();
    expect(settings.clientType).toBe('stable');
    expect(settings.language).toBe('zh-CN');
    expect(settings.concurrency).toBe(3);
    expect(settings.preferredMirror).toBe('sayobot');
    expect(settings.packageVariant).toBe('novideo');
    expect(settings.importMode).toBe('save_osz_to_songs');
    expect(settings.alphaSession).toBeNull();
    expect(settings.lazerImportedSids).toEqual([]);
    expect(settings.defaultKeyCount).toBe(4);

    const tagStore = store.getTagStore();
    expect(tagStore.tags.length).toBeGreaterThanOrEqual(4);
    expect(tagStore.tags.map((t) => t.name)).toContain('待刷PP');
  });

  it('persists settings updates including alphaSession and lazerImportedSids across instances', () => {
    const store1 = new AppStore(tmpDir, path.join(tmpDir, 'downloads'));
    store1.updateSettings({
      theme: 'dark',
      language: 'en',
      concurrency: 4,
      alphaUsername: 'TestPlayer',
      alphaSession: { username: 'TestPlayer', uid: '758406', keyCount: 4, gameMode: 3, defaultMods: ['NM'] },
      clientType: 'lazer',
      lazerExePath: 'C:\\Users\\Demo\\AppData\\Local\\osulazer\\current\\osu!.exe',
    });
    store1.recordLazerImportedSid(347650);
    store1.recordLazerImportedSid(347650);

    const store2 = new AppStore(tmpDir, path.join(tmpDir, 'downloads'));
    const loaded = store2.getSettings();
    expect(loaded.theme).toBe('dark');
    expect(loaded.language).toBe('en');
    expect(loaded.concurrency).toBe(4);
    expect(loaded.alphaUsername).toBe('TestPlayer');
    expect(loaded.alphaSession?.uid).toBe('758406');
    expect(loaded.clientType).toBe('lazer');
    expect(loaded.lazerImportedSids).toEqual([347650]);
  });

  it('supports tag CRUD, annotations, batch tagging, and cascading tag deletion', () => {
    const store = new AppStore(tmpDir, path.join(tmpDir, 'downloads'));
    const afterCreate = store.createTag('切图专项', '#0ea5e9');
    const created = afterCreate.tags.find((t) => t.name === '切图专项')!;
    expect(created).toBeDefined();

    const ppTag = afterCreate.tags.find((t) => t.name === '待刷PP')!;
    store.setMapAnnotation(347650, [created.id], '好听好刷', makeSnapshot(347650, 'Triumph & Regret'));
    store.batchAddTag(ppTag.id, [
      makeSnapshot(347650, 'Triumph & Regret'),
      makeSnapshot(305279, 'C18H27NO3'),
    ]);

    const current = store.getTagStore();
    expect(current.annotations['347650'].tagIds).toEqual(expect.arrayContaining([created.id, ppTag.id]));
    expect(current.annotations['347650'].note).toBe('好听好刷');
    expect(current.annotations['305279'].tagIds).toEqual([ppTag.id]);

    const afterDelete = store.deleteTag(created.id);
    expect(afterDelete.tags.some((t) => t.id === created.id)).toBe(false);
    expect(afterDelete.annotations['347650'].tagIds).toEqual([ppTag.id]);
  });

  it('keeps difficulty and mod tags independent through backup and retains legacy set annotations', () => {
    const store = new AppStore(tmpDir, tmpDir);
    const items = new CuratedLibraryService(path.resolve('data/curated-mania-4k.json'), new LocalOsuService()).listAll();
    const first = items.find((item) => item.title.startsWith('Pika Girl') && item.diffs[0].stars === 2.24)!;
    const second = items.find((item) => item.sid === first.sid && item.diffs[0].stars === 4.62)!;
    const dt = { ...first, curatedMeta: { ...first.curatedMeta!, mod: 'DT' as const } };
    const selected = selectBeatmaps(new Map(), [first, second, dt]);
    expect(selected.size).toBe(3);
    expect(downloadSets([...selected.values()])).toHaveLength(1);
    store.setMapAnnotation(first.sid, [], 'legacy', makeSnapshot(first.sid));
    store.setMapAnnotation(first.sid, [], 'only this diff', buildTagSnapshot(first));
    store.batchAddTag('tag_pp', [...selected.values()].map(buildTagSnapshot));
    const backup = store.exportTagsJson();
    const copy = new AppStore(path.join(tmpDir, 'copy'), tmpDir);
    const { store: tags, importedCount } = copy.importTagsJson(backup);
    expect(importedCount).toBe(4);
    expect(tags.annotations[String(first.sid)].note).toBe('legacy');
    expect(tags.annotations[beatmapSelectionId(first)].note).toBe('only this diff');
    expect(tags.annotations[beatmapSelectionId(first)].snapshot.maxStars).toBe(2.24);
    expect(tags.annotations[beatmapSelectionId(second)].snapshot.maxStars).toBe(4.62);
    expect(tags.annotations[beatmapSelectionId(dt)].note).toBe('');
    expect(tags.annotations[beatmapSelectionId(dt)].snapshot.practice?.mod).toBe('DT');
  });

  it('merges imported backup JSON cleanly', () => {
    const store1 = new AppStore(tmpDir, path.join(tmpDir, 'downloads'));
    const created = store1.createTag('爆发训练', '#f59e0b').tags.find((t) => t.name === '爆发训练')!;
    store1.setMapAnnotation(999111, [created.id], '冲冲冲', makeSnapshot(999111, 'Speedcore'));
    const exportedJson = store1.exportTagsJson();

    const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'keydrop-store2-'));
    try {
      const store2 = new AppStore(tmpDir2, path.join(tmpDir2, 'downloads'));
      const res = store2.importTagsJson(exportedJson);
      expect(res.importedCount).toBe(1);
      expect(res.store.tags.some((t) => t.name === '爆发训练')).toBe(true);
      expect(res.store.annotations['999111'].note).toBe('冲冲冲');
    } finally {
      fs.rmSync(tmpDir2, { recursive: true, force: true });
    }
  });

  it.each([undefined, 'unknown'])('preserves older settings with language %s', (language) => {
    fs.writeFileSync(path.join(tmpDir, 'settings.json'), JSON.stringify({ theme: 'dark', language }));
    const store = new AppStore(tmpDir, tmpDir);
    expect(store.getSettings()).toMatchObject({ theme: 'dark', language: 'zh-CN' });
  });

  it('recovers gracefully if settings JSON is corrupted', () => {
    fs.writeFileSync(path.join(tmpDir, 'settings.json'), '{broken json!!!', 'utf-8');
    const store = new AppStore(tmpDir, path.join(tmpDir, 'downloads'));
    expect(store.getSettings().preferredMirror).toBe('sayobot');
  });

  it('stores and retrieves bid->sid metadata cache entries', async () => {
    const store = new AppStore(tmpDir, path.join(tmpDir, 'downloads'));
    await store.cacheBidToSid(767046, 347650);
    expect(store.getCachedSid(767046)).toBe(347650);
  });
});
