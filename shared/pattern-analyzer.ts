import type { PatternCategory } from './types';

export interface ManiaDiffMetricsInput {
  circles: number;
  sliders: number;
  lengthSec: number;
  playcount: number;
  passcount: number;
  bpm: number;
  stars: number;
}

export interface ManiaDiffAnalysis {
  lnRatio: number;
  nps: number;
  passRate: number;
  patternCategory: PatternCategory;
  autoTags: string[];
}

export function analyzeManiaDiff(input: ManiaDiffMetricsInput): ManiaDiffAnalysis {
  const circles = Math.max(0, Number(input.circles) || 0);
  const sliders = Math.max(0, Number(input.sliders) || 0);
  const totalNotes = circles + sliders;
  const lengthSec = Math.max(0, Number(input.lengthSec) || 0);
  const playcount = Math.max(0, Number(input.playcount) || 0);
  const passcount = Math.max(0, Number(input.passcount) || 0);
  const bpm = Math.max(0, Number(input.bpm) || 0);

  const lnRatio = totalNotes > 0 ? sliders / totalNotes : 0;
  const nps = lengthSec > 0 ? totalNotes / lengthSec : 0;
  const passRate = playcount > 0 ? Math.min(1, passcount / playcount) : 0;

  let patternCategory: PatternCategory = 'rice';
  if (lnRatio >= 0.4) {
    patternCategory = 'ln';
  } else if (lnRatio >= 0.15) {
    patternCategory = 'hb';
  }

  const autoTags: string[] = [];
  if (patternCategory === 'rice') {
    autoTags.push('常规(米)');
  } else if (patternCategory === 'hb') {
    autoTags.push('HB(混合)');
  } else {
    autoTags.push('LN(面)');
  }

  if (nps >= 18) {
    autoTags.push('高密爆发');
  }
  if (bpm >= 210) {
    autoTags.push('高速BPM');
  }
  if (lengthSec >= 240) {
    autoTags.push('耐力长图');
  } else if (lengthSec > 0 && lengthSec <= 105) {
    autoTags.push('短小水图');
  }
  if (playcount >= 500 && passRate >= 0.35) {
    autoTags.push('高通过率');
  }

  return {
    lnRatio,
    nps,
    passRate,
    patternCategory,
    autoTags,
  };
}

export function summarizeSetTags(diffs: Array<{ autoTags: string[] }>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const diff of diffs) {
    for (const tag of diff.autoTags) {
      if (!seen.has(tag)) {
        seen.add(tag);
        out.push(tag);
      }
    }
  }
  return out;
}
