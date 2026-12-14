import { describe, expect, it } from 'vitest';
import { getOsuDifficultyStyle } from '../shared/star-color';

describe('getOsuDifficultyStyle', () => {
  it('returns distinct official-spectrum colors from Easy through Expert+', () => {
    const easy = getOsuDifficultyStyle(1.4);
    const normal = getOsuDifficultyStyle(2.3);
    const hard = getOsuDifficultyStyle(3.4);
    const insane = getOsuDifficultyStyle(4.8);
    const expert = getOsuDifficultyStyle(6.0);
    const extreme = getOsuDifficultyStyle(8.5);

    const backgrounds = new Set([
      easy.bg,
      normal.bg,
      hard.bg,
      insane.bg,
      expert.bg,
      extreme.bg,
    ]);
    expect(backgrounds.size).toBe(6);

    // 8★+ should use obsidian dark background with gold text (classic osu! 8*+ badge)
    expect(extreme.bg.toLowerCase()).toBe('#111111');
    expect(extreme.text.toLowerCase()).toBe('#ffd966');
  });

  it('handles zero, negative, and NaN star ratings safely', () => {
    const zero = getOsuDifficultyStyle(0);
    const neg = getOsuDifficultyStyle(-2);
    const nan = getOsuDifficultyStyle(Number.NaN);

    expect(zero.bg).toMatch(/^#[0-9a-f]{6}$/i);
    expect(neg.bg).toMatch(/^#[0-9a-f]{6}$/i);
    expect(nan.bg).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
