import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import maps from '../data/curated-mania-4k.json';
import { Sidebar } from '../src/components/Sidebar';
import { LocaleContext, localeFor } from '../src/i18n';
import { COMMUNITY_PATTERN_TAGS, TIER_META } from '../src/utils/format';

describe('KEYDROP languages', () => {
  const en = localeFor('en');
  const zh = localeFor();

  it('renders Chinese by default and provides a visible language switch in both directions', () => {
    const sidebar = <Sidebar activeTab="recommend" onSelectTab={vi.fn()} localStatus={null}
      taggedCount={0} theme="light" onToggleTheme={vi.fn()} onToggleLanguage={vi.fn()}
      onRescanSongs={vi.fn()} scanning={false} />;
    const chinese = renderToStaticMarkup(sidebar);
    const english = renderToStaticMarkup(<LocaleContext.Provider value={en}>{sidebar}</LocaleContext.Provider>);
    expect(chinese).toContain('吃分推荐');
    expect(chinese).toContain('English');
    for (const label of ['PP Farm', 'Explore', 'My Tags', 'Quick Import', 'Settings', '中文']) {
      expect(english).toContain(label);
    }
  });

  it('covers all built-in tiers, tags, patterns and practice notes', () => {
    const keys = [
      ...TIER_META.map(tier => tier.label), ...COMMUNITY_PATTERN_TAGS,
      ...maps.flatMap(row => [row.note, row.patternType, ...row.tags]),
    ];
    for (const key of new Set(keys)) {
      expect(zh.label(key)).toBe(key);
      expect(en.label(key)).not.toMatch(/\p{Script=Han}/u);
    }
  });

  it('only translates unchanged starter tags, preserving player-created names', () => {
    const tag = { id: 'tag_pp', name: '待刷PP', color: '#fff', createdAt: 0 };
    expect(zh.tagName(tag)).toBe(tag.name);
    expect(en.tagName(tag)).toBe('PP goals');
    expect(en.tagName({ ...tag, id: 'custom' })).toBe(tag.name);
    expect(en.tagName({ ...tag, name: '自定义' })).toBe('自定义');
  });

  it('localizes nested import errors and keeps third-party diagnostics', () => {
    const error = '导入失败：文件已移动或删除，请重新下载';
    expect(zh.message(error)).toBe(error);
    expect(en.message(error)).toBe('Import failed: The file was moved or deleted. Download it again.');
    expect(en.message('HTTP 503: maintenance')).toBe('HTTP 503: maintenance');
  });
});
