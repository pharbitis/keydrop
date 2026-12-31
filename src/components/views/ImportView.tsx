import { useLocale } from '../../i18n';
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
import { beatmapSelectionId, downloadSets } from '@shared/beatmap-selection';
import { BeatmapCard } from '../BeatmapCard';

interface ImportViewProps {
  ownedSet: Set<number>;
  selection: ReadonlyMap<string, BeatmapSetItem>;
  onToggleSelect: (item: BeatmapSetItem) => void;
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
  selection,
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
  const { t, message } = useLocale();
  const [rawText, setRawText] = useState('');
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<ResolvedImportEntry[]>([]);

  const parsed = useMemo(() => parseImportText(rawText), [rawText]);

  const handleResolve = async () => {
    if (parsed.items.length === 0) return;
    setResolving(true);
    setError(null);
    try {
      const res = await window.osuApi.search.resolveByIds(parsed.items);
      setEntries(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : '谱面解析失败，请稍后重试');
    } finally {
      setResolving(false);
    }
  };

  const resolvedMaps: BeatmapSetItem[] = entries
    .filter((e): e is ResolvedImportEntry & { item: BeatmapSetItem } => Boolean(e.item))
    .map((e) => ({
      ...e.item,
      owned: ownedSet.has(e.item.sid),
    }));

  const failedEntries = entries.filter((e) => !e.item);
  const unownedMaps = downloadSets(resolvedMaps.filter((m) => !m.owned));

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1 className="view-title">{t('粘贴批量导入', 'Quick Import')}</h1>
          <p className="view-desc">
            {t('直接从腾讯文档练习表、QQ 群曲单、B站专栏或官网复制任意多行链接与难度 ID，自动解析去重并批量下载', 'Paste beatmap links, difficulty IDs or spreadsheet rows. KEYDROP removes duplicates before downloading.')}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          disabled={resolving}
          onClick={() => setRawText(SAMPLE_TEXT)}
        >
          {t('填入示例格式', 'Show example')}
        </button>
      </div>

      <div className="filter-panel">
        <textarea
          className="textarea mono"
          rows={6}
          disabled={resolving}
          placeholder={t('粘贴链接或表格行，例如：', 'Paste links or spreadsheet rows, e.g.') + '\nhttps://osu.ppy.sh/beatmapsets/347650#mania/767046\nhttps://osu.ppy.sh/b/689769\n724149\nZettai Reido\t1092805\tGRAVITY'}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
        />

        <div className="filter-row" style={{ justifyContent: 'space-between' }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
            {t('实时识别：', 'Detected: ')}<strong>{parsed.items.length}</strong> {t('条有效 ID', 'valid IDs')}
            {parsed.duplicatesRemoved > 0 && t(` · 自动去重 ${parsed.duplicatesRemoved} 条`, ` · Duplicates removed: ${parsed.duplicatesRemoved}`)}
            {parsed.ignoredLines > 0 && t(` · 忽略纯文本 ${parsed.ignoredLines} 行`, ` · Lines ignored: ${parsed.ignoredLines}`)}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={resolving || !rawText}
              onClick={() => {
                setRawText('');
                setEntries([]);
                setError(null);
              }}
            >
              {t('清空', 'Clear')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={resolving || parsed.items.length === 0}
              onClick={() => void handleResolve()}
            >
              {resolving ? <Loader2 size={14} /> : <Sparkles size={14} />}
              {resolving ? t('正在反查谱面元数据...', 'Looking up beatmaps…') : t(`解析 ${parsed.items.length} 条谱面`, `Look up IDs (${parsed.items.length})`)}
            </button>
          </div>
        </div>
      </div>

      {error && <div className="banner warn" role="alert">{message(error)}</div>}
      {failedEntries.length > 0 && (
        <div className="banner warn">
          <span>
            {t(`有 ${failedEntries.length} 条未能解析（非 mania 谱面或 ID 不存在）：`, `Could not resolve ${failedEntries.length} IDs (missing or not mania): `)}
            {failedEntries
              .slice(0, 5)
              .map((f) => `${f.input.kind}:${f.input.id}`)
              .join(t('、', ', '))}
          </span>
        </div>
      )}

      {resolvedMaps.length > 0 && (
        <>
          <div className="toolbar-strip">
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
              {t('成功解析', 'Resolved')} <strong>{resolvedMaps.length}</strong> {t('条 ·', 'entries ·')} {downloadSets(resolvedMaps).length} {t('个曲包（未拥有', 'sets · Missing')} <strong>{unownedMaps.length}</strong>{t('）', '')}
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={unownedMaps.length === 0}
              onClick={() => onDownloadMany(unownedMaps)}
            >
              <Download size={13} />
              {t('一键批量下载全部未拥有 (', 'Download missing (')}{unownedMaps.length})
            </button>
          </div>

          <div className="beatmap-grid">
            {resolvedMaps.map((item) => (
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
        </>
      )}
    </div>
  );
};
