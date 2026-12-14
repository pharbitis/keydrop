import { describe, expect, it } from 'vitest';
import { analyzeManiaDiff, summarizeSetTags } from '../shared/pattern-analyzer';

describe('analyzeManiaDiff', () => {
  it('classifies low LN ratio maps as rice (常规(米))', () => {
    const res = analyzeManiaDiff({
      circles: 3818,
      sliders: 35,
      lengthSec: 319,
      playcount: 2407883,
      passcount: 647033,
      bpm: 175,
      stars: 5.48,
    });

    expect(res.patternCategory).toBe('rice');
    expect(res.lnRatio).toBeCloseTo(35 / (3818 + 35), 4);
    expect(res.autoTags).toContain('常规(米)');
    expect(res.autoTags).toContain('耐力长图');
  });

  it('classifies medium LN ratio maps as hb (HB(混合))', () => {
    const res = analyzeManiaDiff({
      circles: 2061,
      sliders: 1069,
      lengthSec: 150,
      playcount: 50000,
      passcount: 22000,
      bpm: 195,
      stars: 5.43,
    });

    expect(res.patternCategory).toBe('hb');
    expect(res.lnRatio).toBeCloseTo(1069 / 3130, 4);
    expect(res.autoTags).toContain('HB(混合)');
    expect(res.autoTags).toContain('高密爆发');
    expect(res.autoTags).toContain('高通过率');
  });

  it('classifies high LN ratio maps as ln (LN(面))', () => {
    const res = analyzeManiaDiff({
      circles: 500,
      sliders: 1500,
      lengthSec: 95,
      playcount: 10000,
      passcount: 2000,
      bpm: 150,
      stars: 4.8,
    });

    expect(res.patternCategory).toBe('ln');
    expect(res.lnRatio).toBeCloseTo(0.75, 4);
    expect(res.autoTags).toContain('LN(面)');
    expect(res.autoTags).toContain('短小水图');
  });

  it('handles zero length and zero playcount safely without NaN', () => {
    const res = analyzeManiaDiff({
      circles: 0,
      sliders: 0,
      lengthSec: 0,
      playcount: 0,
      passcount: 0,
      bpm: 0,
      stars: 0,
    });

    expect(Number.isFinite(res.lnRatio)).toBe(true);
    expect(Number.isFinite(res.nps)).toBe(true);
    expect(Number.isFinite(res.passRate)).toBe(true);
    expect(res.patternCategory).toBe('rice');
  });

  it('summarizes unique tags across multiple diffs', () => {
    const tags = summarizeSetTags([
      { autoTags: ['常规(米)', '耐力长图'] },
      { autoTags: ['HB(混合)', '耐力长图', '高密爆发'] },
    ]);
    expect(tags).toEqual(['常规(米)', '耐力长图', 'HB(混合)', '高密爆发']);
  });
});
