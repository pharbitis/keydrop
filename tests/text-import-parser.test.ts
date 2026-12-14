import { describe, expect, it } from 'vitest';
import { parseImportText } from '../shared/text-import-parser';

describe('parseImportText', () => {
  it('extracts sid and bid from official osu URLs, short links, and bare spreadsheet rows', () => {
    const input = `
      https://osu.ppy.sh/beatmapsets/347650#mania/767046
      https://osu.ppy.sh/b/992512
      https://osu.ppy.sh/beatmaps/1920615
      https://osu.ppy.sh/s/519080
      Triumph & Regret\t767046\t[4K] Regret\t5.48\t常规
      C18H27N03(extend)\t689769\t4K Capsaicin\t5.15\tHB
      这是一行没有任何数字ID的注释文字
      sid: 1092805
    `;

    const res = parseImportText(input);
    expect(res.items.map((x) => `${x.kind}:${x.id}`)).toEqual([
      'bid:767046',
      'bid:992512',
      'bid:1920615',
      'sid:519080',
      'bid:689769',
      'sid:1092805',
    ]);
    expect(res.duplicatesRemoved).toBe(1); // 767046 appeared twice
    expect(res.ignoredLines).toBe(1);
  });

  it('extracts pure bid/sid numbers copied from a single column', () => {
    const input = `
      767046
      689769
      724149
      767046
    `;
    const res = parseImportText(input);
    expect(res.items.map((x) => x.id)).toEqual([767046, 689769, 724149]);
    expect(res.items.every((x) => x.kind === 'bid')).toBe(true);
    expect(res.duplicatesRemoved).toBe(1);
  });

  it('ignores small numbers like BPM or star ratings when extracting spreadsheet IDs', () => {
    const input = `Speedcore 300\t532796\t[4K] Extra\t-\t5.84\t常规`;
    const res = parseImportText(input);
    expect(res.items).toHaveLength(1);
    expect(res.items[0].kind).toBe('bid');
    expect(res.items[0].id).toBe(532796);
  });
});
