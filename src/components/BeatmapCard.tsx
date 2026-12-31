import { useLocale } from '../i18n';
import React, { useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Play,
  Square,
  Tag,
} from 'lucide-react';
import { getOsuDifficultyStyle } from '@shared/star-color';
import type {
  BeatmapDiff,
  BeatmapSetItem,
  BeatmapUserAnnotation,
  CustomTag,
  DownloadTask,
} from '@shared/types';
import { beatmapSelectionId } from '@shared/beatmap-selection';
import { formatDuration, getStarBadgeStyle } from '../utils/format';

const DifficultyHoverStrip: React.FC<{
  diffs: BeatmapDiff[];
  compact?: boolean;
}> = ({ diffs, compact = false }) => {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [openBelow, setOpenBelow] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number>(diffs.length - 1);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);

  if (diffs.length === 0) return null;

  const maxDots = compact ? 10 : 14;
  const visibleDots = diffs.slice(0, maxDots);
  const overflowCount = diffs.length - visibleDots.length;
  const activeDiff = diffs[Math.min(hoveredIdx, diffs.length - 1)] ?? diffs[0];
  const lnLabel = (diff: BeatmapDiff) => diff.lnRatio == null ? '—' : `${Math.round(diff.lnRatio * 100)}%`;

  const handleOpen = () => {
    const rect = wrapRef.current?.getBoundingClientRect();
    setOpenBelow(Boolean(rect && rect.top < 270));
    setOpen(true);
  };

  return (
    <div
      ref={wrapRef}
      className="diff-strip-wrap"
      role="button"
      tabIndex={0}
      aria-label={t(`查看 ${diffs.length} 个难度，左右方向键切换`, `${diffs.length} difficulties. Use the left and right arrow keys to switch.`)}
      aria-expanded={open}
      onFocus={handleOpen}
      onBlur={() => setOpen(false)}
      onClick={handleOpen}
      onKeyDown={(event) => {
        if (event.key === 'Escape') return setOpen(false);
        if (!['ArrowRight', 'ArrowLeft', 'Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (event.key.startsWith('Arrow')) {
          const step = event.key === 'ArrowRight' ? 1 : -1;
          setHoveredIdx((prev) => (prev + step + diffs.length) % diffs.length);
        }
        handleOpen();
      }}
      onMouseEnter={handleOpen}
      onMouseLeave={() => setOpen(false)}
    >
      <div
        className="diff-pills"
        aria-label={t(`共 ${diffs.length} 个难度，悬停查看详情`, `Hover to view ${diffs.length} difficulties`)}
      >
        {visibleDots.map((d, idx) => {
          const style = getOsuDifficultyStyle(d.stars);
          const isActive = open && hoveredIdx === idx;
          return (
            <span
              key={`${d.bid}-${idx}`}
              className={`diff-pill-dot ${isActive ? 'active' : ''}`}
              style={{
                backgroundColor: style.bg,
                border: style.border ? `1px solid ${style.border}` : undefined,
              }}
              onMouseEnter={() => {
                setHoveredIdx(idx);
                handleOpen();
              }}
            />
          );
        })}
        {overflowCount > 0 && (
          <span className="diff-count-more tabular">+{overflowCount}</span>
        )}
      </div>

      {!compact && (
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }} className="tabular">
          {diffs.length > 1 ? t(`${diffs.length} 难度`, `${diffs.length} difficulties`) : activeDiff.version ? (activeDiff.version.startsWith('[') ? activeDiff.version : `[${activeDiff.version}]`) : ''}
        </span>
      )}

      {open && (
        <div
          className="diff-tooltip"
          role="tooltip"
          style={
            openBelow
              ? { top: 'calc(100% + 8px)', bottom: 'auto' }
              : { bottom: 'calc(100% + 8px)', top: 'auto' }
          }
        >
          <div className="diff-tooltip-header tabular">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span
                className="diff-star-chip"
                style={getStarBadgeStyle(activeDiff.stars)}
              >
                {activeDiff.stars.toFixed(2)}★
              </span>
              <span
                style={{
                  fontWeight: 650,
                  color: '#fff',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeDiff.version || `${activeDiff.keys}K`}
              </span>
            </div>
            <span style={{ color: '#94a3b8', flexShrink: 0 }}>
              {activeDiff.keys}K · LN {lnLabel(activeDiff)}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#94a3b8' }} className="tabular">
            <span>BPM {activeDiff.bpm || '-'}</span>
            {activeDiff.lengthSec > 0 && <span>{t('时长', 'Length')} {formatDuration(activeDiff.lengthSec)}</span>}
            <span>OD {activeDiff.od ?? '—'}</span>
            <span>HP {activeDiff.hp ?? '—'}</span>
          </div>

          {diffs.length > 1 && (
            <div className="diff-tooltip-list tabular">
              {diffs.map((d, idx) => (
                <div
                  key={`${d.bid}-${idx}`}
                  className={`diff-tooltip-row ${hoveredIdx === idx ? 'active' : ''}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span
                      className="diff-star-chip"
                      style={getStarBadgeStyle(d.stars)}
                    >
                      {d.stars.toFixed(2)}★
                    </span>
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {d.version || `${d.keys}K`}
                    </span>
                  </div>
                  <span style={{ flexShrink: 0, color: '#94a3b8', fontSize: 10.5 }}>
                    {d.keys}K · LN {lnLabel(d)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export interface BeatmapCardProps {
  item: BeatmapSetItem;
  selected: boolean;
  onToggleSelect: (item: BeatmapSetItem) => void;
  onDownload: (item: BeatmapSetItem) => void;
  onOpenTagModal: (item: BeatmapSetItem) => void;
  onOpenExternal: (url: string) => void;
  playingSid: number | null;
  onTogglePreview: (sid: number, url: string) => void;
  annotation?: BeatmapUserAnnotation;
  allCustomTags: CustomTag[];
  activeTask?: DownloadTask;
}

export const BeatmapCard: React.FC<BeatmapCardProps> = ({
  item,
  selected,
  onToggleSelect,
  onDownload,
  onOpenTagModal,
  onOpenExternal,
  playingSid,
  onTogglePreview,
  annotation,
  allCustomTags,
  activeTask,
}) => {
  const { t, tagName, label } = useLocale();
  const [imgError, setImgError] = useState(false);

  const primaryDiff = item.diffs[item.diffs.length - 1] ?? item.diffs[0];
  const minStar = item.diffs.length ? Math.min(...item.diffs.map((d) => d.stars)) : 0;
  const maxStar = item.diffs.length ? Math.max(...item.diffs.map((d) => d.stars)) : 0;
  const starText =
    Math.abs(maxStar - minStar) < 0.05
      ? `${maxStar.toFixed(2)}★`
      : `${minStar.toFixed(1)}–${maxStar.toFixed(2)}★`;

  const uniqueKeys = [...new Set(item.diffs.map((d) => d.keys))].sort((a, b) => a - b);
  const lnPercent = primaryDiff?.lnRatio == null ? null : Math.round(primaryDiff.lnRatio * 100);
  const ricePercent = 100 - (lnPercent ?? 0);

  const customTagObjects = (annotation?.tagIds ?? [])
    .map((id) => allCustomTags.find((t) => t.id === id))
    .filter((t): t is CustomTag => Boolean(t));

  const systemTags = item.curatedMeta
    ? [...new Set([item.curatedMeta.patternType, ...item.curatedMeta.tags])].slice(0, 5)
    : [...new Set(item.diffs.flatMap((d) => d.autoTags))].slice(0, 4);

  const isPlaying = playingSid === item.sid;
  const isDownloading =
    activeTask &&
    (activeTask.status === 'queued' ||
      activeTask.status === 'downloading' ||
      activeTask.status === 'verifying' ||
      activeTask.status === 'importing');

  const starStyle = getStarBadgeStyle(maxStar);
  const osuUrl = primaryDiff?.bid
    ? `https://osu.ppy.sh/beatmapsets/${item.sid}#mania/${primaryDiff.bid}`
    : `https://osu.ppy.sh/beatmapsets/${item.sid}`;

  return (
    <article className={`beatmap-card ${selected ? 'selected' : ''}`}>
      <div className="card-top">
        <div className="cover-box">
          <button
            type="button"
            className={`cover-check ${selected ? 'checked' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(item);
            }}
            title={selected ? t('取消选中', 'Deselect') : t('勾选批量操作', 'Select for batch actions')}
          >
            {selected && <Check size={12} strokeWidth={3} />}
          </button>

          {!imgError ? (
            <img
              className="cover-img"
              src={item.coverUrl}
              alt={item.title}
              loading="lazy"
              onError={() => setImgError(true)}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--text-muted)',
              }}
              className="mono"
            >
              #{item.sid}
            </div>
          )}

          <button
            type="button"
            className={`cover-play-btn ${isPlaying ? 'playing' : ''}`}
            onClick={() => onTogglePreview(item.sid, item.previewUrl)}
            title={isPlaying ? t('停止试听', 'Stop preview') : t('试听 10 秒音频', 'Play a 10-second preview')}
          >
            {isPlaying ? (
              <div className="eq-bars" aria-label={t('正在试听', 'Playing preview')}>
                <span />
                <span />
                <span />
              </div>
            ) : (
              <Play size={18} fill="#fff" />
            )}
          </button>
        </div>

        <div className="card-meta">
          <div className="card-title-row">
            <div
              className="card-title"
              title={`${item.artist} - ${item.title}`}
              onClick={() => onOpenExternal(osuUrl)}
            >
              {item.title}
            </div>
            {item.owned && <span className="badge badge-owned">{t('已拥有', 'Owned')}</span>}
          </div>

          <div className="card-subtitle" title={`${item.artist} · Mapper: ${item.creator}`}>
            {item.artist} · {item.creator || 'osu!'}
          </div>

          <div className="metrics-row tabular">
            <span className="badge" style={starStyle}>
              {starText}
            </span>
            {uniqueKeys.map((k) => (
              <span key={k} className="badge badge-key">
                {k}K
              </span>
            ))}
            {item.practice && item.practice.mod !== 'NM' && (
              <span className="badge badge-mod">+{item.practice.mod}</span>
            )}
            {item.curatedMeta?.mod && item.curatedMeta.mod !== '-' && (
              <span className="badge badge-mod">+{item.curatedMeta.mod}</span>
            )}
            {item.curatedMeta?.priority === '优先' && (
              <span className="badge badge-priority">{t('优先', 'Top pick')}</span>
            )}
            {item.alphaMeta?.mod && item.alphaMeta.mod !== '-' && (
              <span className="badge badge-mod">+{item.alphaMeta.mod}</span>
            )}
            <span className="badge badge-neutral">{item.bpm || primaryDiff?.bpm || 0} BPM</span>
            {primaryDiff && primaryDiff.lengthSec > 0 && (
              <span className="badge badge-neutral">{formatDuration(primaryDiff.lengthSec)}</span>
            )}
          </div>
        </div>
      </div>

      <div className="card-body">
        {primaryDiff && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <DifficultyHoverStrip diffs={item.diffs} />
            {lnPercent === null ? (
              <span className="ln-bar-wrap" title={t('缺少该难度的物量数据', 'Note counts unavailable for this difficulty')}>LN —</span>
            ) : <div className="ln-bar-wrap tabular" title={t(`米(单点) ${ricePercent}% / 面(LN) ${lnPercent}%`, `Rice ${ricePercent}% / Long notes ${lnPercent}%`)}>
              <span>LN {lnPercent}%</span>
              <div className="ln-bar">
                <div className="ln-bar-rice" style={{ width: `${ricePercent}%` }} />
                <div className="ln-bar-ln" style={{ width: `${lnPercent}%` }} />
              </div>
            </div>}
          </div>
        )}

        {item.curatedMeta?.note && <div className="curated-note">{label(item.curatedMeta.note)}</div>}

        {item.alphaMeta && (
          <div className="alpha-metrics tabular">
            <span>
              {t('存活', 'Pass')} <strong style={{ color: 'var(--emerald)' }}>{item.alphaMeta.passPercent.toFixed(0)}%</strong>
            </span>
            {item.alphaMeta.predictAccuracy !== undefined && (
              <span>
                {t('预测', 'Est. acc.')} <strong>{item.alphaMeta.predictAccuracy.toFixed(1)}%</strong>
              </span>
            )}
            {item.alphaMeta.estimatedPp !== undefined && (
              <span>
                <strong>{Math.round(item.alphaMeta.estimatedPp)}</strong> PP
              </span>
            )}
            <span style={{ marginLeft: 'auto', color: 'var(--accent)', fontWeight: 700 }}>
              +{item.alphaMeta.expectedPpGain.toFixed(1)} PP
            </span>
          </div>
        )}

        {annotation?.note && (
          <div style={{ fontSize: 11.5, color: 'var(--cyan)', fontStyle: 'italic' }}>
            {t('备注：', 'Note: ')}{annotation.note}
          </div>
        )}

        <div className="tags-row">
          {customTagObjects.map((tag) => (
            <span
              key={tag.id}
              className="tag-chip custom"
              style={{ backgroundColor: tag.color }}
            >
              {tagName(tag)}
            </span>
          ))}
          {systemTags.map((tag) => (
            <span key={tag} className="tag-chip">
              {label(tag)}
            </span>
          ))}
        </div>
      </div>

      <div className="card-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onOpenTagModal(item)}
            title={t('管理自定义 Tag 与个人备注', 'Edit tags and notes')}
          >
            <Tag size={13} />
            Tag{customTagObjects.length > 0 ? ` (${customTagObjects.length})` : ''}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title={t('在 osu! 官网打开', 'Open on osu!')}
            onClick={() => onOpenExternal(osuUrl)}
          >
            <ExternalLink size={13} />
          </button>
        </div>

        <button
          type="button"
          className={`btn btn-sm ${item.owned ? '' : 'btn-primary'}`}
          disabled={Boolean(isDownloading)}
          onClick={() => onDownload(item)}
        >
          {isDownloading ? (
            <span className="tabular">
              {activeTask.status === 'queued'
                ? t('排队中', 'Queued')
                : activeTask.status === 'importing'
                  ? t('导入中', 'Importing')
                  : `${activeTask.progress}%`}
            </span>
          ) : (
            <>
              <Download size={13} />
              {item.owned ? t('重新下载', 'Redownload') : t('下载', 'Download')}
            </>
          )}
        </button>
      </div>
    </article>
  );
};

export const BeatmapTable: React.FC<{
  items: BeatmapSetItem[];
  selection: ReadonlyMap<string, BeatmapSetItem>;
  onToggleSelect: (item: BeatmapSetItem) => void;
  onDownload: (item: BeatmapSetItem) => void;
  onOpenTagModal: (item: BeatmapSetItem) => void;
  onOpenExternal: (url: string) => void;
  playingSid: number | null;
  onTogglePreview: (sid: number, url: string) => void;
  annotations: Record<string, BeatmapUserAnnotation>;
  allCustomTags: CustomTag[];
  taskBySid: Map<number, DownloadTask>;
}> = ({
  items,
  selection,
  onToggleSelect,
  onDownload,
  onOpenTagModal,
  onOpenExternal,
  playingSid,
  onTogglePreview,
  annotations,
  allCustomTags,
  taskBySid,
}) => {
  const { t, tagName, label } = useLocale();
  return (
    <div className="table-wrap">
      <table className="beatmap-table">
        <thead>
          <tr>
            <th style={{ width: 34 }} />
            <th style={{ width: 36 }} />
            <th>{t('曲目 / 谱师', 'Title / Mapper')}</th>
            <th>{t('难度分布 (悬停预览)', 'Difficulties (hover)')}</th>
            <th>{t('BPM / 时长', 'BPM / Length')}</th>
            <th>LN%</th>
            <th>{t('标签', 'Tags')}</th>
            <th style={{ textAlign: 'right' }}>{t('操作', 'Actions')}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const diff = item.diffs[item.diffs.length - 1] ?? item.diffs[0];
            const selected = selection.has(beatmapSelectionId(item));
            const isPlaying = playingSid === item.sid;
            const ann = annotations[beatmapSelectionId(item)];
            const customTags = (ann?.tagIds ?? [])
              .map((id) => allCustomTags.find((t) => t.id === id))
              .filter((t): t is CustomTag => Boolean(t));
            const activeTask = taskBySid.get(item.sid);
            const isDownloading =
              activeTask &&
              (activeTask.status === 'queued' ||
                activeTask.status === 'downloading' ||
                activeTask.status === 'verifying' ||
                activeTask.status === 'importing');
            const lnPct = diff?.lnRatio == null ? '—' : `${Math.round(diff.lnRatio * 100)}%`;

            return (
              <tr key={beatmapSelectionId(item)} className={selected ? 'selected' : ''}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={t('选中谱面', 'Select map') + ' ' + item.title}
                    checked={selected}
                    onChange={() => onToggleSelect(item)}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title={isPlaying ? t('停止试听', 'Stop preview') : t('试听音频', 'Play preview')}
                    onClick={() => onTogglePreview(item.sid, item.previewUrl)}
                  >
                    {isPlaying ? <Square size={12} fill="currentColor" /> : <Play size={13} />}
                  </button>
                </td>
                <td style={{ maxWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                      }}
                      onClick={() =>
                        onOpenExternal(`https://osu.ppy.sh/beatmapsets/${item.sid}`)
                      }
                    >
                      {item.title}
                    </span>
                    {item.owned && <span className="badge badge-owned">{t('已拥有', 'Owned')}</span>}
                    {(item.curatedMeta?.mod ?? item.alphaMeta?.mod ?? '-') !== '-' && (
                      <span className="badge badge-mod">+{item.curatedMeta?.mod ?? item.alphaMeta?.mod}</span>
                    )}
                    {item.curatedMeta?.priority === '优先' && (
                      <span className="badge badge-priority">{t('优先', 'Top pick')}</span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.artist} · {item.creator}
                  </div>
                </td>
                <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <DifficultyHoverStrip diffs={item.diffs} compact />
                    <span className="badge" style={getStarBadgeStyle(diff?.stars ?? 0)}>
                      {(diff?.stars ?? 0).toFixed(2)}★
                    </span>
                  </div>
                </td>
                <td className="tabular" style={{ whiteSpace: 'nowrap', fontSize: 12, color: 'var(--text-secondary)' }}>
                  {item.bpm || diff?.bpm || 0} / {formatDuration(diff?.lengthSec ?? 0)}
                </td>
                <td className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {lnPct}
                </td>
                <td>
                  <div className="tags-row">
                    {customTags.slice(0, 2).map((t) => (
                      <span
                        key={t.id}
                        className="tag-chip custom"
                        style={{ backgroundColor: t.color }}
                      >
                        {tagName(t)}
                      </span>
                    ))}
                    {(item.curatedMeta?.tags ?? diff?.autoTags ?? []).slice(0, 3).map((t) => (
                      <span key={t} className="tag-chip">
                        {label(t)}
                      </span>
                    ))}
                  </div>
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    title={t('管理自定义 Tag 与个人备注', 'Edit tags and notes')}
                    onClick={() => onOpenTagModal(item)}
                  >
                    <Tag size={12} />
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${item.owned ? '' : 'btn-primary'}`}
                    style={{ marginLeft: 5 }}
                    disabled={Boolean(isDownloading)}
                    onClick={() => onDownload(item)}
                  >
                    {isDownloading ? `${activeTask.progress}%` : item.owned ? t('重下', 'Redownload') : t('下载', 'Download')}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
