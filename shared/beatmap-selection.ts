import type { BeatmapSetItem, BeatmapTagSnapshot, PracticeTarget } from './types';

export function practiceTarget(item: BeatmapSetItem): PracticeTarget | undefined {
  const target = item.practice ?? item.curatedMeta ?? item.alphaMeta;
  if (!target || !Number.isSafeInteger(target.bid) || target.bid < 1) return;
  const mod = target.mod.trim().toUpperCase();
  return { bid: target.bid, mod: !mod || mod === '-' ? 'NM' : mod, version: target.version };
}

// Keep legacy SID annotations for whole sets. Practice entries are per difficulty and mod.
export function beatmapSelectionId(item: BeatmapSetItem | BeatmapTagSnapshot): string {
  const target = 'diffs' in item ? practiceTarget(item) : item.practice;
  return target ? `bid:${target.bid}:${target.mod}` : String(item.sid);
}

export function selectBeatmaps(
  current: ReadonlyMap<string, BeatmapSetItem>,
  items: BeatmapSetItem[],
  toggle = false
): Map<string, BeatmapSetItem> {
  const next = new Map(current);
  for (const item of items) {
    const key = beatmapSelectionId(item);
    if (toggle && next.has(key)) next.delete(key);
    else next.set(key, item);
  }
  return next;
}

export function downloadSets(items: BeatmapSetItem[]): BeatmapSetItem[] {
  return [...new Map(items.map((item) => [item.sid, item])).values()];
}
