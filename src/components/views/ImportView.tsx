import React, { useMemo, useState } from 'react';
import { Download, Loader2, Sparkles } from 'lucide-react';
import { parseImportText } from '@shared/text-import-parser';
import type {
  BeatmapSetItem,
  BeatmapUserAnnotation,
  CustomTag,
  DownloadTask,
  ResolvedImportEntry,
} from '@shared/types';
import { BeatmapCard } from '../BeatmapCard';

interface ImportViewProps {
  ownedSet: Set<number>;
  selectedSids: Set<number>;
  onToggleSelect: (sid: number) => void;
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

const SAMPLE_TEXT = `https://osu.ppy.sh/beatmapsets/347650#mania/767046
https://osu.ppy.sh/b/689769
Triumph & Regret\t767046\t[4K] Regret\t5.48
Zettai Reido\t1092805\tGRAVITY\t5.51`;

export const ImportView: React.FC<ImportViewProps> = ({
  ownedSet,
  selectedSids,
  onToggleSelect,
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
  const [rawText, setRawText] = useState('');
  const [resolving, setResolving] = useState(false);
  const [entries, setEntries] = useState<ResolvedImportEntry[]>([]);

  const parsed = useMemo(() => parseImportText(rawText), [rawText]);

  const handleResolve = async () => {
    if (parsed.items.length === 0) return;
    setResolving(true);
    try {
      const res = await window.osuApi.search.resolveByIds(parsed.items);
      // Deduplicate resolved sets by sid
      const seenSid = new Set<number>();
      const deduped: ResolvedImportEntry[] = [];
      for (const e of res) {
        if (e.item) {
          if (seenSid.has(e.item.sid)) continue;
          seenSid.add(e.item.sid);
        }
        deduped.push(e);
      }
      setEntries(deduped);
    } finally {
      setResolving(false);
    }
  };

  const resolvedMaps: BeatmapSetItem[] = entries
    .filter((e): e is ResolvedImportEntry & { item: BeatmapSetItem } => Boolean(e.item))
    .map((e) => ({
      ...e.item,
      owned: ownedSet.has(e.item.sid) || e.item.owned,
    }));

  const failedEntries = entries.filter((e) => !e.item);
  const unownedMaps = resolvedMaps.filter((m) => !m.owned);

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1 className="view-title">粘贴批量导入</h1>
          <p className="view-desc">
            直接从腾讯文档练习表、QQ 群曲单、B站专栏或官网复制任意多行链接与难度 ID，自动解析去重并批量下载
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setRawText(SAMPLE_TEXT)}
        >
          填入示例格式
        </button>
      </div>

      <div className="filter-panel">
        <textarea
          className="textarea mono"
          rows={6}
          placeholder={`粘贴链接或表格行，例如：\nhttps://osu.ppy.sh/beatmapsets/347650#mania/767046\nhttps://osu.ppy.sh/b/689769\n724149\nZettai Reido\t1092805\tGRAVITY`}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
        />

        <div className="filter-row" style={{ justifyContent: 'space-between' }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
            实时识别：<strong>{parsed.items.length}</strong> 条有效 ID
            {parsed.duplicatesRemoved > 0 && ` · 自动去重 ${parsed.duplicatesRemoved} 条`}
            {parsed.ignoredLines > 0 && ` · 忽略纯文本 ${parsed.ignoredLines} 行`}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!rawText}
              onClick={() => {
                setRawText('');
                setEntries([]);
              }}
            >
              清空
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={resolving || parsed.items.length === 0}
              onClick={() => void handleResolve()}
            >
              {resolving ? <Loader2 size={14} /> : <Sparkles size={14} />}
              {resolving ? '正在反查谱面元数据...' : `解析 ${parsed.items.length} 条谱面`}
            </button>
          </div>
        </div>
      </div>

      {failedEntries.length > 0 && (
        <div className="banner warn">
          <span>
            有 {failedEntries.length} 条未能解析（非 mania 谱面或 ID 不存在）：
            {failedEntries
              .slice(0, 5)
              .map((f) => `${f.input.kind}:${f.input.id}`)
              .join('、')}
          </span>
        </div>
      )}

      {resolvedMaps.length > 0 && (
        <>
          <div className="toolbar-strip">
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
              成功解析 <strong>{resolvedMaps.length}</strong> 套谱面（未拥有{' '}
              <strong>{unownedMaps.length}</strong>）
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={unownedMaps.length === 0}
              onClick={() => onDownloadMany(unownedMaps)}
            >
              <Download size={13} />
              一键批量下载全部未拥有 ({unownedMaps.length})
            </button>
          </div>

          <div className="beatmap-grid">
            {resolvedMaps.map((item) => (
              <BeatmapCard
                key={item.sid}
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
        </>
      )}
    </div>
  );
};
