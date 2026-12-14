import type { MapStatus, ParsedSearchSyntax } from './types';

const STATUS_MAP: Record<string, MapStatus> = {
  r: 'ranked',
  ranked: 'ranked',
  q: 'qualified',
  qualified: 'qualified',
  l: 'loved',
  loved: 'loved',
  a: 'approved',
  approved: 'approved',
  p: 'pending',
  pending: 'pending',
  w: 'wip',
  wip: 'wip',
  g: 'graveyard',
  graveyard: 'graveyard',
};

const TOKEN_RE = /^(keys?|cs|stars?|sr|bpm|length|len|status)(=|>=|<=|>|<)([a-z0-9.]+)$/i;

function applyNumericRange(
  currentMin: number | undefined,
  currentMax: number | undefined,
  op: string,
  val: number
): [number | undefined, number | undefined] {
  if (op === '=') return [val, val];
  if (op === '>' || op === '>=') {
    return [currentMin === undefined ? val : Math.max(currentMin, val), currentMax];
  }
  if (op === '<' || op === '<=') {
    return [currentMin, currentMax === undefined ? val : Math.min(currentMax, val)];
  }
  return [currentMin, currentMax];
}

export function parseSearchSyntax(raw: string): ParsedSearchSyntax {
  const result: ParsedSearchSyntax = { textQuery: '' };
  const leftover: string[] = [];

  for (const token of raw.trim().split(/\s+/).filter(Boolean)) {
    const match = token.match(TOKEN_RE);
    if (!match) {
      leftover.push(token);
      continue;
    }

    const field = match[1].toLowerCase();
    const op = match[2];
    const valueRaw = match[3].toLowerCase();

    if (field === 'status' && op === '=') {
      const mapped = STATUS_MAP[valueRaw];
      if (mapped) {
        result.status = mapped;
        continue;
      }
      leftover.push(token);
      continue;
    }

    const num = Number(valueRaw);
    if (!Number.isFinite(num)) {
      leftover.push(token);
      continue;
    }

    if (field === 'key' || field === 'keys' || field === 'cs') {
      if (op === '=') {
        result.keys = Math.round(num);
      } else {
        leftover.push(token);
      }
    } else if (field === 'star' || field === 'stars' || field === 'sr') {
      [result.minStars, result.maxStars] = applyNumericRange(
        result.minStars,
        result.maxStars,
        op,
        num
      );
    } else if (field === 'bpm') {
      [result.minBpm, result.maxBpm] = applyNumericRange(
        result.minBpm,
        result.maxBpm,
        op,
        num
      );
    } else if (field === 'length' || field === 'len') {
      [result.minLength, result.maxLength] = applyNumericRange(
        result.minLength,
        result.maxLength,
        op,
        num
      );
    }
  }

  result.textQuery = leftover.join(' ').trim();
  return result;
}
