import type { ParsedImportItem, ParsedImportResult } from './types';

const BEATMAPSET_WITH_DIFF_RE = /osu\.ppy\.sh\/beatmapsets\/(\d+)#(?:mania|osu|taiko|fruits)\/(\d+)/i;
const BEATMAPSET_URL_RE = /osu\.ppy\.sh\/(?:beatmapsets|s)\/(\d+)/i;
const BEATMAP_URL_RE = /osu\.ppy\.sh\/(?:beatmaps|b)\/(\d+)/i;
const LABELED_SID_RE = /\bsid\s*[:=#]?\s*(\d{3,8})\b/i;
const LABELED_BID_RE = /\bbid\s*[:=#]?\s*(\d{4,8})\b/i;
const PURE_ID_RE = /^(\d{4,8})$/;

function extractFromLine(line: string): ParsedImportItem | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const setWithDiff = trimmed.match(BEATMAPSET_WITH_DIFF_RE);
  if (setWithDiff) {
    return { kind: 'bid', id: Number(setWithDiff[2]), rawLine: trimmed };
  }

  const bmUrl = trimmed.match(BEATMAP_URL_RE);
  if (bmUrl) {
    return { kind: 'bid', id: Number(bmUrl[1]), rawLine: trimmed };
  }

  const setUrl = trimmed.match(BEATMAPSET_URL_RE);
  if (setUrl) {
    return { kind: 'sid', id: Number(setUrl[1]), rawLine: trimmed };
  }

  const labeledSid = trimmed.match(LABELED_SID_RE);
  if (labeledSid) {
    return { kind: 'sid', id: Number(labeledSid[1]), rawLine: trimmed };
  }

  const labeledBid = trimmed.match(LABELED_BID_RE);
  if (labeledBid) {
    return { kind: 'bid', id: Number(labeledBid[1]), rawLine: trimmed };
  }

  const pureId = trimmed.match(PURE_ID_RE);
  if (pureId) {
    return { kind: 'bid', id: Number(pureId[1]), rawLine: trimmed };
  }

  // Tab- or comma-separated spreadsheet row (e.g. "Title\t767046\t[4K] Regret\t5.48")
  const cols = trimmed.split(/\t|,/).map((c) => c.trim());
  if (cols.length >= 2) {
    for (const col of cols) {
      if (/^\d{5,8}$/.test(col)) {
        return {
          kind: 'bid',
          id: Number(col),
          rawLine: trimmed,
          note: cols[0] && cols[0] !== col ? cols[0] : undefined,
        };
      }
    }
  }

  return null;
}

export function parseImportText(rawText: string): ParsedImportResult {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set<string>();
  const items: ParsedImportItem[] = [];
  let duplicatesRemoved = 0;
  let ignoredLines = 0;

  for (const line of lines) {
    const parsed = extractFromLine(line);
    if (!parsed || !Number.isFinite(parsed.id) || parsed.id <= 0) {
      ignoredLines++;
      continue;
    }
    const key = `${parsed.kind}:${parsed.id}`;
    if (seen.has(key)) {
      duplicatesRemoved++;
      continue;
    }
    seen.add(key);
    items.push(parsed);
  }

  return {
    items,
    totalLines: lines.length,
    duplicatesRemoved,
    ignoredLines,
  };
}
