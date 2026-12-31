import { useLocale } from '../../i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  LayoutGrid,
  List,
  Loader2,
  Search,
} from 'lucide-react';
import type {
  BeatmapSetItem,
  BeatmapUserAnnotation,
  CustomTag,
  DownloadTask,
  MapStatus,
  PatternCategory,
  SearchQueryParams,
} from '@shared/types';
import { beatmapSelectionId } from '@shared/beatmap-selection';
import { BeatmapCard, BeatmapTable } from '../BeatmapCard';

interface ExploreViewProps {
  defaultKeyCount: number | null;
  selection: ReadonlyMap<string, BeatmapSetItem>;
  onToggleSelect: (item: BeatmapSetItem) => void;
  onSelectMany: (items: BeatmapSetItem[]) => void;
  onDownloadOne: (item: BeatmapSetItem) => void;
  onDownloadMany: (items: BeatmapSetItem[]) => void;
  onOpenTagModal: (item: BeatmapSetItem) => void;
  onOpenExternal: (url: string) => void;
  playingSid: number | null;
  onTogglePreview: (sid: number, url: string) => void;
  annotations: Record<string, BeatmapUserAnnotation>;
  allCustomTags: CustomTag[];
  taskBySid: Map<number, DownloadTask>;
  ownedSet: Set<number>;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  defaultKeyCount,
  selection,
  onToggleSelect,
  onSelectMany,
  onDownloadOne,
  onDownloadMany,
  onOpenTagModal,
  onOpenExternal,
  playingSid,
  onTogglePreview,
  annotations,
  allCustomTags,
  taskBySid,
  ownedSet,
}) => {
  const { t, message } = useLocale();
  const [query, setQuery] = useState('');
  const [keys, setKeys] = useState<number | null>(defaultKeyCount);
  const [minStars, setMinStars] = useState<string>('');
  const [maxStars, setMaxStars] = useState<string>('');
  const [minBpm, setMinBpm] = useState<string>('');
  const [maxBpm, setMaxBpm] = useState<string>('');
  const [status, setStatus] = useState<MapStatus | 'all'>('ranked');
  const [patternCategory, setPatternCategory] = useState<PatternCategory | 'all'>('all');
  const [sort, setSort] = useState<NonNullable<SearchQueryParams['sort']>>('plays_desc');
  const [hideOwned, setHideOwned] = useState(false);
  const [viewLayout, setViewLayout] = useState<'grid' | 'table'>('grid');

  const [items, setItems] = useState<BeatmapSetItem[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [warning, setWarning] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const continuation = useRef<SearchQueryParams | null>(null);
  const requestId = useRef(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (append: boolean) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const params: SearchQueryParams = append && continuation.current ? continuation.current : {
          query,
          keys,
          minStars: minStars !== '' ? Number(minStars) : null,
          maxStars: maxStars !== '' ? Number(maxStars) : null,
          minBpm: minBpm !== '' ? Number(minBpm) : null,
          maxBpm: maxBpm !== '' ? Number(maxBpm) : null,
          status,
          patternCategory,
          sort,
          offset: 0,
          limit: 24,
        };
        const res = await window.osuApi.search.query(params);
        if (id !== requestId.current) return;
        setSourceLabel(res.source === 'sayobot' ? 'Sayobot' : 'osu.direct');
        setWarning(res.warning ?? null);
        setHasMore(res.hasMore);
        continuation.current = { ...params, offset: res.nextOffset, source: res.source };

        setItems((prev) => {
          const nextList = append
            ? [
                ...prev,
                ...res.items.filter((x) => !prev.some((p) => p.sid === x.sid)),
              ]
            : res.items;
          return nextList;
        });
      } catch (err) {
        if (id === requestId.current) setError(err instanceof Error ? err.message : '检索失败，请检查网络连接');
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [query, keys, minStars, maxStars, minBpm, maxBpm, status, patternCategory, sort]
  );

  useEffect(() => {
    void runSearch(false);
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hydratedItems = items.map((item) => ({
    ...item,
    owned: ownedSet.has(item.sid),
  }));
  const visibleItems = hideOwned ? hydratedItems.filter((i) => !i.owned) : hydratedItems;
  const unownedVisible = visibleItems.filter((i) => !i.owned);

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1 className="view-title">{t('全库检索', 'Explore')}</h1>
          <p className="view-desc">
            {t('免密钥检索全量原生 mania 谱面（自动过滤转谱），支持官网搜图语法如', 'Search native osu!mania maps without an API key. Try')}{' '}
            <code className="mono">key=4 star&gt;5 bpm&gt;180 status=r</code>
          </p>
        </div>
        {sourceLabel && <span className="badge badge-neutral">{t('数据源：', 'Source: ')}{sourceLabel === 'Sayobot' ? t('Sayobot 镜像', 'Sayobot') : sourceLabel}</span>}
      </div>

      <div className="filter-panel">
        <div className="filter-row">
          <div className="search-input-wrap">
            <Search size={14} className="search-icon" />
            <input
              className="input"
              placeholder={t('输入歌名、曲师、谱师、SID/BID，或官网语法如 key=4 star>5.2...', 'Title, artist, mapper, SID/BID or filters like key=4 star>5.2')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runSearch(false);
              }}
            />
          </div>

          <div className="seg-tabs">
            {([
              [4, '4K'],
              [7, '7K'],
              [null, t('全键数', 'All keys')],
            ] as const).map(([val, label]) => (
              <button
                key={String(val)}
                type="button"
                className={`seg-tab ${keys === val ? 'active' : ''}`}
                onClick={() => setKeys(val)}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            disabled={loading}
            onClick={() => void runSearch(false)}
          >
            {loading ? <Loader2 size={14} /> : <Search size={14} />}
            {t('搜索', 'Search')}
          </button>
        </div>

        <div className="filter-row">
          <div className="range-group">
            <span>{t('星级', 'Stars')}</span>
            <input
              className="input tabular"
              placeholder={t('最小', 'Min')}
              value={minStars}
              onChange={(e) => setMinStars(e.target.value)}
            />
            <span>–</span>
            <input
              className="input tabular"
              placeholder={t('最大', 'Max')}
              value={maxStars}
              onChange={(e) => setMaxStars(e.target.value)}
            />
          </div>

          <div className="range-group">
            <span>BPM</span>
            <input
              className="input tabular"
              placeholder={t('最小', 'Min')}
              value={minBpm}
              onChange={(e) => setMinBpm(e.target.value)}
            />
            <span>–</span>
            <input
              className="input tabular"
              placeholder={t('最大', 'Max')}
              value={maxBpm}
              onChange={(e) => setMaxBpm(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={status}
            onChange={(e) => setStatus(e.target.value as MapStatus | 'all')}
          >
            <option value="ranked">{t('Ranked (有 PP)', 'Ranked (PP)')}</option>
            <option value="loved">Loved</option>
            <option value="qualified">Qualified</option>
            <option value="graveyard">{t('Graveyard (坟谱)', 'Graveyard')}</option>
            <option value="all">{t('全部状态', 'All statuses')}</option>
          </select>

          <select
            className="select"
            value={patternCategory}
            onChange={(e) => setPatternCategory(e.target.value as PatternCategory | 'all')}
          >
            <option value="all">{t('全部键型', 'All patterns')}</option>
            <option value="rice">{t('常规 / 米图 (LN<15%)', 'Rice (LN < 15%)')}</option>
            <option value="hb">{t('混合 HB (LN 15–40%)', 'Hybrid (LN 15–40%)')}</option>
            <option value="ln">{t('面图 LN (LN≥40%)', 'LN (≥40%)')}</option>
          </select>

          <select
            className="select"
            value={sort}
            onChange={(e) => setSort(e.target.value as NonNullable<SearchQueryParams['sort']>)}
          >
            <option value="plays_desc">{t('按游玩热度', 'Most played')}</option>
            <option value="favourites_desc">{t('按收藏数', 'Most favourites')}</option>
            <option value="ranked_desc">{t('按最新上架', 'Recently ranked')}</option>
            <option value="stars_asc">{t('按星级从低到高', 'Lowest stars')}</option>
            <option value="stars_desc">{t('按星级从高到低', 'Highest stars')}</option>
          </select>
        </div>
      </div>

      {warning && <div className="banner info">{message(warning)}</div>}
      {error && <div className="banner warn">{message(error)}</div>}

      <div className="toolbar-strip">
        <div className="toolbar-left">
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
            {t('已加载', 'Loaded')} <strong>{visibleItems.length}</strong> {t('套谱面（未拥有', 'sets · Missing')} <strong>{unownedVisible.length}</strong>{t('）', '')}
          </span>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={hideOwned}
              onChange={(e) => setHideOwned(e.target.checked)}
            />
            {t('隐藏已拥有', 'Hide owned')}
          </label>
        </div>

        <div className="toolbar-right">
          <button
            type="button"
            className="btn btn-sm"
            disabled={unownedVisible.length === 0}
            onClick={() => onSelectMany(unownedVisible)}
          >
            <CheckSquare size={13} />
            {t('全选未拥有', 'Select missing')}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={unownedVisible.length === 0}
            onClick={() => onDownloadMany(unownedVisible)}
          >
            <Download size={13} />
            {t('批量下载本页未拥有', 'Download missing')}
          </button>
          <div className="seg-tabs">
            <button
              type="button"
              title={t('卡片视图', 'Card view')}
              className={`seg-tab ${viewLayout === 'grid' ? 'active' : ''}`}
              onClick={() => setViewLayout('grid')}
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              title={t('紧凑表格视图', 'Compact table')}
              className={`seg-tab ${viewLayout === 'table' ? 'active' : ''}`}
              onClick={() => setViewLayout('table')}
            >
              <List size={13} />
            </button>
          </div>
        </div>
      </div>

      {loading && visibleItems.length === 0 ? (
        <div className="empty-state">{t('正在检索 osu!mania 谱面...', 'Searching osu!mania maps…')}</div>
      ) : visibleItems.length === 0 ? (
        <div className="empty-state">{hasMore ? t('本页没有匹配的谱面，可继续加载下一页。', 'No matches on this page. Try loading the next one.') : t('未找到符合条件的原生 mania 谱面，试试放宽筛选条件。', 'No native osu!mania maps found. Try fewer filters.')}</div>
      ) : viewLayout === 'grid' ? (
        <div className="beatmap-grid">
          {visibleItems.map((item) => (
            <BeatmapCard
              key={beatmapSelectionId(item)}
              item={item}
              selected={selection.has(beatmapSelectionId(item))}
              onToggleSelect={onToggleSelect}
              onDownload={onDownloadOne}
              onOpenTagModal={onOpenTagModal}
              onOpenExternal={onOpenExternal}
              playingSid={playingSid}
              onTogglePreview={onTogglePreview}
              annotation={annotations[beatmapSelectionId(item)]}
              allCustomTags={allCustomTags}
              activeTask={taskBySid.get(item.sid)}
            />
          ))}
        </div>
      ) : (
        <BeatmapTable
          items={visibleItems}
          selection={selection}
          onToggleSelect={onToggleSelect}
          onDownload={onDownloadOne}
          onOpenTagModal={onOpenTagModal}
          onOpenExternal={onOpenExternal}
          playingSid={playingSid}
          onTogglePreview={onTogglePreview}
          annotations={annotations}
          allCustomTags={allCustomTags}
          taskBySid={taskBySid}
        />
      )}

      {hasMore && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
          <button
            type="button"
            className="btn"
            disabled={loading}
            onClick={() => void runSearch(true)}
          >
            {loading ? t('加载中...', 'Loading…') : t('加载更多谱面', 'Load more maps')}
          </button>
        </div>
      )}
    </div>
  );
};
