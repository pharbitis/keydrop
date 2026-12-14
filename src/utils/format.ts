import type { BeatmapSetItem, BeatmapTagSnapshot, CuratedTier } from '@shared/types';

export const TIER_META: Array<{ id: CuratedTier; label: string; sub: string }> = [
  { id: 'beginner_0_1k', label: '萌新 0–1k', sub: '1.4★–2.5★' },
  { id: 'advance_1k_4k', label: '进阶 1k–4k', sub: '2.8★–4.5★' },
  { id: 'dan_6_8', label: '6~8 段', sub: '4.6★–5.8★' },
  { id: 'dan_9_10', label: '9~10 段', sub: '5.8★–6.8★' },
  { id: 'dan_alpha_beta', label: 'α~β 段', sub: '6.2★–7.4★' },
  { id: 'dan_gamma_delta', label: 'γ~δ 段', sub: '8.5★+' },
];

export const PRESET_TAG_COLORS = [
  '#e84478',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#64748b',
];

export const COMMUNITY_PATTERN_TAGS = [
  '水图',
  '对拍',
  '切',
  '叠',
  'LN',
  'HB',
  '楼梯',
  '耐力长图',
  '短小水图',
  '爆发',
  'DT',
  '反键',
];

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return '';
  if (bytesPerSec < 1024 * 1024) return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
}

export function getStarBadgeStyle(stars: number): { background: string; color: string } {
  if (stars < 2.5) return { background: 'rgba(16, 185, 129, 0.14)', color: '#059669' };
  if (stars < 4.0) return { background: 'rgba(14, 165, 233, 0.14)', color: '#0284c7' };
  if (stars < 5.3) return { background: 'rgba(245, 158, 11, 0.16)', color: '#d97706' };
  if (stars < 6.5) return { background: 'rgba(232, 68, 120, 0.15)', color: '#e84478' };
  return { background: 'rgba(139, 92, 246, 0.18)', color: '#8b5cf6' };
}

export function buildTagSnapshot(item: BeatmapSetItem): BeatmapTagSnapshot {
  const keys = [...new Set(item.diffs.map((d) => d.keys))].sort((a, b) => a - b);
  const stars = item.diffs.map((d) => d.stars);
  const patternCategories = [...new Set(item.diffs.map((d) => d.patternCategory))];
  const autoTags = [...new Set(item.diffs.flatMap((d) => d.autoTags))].slice(0, 6);
  return {
    sid: item.sid,
    title: item.title,
    artist: item.artist,
    creator: item.creator,
    status: item.status,
    bpm: item.bpm,
    coverUrl: item.coverUrl,
    previewUrl: item.previewUrl,
    keys: keys.length > 0 ? keys : [4],
    minStars: stars.length > 0 ? Math.min(...stars) : 0,
    maxStars: stars.length > 0 ? Math.max(...stars) : 0,
    patternCategories: patternCategories.length > 0 ? patternCategories : ['rice'],
    autoTags,
  };
}
