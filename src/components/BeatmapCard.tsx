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
import { formatDuration, getStarBadgeStyle } from '../utils/format';

const DifficultyHoverStrip: React.FC<{
  diffs: BeatmapDiff[];
  compact?: boolean;
}> = ({ diffs, compact = false }) => {
  const [open, setOpen] = useState(false);
  const [openBelow, setOpenBelow] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number>(diffs.length - 1);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);

  if (diffs.length === 0) return null;

  const maxDots = compact ? 10 : 14;
  const visibleDots = diffs.slice(0, maxDots);
  const overflowCount = diffs.length - visibleDots.length;
  const activeDiff = diffs[Math.min(hoveredIdx, diffs.length - 1)] ?? diffs[0];
  const activeLnPct = Math.round(activeDiff.lnRatio * 100);

  const handleOpen = () => {
    const rect = wrapRef.current?.getBoundingClientRect();
    setOpenBelow(Boolean(rect && rect.top < 270));
    setOpen(true);
  };

  return (
    <div
      ref={wrapRef}
      className="diff-strip-wrap"
      onMouseEnter={handleOpen}
      onMouseLeave={() => setOpen(false)}
    >
      <div
        className="diff-pills"
        aria-label={`共 ${diffs.length} 个难度，悬停查看详情`}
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
          {diffs.length > 1 ? `${diffs.length} 难度` : activeDiff.version ? (activeDiff.version.startsWith('[') ? activeDiff.version : `[${activeDiff.version}]`) : ''}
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
              {activeDiff.keys}K · LN {activeLnPct}%
            </span>
          </div>

          <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#94a3b8' }} className="tabular">
            <span>BPM {activeDiff.bpm || '-'}</span>
            {activeDiff.lengthSec > 0 && <span>时长 {formatDuration(activeDiff.lengthSec)}</span>}
            {activeDiff.od > 0 && <span>OD {activeDiff.od}</span>}
            {activeDiff.hp > 0 && <span>HP {activeDiff.hp}</span>}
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
                    {d.keys}K · LN {Math.round(d.lnRatio * 100)}%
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
  onToggleSelect: (sid: number) => void;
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
  const [imgError, setImgError] = useState(false);

  const primaryDiff = item.diffs[item.diffs.length - 1] ?? item.diffs[0];
  const minStar = item.diffs.length ? Math.min(...item.diffs.map((d) => d.stars)) : 0;
  const maxStar = item.diffs.length ? Math.max(...item.diffs.map((d) => d.stars)) : 0;
  const starText =
    Math.abs(maxStar - minStar) < 0.05
      ? `${maxStar.toFixed(2)}★`
      : `${minStar.toFixed(1)}–${maxStar.toFixed(2)}★`;

  const uniqueKeys = [...new Set(item.diffs.map((d) => d.keys))].sort((a, b) => a - b);
  const lnPercent = primaryDiff ? Math.round(primaryDiff.lnRatio * 100) : 0;
  const ricePercent = Math.max(0, 100 - lnPercent);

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
  const osuUrl = primaryDiff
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
              onToggleSelect(item.sid);
            }}
            title={selected ? '取消选中' : '勾选批量操作'}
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
            title={isPlaying ? '停止试听' : '试听 10 秒音频'}
          >
            {isPlaying ? (
              <div className="eq-bars" aria-label="正在试听">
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
            {item.owned && <span className="badge badge-owned">已拥有</span>}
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
            {item.curatedMeta?.mod && item.curatedMeta.mod !== '-' && (
              <span className="badge badge-mod">+{item.curatedMeta.mod}</span>
            )}
            {item.curatedMeta?.priority === '优先' && (
              <span className="badge badge-priority">优先</span>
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
            <div className="ln-bar-wrap tabular" title={`米(单点) ${ricePercent}% / 面(LN) ${lnPercent}%`}>
              <span>LN {lnPercent}%</span>
              <div className="ln-bar">
                <div className="ln-bar-rice" style={{ width: `${ricePercent}%` }} />
                <div className="ln-bar-ln" style={{ width: `${lnPercent}%` }} />
              </div>
            </div>
          </div>
        )}

        {item.curatedMeta?.note && <div className="curated-note">{item.curatedMeta.note}</div>}

        {item.alphaMeta && (
          <div className="alpha-metrics tabular">
            <span>
              存活 <strong style={{ color: 'var(--emerald)' }}>{item.alphaMeta.passPercent.toFixed(0)}%</strong>
            </span>
            {item.alphaMeta.predictAccuracy !== undefined && (
              <span>
                预测 <strong>{item.alphaMeta.predictAccuracy.toFixed(1)}%</strong>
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
            备注：{annotation.note}
          </div>
        )}

        <div className="tags-row">
          {customTagObjects.map((tag) => (
            <span
              key={tag.id}
              className="tag-chip custom"
              style={{ backgroundColor: tag.color }}
            >
              {tag.name}
            </span>
          ))}
          {systemTags.map((tag) => (
            <span key={tag} className="tag-chip">
              {tag}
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
            title="管理自定义 Tag 与个人备注"
          >
            <Tag size={13} />
            Tag{customTagObjects.length > 0 ? ` (${customTagObjects.length})` : ''}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            title="在 osu! 官网打开"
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
                ? '排队中'
                : activeTask.status === 'importing'
                  ? '导入中'
                  : `${activeTask.progress}%`}
            </span>
          ) : (
            <>
              <Download size={13} />
              {item.owned ? '重新下载' : '下载'}
            </>
          )}
        </button>
      </div>
    </article>
  );
};

export const BeatmapTable: React.FC<{
  items: BeatmapSetItem[];
  selectedSids: Set<number>;
  onToggleSelect: (sid: number) => void;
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
  selectedSids,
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
  return (
    <div className="table-wrap">
      <table className="beatmap-table">
        <thead>
          <tr>
            <th style={{ width: 34 }} />
            <th style={{ width: 36 }} />
            <th>曲目 / 谱师</th>
            <th>难度分布 (悬停预览)</th>
            <th>BPM / 时长</th>
            <th>LN%</th>
            <th>标签</th>
            <th style={{ textAlign: 'right' }}>操作</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const diff = item.diffs[item.diffs.length - 1] ?? item.diffs[0];
            const selected = selectedSids.has(item.sid);
            const isPlaying = playingSid === item.sid;
            const ann = annotations[String(item.sid)];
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
            const lnPct = diff ? Math.round(diff.lnRatio * 100) : 0;

            return (
              <tr key={`${item.sid}-${item.curatedMeta?.mod ?? ''}-${diff?.bid ?? 0}`} className={selected ? 'selected' : ''}>
                <td>
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggleSelect(item.sid)}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title={isPlaying ? '停止试听' : '试听音频'}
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
                    {item.owned && <span className="badge badge-owned">已拥有</span>}
                    {item.curatedMeta?.priority === '优先' && (
                      <span className="badge badge-priority">优先</span>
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
                  {lnPct}%
                </td>
                <td>
                  <div className="tags-row">
                    {customTags.slice(0, 2).map((t) => (
                      <span
                        key={t.id}
                        className="tag-chip custom"
                        style={{ backgroundColor: t.color }}
                      >
                        {t.name}
                      </span>
                    ))}
                    {(item.curatedMeta?.tags ?? diff?.autoTags ?? []).slice(0, 3).map((t) => (
                      <span key={t} className="tag-chip">
                        {t}
                      </span>
                    ))}
                  </div>
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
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
                    {isDownloading ? `${activeTask.progress}%` : item.owned ? '重下' : '下载'}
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
