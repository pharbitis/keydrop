import { useLocale } from '../../i18n';
import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  LayoutGrid,
  List,
  LogOut,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import type {
  AlphaOsuUserMeta,
  BeatmapSetItem,
  BeatmapUserAnnotation,
  CuratedTier,
  CustomTag,
  DownloadTask,
  PatternCategory,
} from '@shared/types';
import { beatmapSelectionId, downloadSets } from '@shared/beatmap-selection';
import { COMMUNITY_PATTERN_TAGS, TIER_META } from '../../utils/format';
import { BeatmapCard, BeatmapTable } from '../BeatmapCard';

interface RecommendViewProps {
  curatedItems: BeatmapSetItem[];
  onHydrate: (sids: number[]) => Promise<void>;
  alphaUser: AlphaOsuUserMeta | null;
  alphaItems: BeatmapSetItem[];
  alphaTotal: number;
  alphaLoading: boolean;
  alphaMessage: string | null;
  alphaUsernameInput: string;
  onAlphaUsernameChange: (v: string) => void;
  onAlphaLogin: () => Promise<void>;
  onAlphaLogout: () => Promise<void>;
  onAlphaRefresh: (filters: {
    minStars: number;
    maxStars: number;
    minPassPercent: number;
    keys: number[];
    mods?: string[];
    append?: boolean;
  }) => Promise<void>;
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
}

export const RecommendView: React.FC<RecommendViewProps> = ({
  curatedItems,
  onHydrate,
  alphaUser,
  alphaItems,
  alphaTotal,
  alphaLoading,
  alphaMessage,
  alphaUsernameInput,
  onAlphaUsernameChange,
  onAlphaLogin,
  onAlphaLogout,
  onAlphaRefresh,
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
}) => {
  const { t, label, message } = useLocale();
  const [mode, setMode] = useState<'curated' | 'alpha'>('curated');
  const [hydrating, setHydrating] = useState(false);
  const [tier, setTier] = useState<CuratedTier | 'all'>('dan_6_8');
  const [onlyPriority, setOnlyPriority] = useState(false);
  const [patternFilter, setPatternFilter] = useState<PatternCategory | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [keyword, setKeyword] = useState('');
  const [hideOwned, setHideOwned] = useState(false);
  const [viewLayout, setViewLayout] = useState<'grid' | 'table'>('grid');

  // AlphaOsu filter state
  const [alphaMinStar, setAlphaMinStar] = useState(0);
  const [alphaMaxStar, setAlphaMaxStar] = useState(15);
  const [alphaMinPass, setAlphaMinPass] = useState(20);
  const [alphaKeyMode, setAlphaKeyMode] = useState<'4' | '7' | 'all'>('4');
  const [alphaModFilter, setAlphaModFilter] = useState<string>('ALL');

  React.useEffect(() => {
    if (alphaUser?.keyCount === 7) setAlphaKeyMode('7');
    else if (alphaUser?.keyCount === 4) setAlphaKeyMode('4');
  }, [alphaUser?.keyCount]);

  const filteredCurated = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return curatedItems.filter((item) => {
      const meta = item.curatedMeta;
      if (!meta) return false;
      if (tier !== 'all' && meta.tier !== tier) return false;
      if (onlyPriority && meta.priority !== '优先') return false;
      if (hideOwned && item.owned) return false;
      if (patternFilter !== 'all') {
        const diff = item.diffs[0];
        if (!diff || diff.patternCategory !== patternFilter) return false;
      }
      if (tagFilter) {
        const allTags = [meta.patternType, meta.mod, ...meta.tags];
        if (!allTags.some((t) => t.toLowerCase().includes(tagFilter.toLowerCase()))) return false;
      }
      if (kw) {
        const terms = [meta.patternType, ...meta.tags, meta.note];
        const hay = [item.title, item.artist, item.creator, ...terms, ...terms.map(label)].join(' ').toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [curatedItems, tier, onlyPriority, hideOwned, patternFilter, tagFilter, keyword, label]);

  const displayedAlpha = useMemo(
    () => (hideOwned ? alphaItems.filter((i) => !i.owned) : alphaItems),
    [alphaItems, hideOwned]
  );

  const visibleItems = mode === 'curated' ? filteredCurated : displayedAlpha;
  const unownedVisible = visibleItems.filter((i) => !i.owned);

  const triggerAlphaFetch = (append = false) => {
    const keys = alphaKeyMode === 'all' ? [] : [Number(alphaKeyMode)];
    const mods = alphaModFilter === 'ALL' ? undefined : [alphaModFilter];
    void onAlphaRefresh({
      minStars: alphaMinStar,
      maxStars: alphaMaxStar,
      minPassPercent: alphaMinPass,
      keys,
      mods,
      append,
    });
  };

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1 className="view-title">{t('吃分推荐', 'PP Farm')}</h1>
          <p className="view-desc">
            {mode === 'curated' ? t('离线精选保留人工键型标注，缺失的难度数据以 — 表示。', 'Hand-picked 4K maps. A dash (—) marks unavailable stats.') : t('按星级、键数和通过概率筛选个人推荐。', 'Filter personal picks by stars, key count and pass chance.')}
          </p>
        </div>

        <div className="seg-tabs">
          {mode === 'curated' && (
            <button
              type="button"
              className="btn btn-sm"
              title={t('仅为当前筛选的谱面查询对应难度的 LN 占比、OD 和 HP', 'Look up LN%, OD and HP for the filtered difficulties')}
              disabled={hydrating || !visibleItems.length}
              onClick={async () => {
                setHydrating(true);
                try { await onHydrate(downloadSets(visibleItems).map(item => item.sid)); }
                finally { setHydrating(false); }
              }}
            >
              {hydrating ? t('查询中…', 'Loading…') : t('补全难度数据', 'Load stats')}
            </button>
          )}
          <button
            type="button"
            className={`seg-tab ${mode === 'curated' ? 'active' : ''}`}
            onClick={() => setMode('curated')}
          >
            <Sparkles size={14} />
            {t('段位精选库 (', 'Curated 4K (')}{curatedItems.length})
          </button>
          <button
            type="button"
            className={`seg-tab ${mode === 'alpha' ? 'active' : ''}`}
            onClick={() => setMode('alpha')}
          >
            <User size={14} />
            {t('AlphaOsu 实时推荐', 'AlphaOsu')}
          </button>
        </div>
      </div>

      {mode === 'curated' ? (
        <div className="filter-panel">
          <div className="pill-bar">
            <button
              type="button"
              className={`pill ${tier === 'all' ? 'active' : ''}`}
              onClick={() => setTier('all')}
            >
              {t('全部梯度', 'All tiers')}
            </button>
            {TIER_META.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`pill ${tier === t.id ? 'active' : ''}`}
                onClick={() => setTier(t.id)}
              >
                <span>{label(t.label)}</span>
                <span style={{ opacity: 0.65, fontSize: 11 }}>{t.sub}</span>
              </button>
            ))}
          </div>

          <div className="filter-row">
            <div className="search-input-wrap">
              <Search size={14} className="search-icon" />
              <input
                className="input"
                placeholder={t('筛选歌名、曲师、难点备注（如 对拍、面海、200BPM）...', 'Search titles, artists, notes or patterns, e.g. jacks, LN, 200 BPM')}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>

            <div className="seg-tabs">
              {([
                ['all', t('全键型', 'All patterns')],
                ['rice', t('常规(米)', 'Rice')],
                ['hb', t('HB(混合)', 'Hybrid')],
                ['ln', t('LN(面)', 'Long notes')],
              ] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`seg-tab ${patternFilter === val ? 'active' : ''}`}
                  onClick={() => setPatternFilter(val)}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`pill ${onlyPriority ? 'active' : ''}`}
              onClick={() => setOnlyPriority((v) => !v)}
            >
              {t('只看「优先」吃分', 'Top picks only')}
            </button>
          </div>

          <div className="pill-bar">
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginRight: 2 }}>
              {t('键型/特性 Tag：', 'Styles')}
            </span>
            <button
              type="button"
              className={`pill ${tagFilter === '' ? 'active' : ''}`}
              onClick={() => setTagFilter('')}
            >
              {t('不限', 'All')}
            </button>
            {COMMUNITY_PATTERN_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`pill ${tagFilter === tag ? 'active' : ''}`}
                onClick={() => setTagFilter((prev) => (prev === tag ? '' : tag))}
              >
                {label(tag)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="filter-panel">
          <div className="filter-row">
            {alphaUser ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="badge badge-owned">{t('已连接 AlphaOsu', 'Connected')}</span>
                  <strong style={{ fontSize: 14 }}>{alphaUser.username}</strong>
                  {alphaUser.uid && (
                    <span className="badge badge-neutral mono">UID {alphaUser.uid}</span>
                  )}
                  {alphaUser.keyCount && (
                    <span className="badge badge-key">{alphaUser.keyCount}{t('K 主玩', 'K main')}</span>
                  )}
                  {alphaTotal > 0 && (
                    <span className="badge badge-neutral tabular">{t(`共 ${alphaTotal} 张推荐`, `${alphaTotal} picks`)}</span>
                  )}
                </div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={alphaLoading}
                    onClick={() => triggerAlphaFetch(false)}
                  >
                    {alphaLoading ? t('拉取中...', 'Loading…') : t('刷新吃分推荐', 'Refresh picks')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onAlphaLogout()}
                  >
                    <LogOut size={13} />
                    {t('切换账号', 'Switch player')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="search-input-wrap">
                  <User size={14} className="search-icon" />
                  <input
                    className="input"
                    placeholder={t('输入你的 osu! 用户名（免密码，支持 mania 世界前 9,999 / 国区前 10,000）', 'osu! username (mania top 9,999 worldwide or top 10,000 in China)')}
                    value={alphaUsernameInput}
                    onChange={(e) => onAlphaUsernameChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void onAlphaLogin();
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={alphaLoading || !alphaUsernameInput.trim()}
                  onClick={() => void onAlphaLogin()}
                >
                  {alphaLoading ? t('连接中...', 'Connecting…') : t('连接 AlphaOsu 获取推荐', 'Get AlphaOsu picks')}
                </button>
              </>
            )}
          </div>

          {alphaUser && (
            <div className="filter-row">
              <div className="range-group">
                <span>{t('星级', 'Stars')}</span>
                <input
                  className="input tabular"
                  type="number"
                  step="0.5"
                  value={alphaMinStar}
                  onChange={(e) => setAlphaMinStar(Number(e.target.value))}
                />
                <span>–</span>
                <input
                  className="input tabular"
                  type="number"
                  step="0.5"
                  value={alphaMaxStar}
                  onChange={(e) => setAlphaMaxStar(Number(e.target.value))}
                />
              </div>

              <div className="range-group">
                <span>{t('最低存活概率', 'Min. pass chance')}</span>
                <input
                  className="input tabular"
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  value={alphaMinPass}
                  onChange={(e) => setAlphaMinPass(Number(e.target.value))}
                />
                <span>%</span>
              </div>

              <div className="seg-tabs">
                {(['4', '7', 'all'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`seg-tab ${alphaKeyMode === k ? 'active' : ''}`}
                    onClick={() => setAlphaKeyMode(k)}
                  >
                    {k === 'all' ? '4K+7K' : `${k}K`}
                  </button>
                ))}
              </div>

              <select
                className="select"
                value={alphaModFilter}
                onChange={(e) => setAlphaModFilter(e.target.value)}
              >
                <option value="ALL">{t('全部 Mod', 'All mods')}</option>
                <option value="NM">{t('无 Mod (NM)', 'No Mod (NM)')}</option>
                <option value="DT">DT</option>
                <option value="HT">HT</option>
                <option value="EZ">EZ</option>
              </select>

              <button
                type="button"
                className="btn btn-sm"
                disabled={alphaLoading}
                onClick={() => triggerAlphaFetch(false)}
              >
                {t('应用筛选', 'Apply')}
              </button>
            </div>
          )}

          {alphaMessage && (
            <div className="banner warn" style={{ marginBottom: 0 }}>
              <span>{message(alphaMessage)}</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setMode('curated')}
              >
                {t('切回段位精选库', 'Back to curated')}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="toolbar-strip">
        <div className="toolbar-left">
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
            {t('共 ', '')}<strong>{visibleItems.length}</strong> {t('条推荐 ·', 'picks ·')} {downloadSets(visibleItems).length} {t('个曲包（未拥有', 'sets · Missing')} <strong>{downloadSets(unownedVisible).length}</strong>{t('）', '')}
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
            {t('全选未拥有 (', 'Select missing (')}{unownedVisible.length})
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={unownedVisible.length === 0}
            onClick={() => onDownloadMany(unownedVisible)}
          >
            <Download size={13} />
            {t('一键下载当前全部未拥有', 'Download missing')}
          </button>

          <div className="seg-tabs">
            <button
              type="button"
              className={`seg-tab ${viewLayout === 'grid' ? 'active' : ''}`}
              onClick={() => setViewLayout('grid')}
              title={t('卡片视图', 'Card view')}
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              className={`seg-tab ${viewLayout === 'table' ? 'active' : ''}`}
              onClick={() => setViewLayout('table')}
              title={t('紧凑表格视图', 'Compact table')}
            >
              <List size={13} />
            </button>
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="empty-state">
          {mode === 'alpha' && !alphaUser
            ? t('输入你的 osu! 用户名即可拉取 AlphaOsu 个性化吃分推荐，或切换到「段位精选库」免登录浏览。', 'Enter an osu! username for personalised AlphaOsu picks, or browse Curated 4K without signing in.')
            : t('当前筛选条件下没有匹配的谱面，试试放宽星级或键型 Tag。', 'No maps match these filters. Try a different star range or pattern.')}
        </div>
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
      {mode === 'alpha' && alphaUser && alphaItems.length < alphaTotal && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
          <button
            type="button"
            className="btn"
            disabled={alphaLoading}
            onClick={() => triggerAlphaFetch(true)}
          >
            {alphaLoading
              ? t('加载中...', 'Loading…')
              : t(`加载更多推荐 (${alphaItems.length} / ${alphaTotal})`, `Load more picks (${alphaItems.length} / ${alphaTotal})`)}
          </button>
        </div>
      )}
    </div>
  );
};
