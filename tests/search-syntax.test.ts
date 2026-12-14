import { describe, expect, it } from 'vitest';
import { parseSearchSyntax } from '../shared/search-syntax';

describe('parseSearchSyntax', () => {
  it('parses key, star, bpm, length and status operators while preserving free text', () => {
    const parsed = parseSearchSyntax(
      'Triumph key=4 star>5.2 star<=6.8 bpm>=170 bpm<220 length<200 status=r Regret'
    );

    expect(parsed.textQuery).toBe('Triumph Regret');
    expect(parsed.keys).toBe(4);
    expect(parsed.minStars).toBeCloseTo(5.2);
    expect(parsed.maxStars).toBeCloseTo(6.8);
    expect(parsed.minBpm).toBe(170);
    expect(parsed.maxBpm).toBe(220);
    expect(parsed.maxLength).toBe(200);
    expect(parsed.status).toBe('ranked');
  });

  it('supports keys alias, exact star/bpm equality, and loved/graveyard shorthand', () => {
    const parsed = parseSearchSyntax('keys=7 star=4.5 status=l');
    expect(parsed.textQuery).toBe('');
    expect(parsed.keys).toBe(7);
    expect(parsed.minStars).toBe(4.5);
    expect(parsed.maxStars).toBe(4.5);
    expect(parsed.status).toBe('loved');

    expect(parseSearchSyntax('status=g').status).toBe('graveyard');
    expect(parseSearchSyntax('status=q').status).toBe('qualified');
  });

  it('returns plain keywords unchanged when no syntax tokens exist', () => {
    const parsed = parseSearchSyntax('Galaxy Collapse Camellia');
    expect(parsed).toEqual({ textQuery: 'Galaxy Collapse Camellia' });
  });
});
