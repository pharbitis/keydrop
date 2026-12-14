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
import { COMMUNITY_PATTERN_TAGS, TIER_META } from '../../utils/format';
import { BeatmapCard, BeatmapTable } from '../BeatmapCard';

interface RecommendViewProps {
  curatedItems: BeatmapSetItem[];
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
  selectedSids: Set<number>;
  onToggleSelect: (sid: number) => void;
  onSelectMany: (sids: number[]) => void;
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
  selectedSids,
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
  const [mode, setMode] = useState<'curated' | 'alpha'>('curated');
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
        const hay = `${item.title} ${item.artist} ${item.creator} ${meta.note} ${meta.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [curatedItems, tier, onlyPriority, hideOwned, patternFilter, tagFilter, keyword]);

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
          <h1 className="view-title">吃分推荐</h1>
          <p className="view-desc">
            整合段位 PP 精选库与 AlphaOsu 实时推荐，按梯度、键型与吃分优先级一键打包下歌
          </p>
        </div>

        <div className="seg-tabs">
          <button
            type="button"
            className={`seg-tab ${mode === 'curated' ? 'active' : ''}`}
            onClick={() => setMode('curated')}
          >
            <Sparkles size={14} />
            段位精选库 ({curatedItems.length})
          </button>
          <button
            type="button"
            className={`seg-tab ${mode === 'alpha' ? 'active' : ''}`}
            onClick={() => setMode('alpha')}
          >
            <User size={14} />
            AlphaOsu 实时推荐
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
              全部梯度
            </button>
            {TIER_META.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`pill ${tier === t.id ? 'active' : ''}`}
                onClick={() => setTier(t.id)}
              >
                <span>{t.label}</span>
                <span style={{ opacity: 0.65, fontSize: 11 }}>{t.sub}</span>
              </button>
            ))}
          </div>

          <div className="filter-row">
            <div className="search-input-wrap">
              <Search size={14} className="search-icon" />
              <input
                className="input"
                placeholder="筛选歌名、曲师、难点备注（如 对拍、面海、200BPM）..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>

            <div className="seg-tabs">
              {([
                ['all', '全键型'],
                ['rice', '常规(米)'],
                ['hb', 'HB(混合)'],
                ['ln', 'LN(面)'],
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
              只看「优先」吃分
            </button>
          </div>

          <div className="pill-bar">
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginRight: 2 }}>
              键型/特性 Tag：
            </span>
            <button
              type="button"
              className={`pill ${tagFilter === '' ? 'active' : ''}`}
              onClick={() => setTagFilter('')}
            >
              不限
            </button>
            {COMMUNITY_PATTERN_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`pill ${tagFilter === tag ? 'active' : ''}`}
                onClick={() => setTagFilter((prev) => (prev === tag ? '' : tag))}
              >
                {tag}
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
                  <span className="badge badge-owned">已连接 AlphaOsu</span>
                  <strong style={{ fontSize: 14 }}>{alphaUser.username}</strong>
                  {alphaUser.uid && (
                    <span className="badge badge-neutral mono">UID {alphaUser.uid}</span>
                  )}
                  {alphaUser.keyCount && (
                    <span className="badge badge-key">{alphaUser.keyCount}K 主玩</span>
                  )}
                  {alphaTotal > 0 && (
                    <span className="badge badge-neutral tabular">共 {alphaTotal} 张推荐</span>
                  )}
                </div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={alphaLoading}
                    onClick={() => triggerAlphaFetch(false)}
                  >
                    {alphaLoading ? '拉取中...' : '刷新吃分推荐'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void onAlphaLogout()}
                  >
                    <LogOut size={13} />
                    切换账号
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="search-input-wrap">
                  <User size={14} className="search-icon" />
                  <input
                    className="input"
                    placeholder="输入你的 osu! 用户名（免密码，支持 mania 世界前 9,999 / 国区前 10,000）"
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
                  {alphaLoading ? '连接中...' : '连接 AlphaOsu 获取推荐'}
                </button>
              </>
            )}
          </div>

          {alphaUser && (
            <div className="filter-row">
              <div className="range-group">
                <span>星级</span>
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
                <span>最低存活概率</span>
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
                <option value="ALL">全部 Mod</option>
                <option value="NM">无 Mod (NM)</option>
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
                应用筛选
              </button>
            </div>
          )}

          {alphaMessage && (
            <div className="banner warn" style={{ marginBottom: 0 }}>
              <span>{alphaMessage}</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setMode('curated')}
              >
                切回段位精选库
              </button>
            </div>
          )}
        </div>
      )}

      <div className="toolbar-strip">
        <div className="toolbar-left">
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
            共 <strong>{visibleItems.length}</strong> 张谱面（未拥有{' '}
            <strong>{unownedVisible.length}</strong>）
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
            隐藏已拥有
          </label>
        </div>

        <div className="toolbar-right">
          <button
            type="button"
            className="btn btn-sm"
            disabled={unownedVisible.length === 0}
            onClick={() => onSelectMany(unownedVisible.map((i) => i.sid))}
          >
            <CheckSquare size={13} />
            全选未拥有 ({unownedVisible.length})
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={unownedVisible.length === 0}
            onClick={() => onDownloadMany(unownedVisible)}
          >
            <Download size={13} />
            一键下载当前全部未拥有
          </button>

          <div className="seg-tabs">
            <button
              type="button"
              className={`seg-tab ${viewLayout === 'grid' ? 'active' : ''}`}
              onClick={() => setViewLayout('grid')}
              title="卡片视图"
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              className={`seg-tab ${viewLayout === 'table' ? 'active' : ''}`}
              onClick={() => setViewLayout('table')}
              title="紧凑表格视图"
            >
              <List size={13} />
            </button>
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="empty-state">
          {mode === 'alpha' && !alphaUser
            ? '输入你的 osu! 用户名即可拉取 AlphaOsu 个性化吃分推荐，或切换到「段位精选库」免登录浏览。'
            : '当前筛选条件下没有匹配的谱面，试试放宽星级或键型 Tag。'}
        </div>
      ) : viewLayout === 'grid' ? (
        <div className="beatmap-grid">
          {visibleItems.map((item) => (
            <BeatmapCard
              key={`${item.sid}-${item.curatedMeta?.mod ?? ''}-${item.diffs[0]?.bid ?? 0}`}
              item={item}
              selected={selectedSids.has(item.sid)}
              onToggleSelect={onToggleSelect}
              onDownload={onDownloadOne}
              onOpenTagModal={onOpenTagModal}
              onOpenExternal={onOpenExternal}
              playingSid={playingSid}
              onTogglePreview={onTogglePreview}
              annotation={annotations[String(item.sid)]}
              allCustomTags={allCustomTags}
              activeTask={taskBySid.get(item.sid)}
            />
          ))}
        </div>
      ) : (
        <BeatmapTable
          items={visibleItems}
          selectedSids={selectedSids}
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
              ? '加载中...'
              : `加载更多推荐 (${alphaItems.length} / ${alphaTotal})`}
          </button>
        </div>
      )}
    </div>
  );
};
