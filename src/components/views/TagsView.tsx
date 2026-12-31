import { useLocale } from '../../i18n';
import React, { useMemo, useState } from 'react';
import { Download, FolderDown, FolderUp, Plus, Trash2 } from 'lucide-react';
import type {
  BeatmapSetItem,
  DownloadTask,
  UserTagStore,
} from '@shared/types';
import { beatmapSelectionId, downloadSets } from '@shared/beatmap-selection';
import { PRESET_TAG_COLORS } from '../../utils/format';
import { BeatmapCard } from '../BeatmapCard';

interface TagsViewProps {
  tagStore: UserTagStore;
  ownedSet: Set<number>;
  selection: ReadonlyMap<string, BeatmapSetItem>;
  onToggleSelect: (item: BeatmapSetItem) => void;
  onCreateTag: (name: string, color: string) => Promise<void>;
  onDeleteTag: (id: string) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: () => Promise<void>;
  onDownloadOne: (item: BeatmapSetItem) => void;
  onDownloadMany: (items: BeatmapSetItem[]) => void;
  onOpenTagModal: (item: BeatmapSetItem) => void;
  onOpenExternal: (url: string) => void;
  playingSid: number | null;
  onTogglePreview: (sid: number, url: string) => void;
  taskBySid: Map<number, DownloadTask>;
}

export const TagsView: React.FC<TagsViewProps> = ({
  tagStore,
  ownedSet,
  selection,
  onToggleSelect,
  onCreateTag,
  onDeleteTag,
  onExportBackup,
  onImportBackup,
  onDownloadOne,
  onDownloadMany,
  onOpenTagModal,
  onOpenExternal,
  playingSid,
  onTogglePreview,
  taskBySid,
}) => {
  const { t, tagName } = useLocale();
  const [activeTagIds, setActiveTagIds] = useState<string[]>([]);
  const [matchMode, setMatchMode] = useState<'any' | 'all'>('any');
  const [hideOwned, setHideOwned] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_TAG_COLORS[0]);

  const toggleFilterTag = (id: string) => {
    setActiveTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const countByTag = useMemo(() => {
    const map = new Map<string, number>();
    for (const ann of Object.values(tagStore.annotations)) {
      for (const tid of ann.tagIds) {
        map.set(tid, (map.get(tid) ?? 0) + 1);
      }
    }
    return map;
  }, [tagStore.annotations]);

  const items: BeatmapSetItem[] = useMemo(() => {
    const list = Object.values(tagStore.annotations)
      .filter((ann) => {
        if (activeTagIds.length === 0) return true;
        if (matchMode === 'all') {
          return activeTagIds.every((id) => ann.tagIds.includes(id));
        }
        return activeTagIds.some((id) => ann.tagIds.includes(id));
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((ann): BeatmapSetItem => {
        const s = ann.snapshot;
        const primaryCat = s.patternCategories[0] ?? 'rice';
        return {
          sid: s.sid,
          practice: s.practice,
          savedSnapshot: s,
          title: s.title,
          artist: s.artist,
          creator: s.creator,
          status: s.status,
          bpm: s.bpm,
          playCount: 0,
          favouriteCount: 0,
          coverUrl: s.coverUrl,
          previewUrl: s.previewUrl,
          sourceTags: [],
          owned: ownedSet.has(s.sid),
          diffs: [
            {
              bid: s.practice?.bid ?? 0,
              sid: s.sid,
              version: s.practice?.version ?? '',
              mode: 'mania',
              keys: s.keys[0] ?? 4,
              stars: s.maxStars,
              bpm: s.bpm,
              lengthSec: 0,
              od: null,
              hp: null,
              circles: 0,
              sliders: 0,
              lnRatio: null,
              nps: 0,
              playcount: 0,
              passcount: 0,
              passRate: 0,
              patternCategory: primaryCat,
              autoTags: s.autoTags,
            },
          ],
        };
      });

    return hideOwned ? list.filter((i) => !i.owned) : list;
  }, [tagStore.annotations, activeTagIds, matchMode, hideOwned, ownedSet]);

  const unownedItems = downloadSets(items.filter((i) => !i.owned));

  const handleCreate = async () => {
    if (!newName.trim()) return;
    await onCreateTag(newName.trim(), newColor);
    setNewName('');
  };

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1 className="view-title">{t('个性化 Tag 与歌单', 'My Tags')}</h1>
          <p className="view-desc">
            {t('用自己的方式分类管理练图心愿单，离线可浏览，一键把指定 Tag 下的未拥有谱面全部下载', 'Organise practice lists, browse saved maps offline and download the sets you still need.')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => void onImportBackup()}>
            <FolderUp size={13} />
            {t('导入备份', 'Import backup')}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void onExportBackup()}>
            <FolderDown size={13} />
            {t('导出备份', 'Export backup')}
          </button>
        </div>
      </div>

      <div className="filter-panel">
        <div className="filter-row">
          <input
            className="input"
            style={{ width: 220 }}
            placeholder={t('新 Tag 名称，如「切力特训」', 'Tag name, e.g. Jumpstream practice')}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleCreate();
            }}
          />
          <div style={{ display: 'flex', gap: 5 }}>
            {PRESET_TAG_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewColor(c)}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 99,
                  background: c,
                  border: newColor === c ? '2px solid var(--text-primary)' : '2px solid transparent',
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            ))}
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCreate()}>
            <Plus size={13} />
            {t('新建 Tag', 'Create tag')}
          </button>
        </div>

        <div className="pill-bar">
          <button
            type="button"
            className={`pill ${activeTagIds.length === 0 ? 'active' : ''}`}
            onClick={() => setActiveTagIds([])}
          >
            {t('全部已打标 (', 'All tagged (')}{Object.keys(tagStore.annotations).length})
          </button>

          {tagStore.tags.map((tag) => {
            const active = activeTagIds.includes(tag.id);
            const cnt = countByTag.get(tag.id) ?? 0;
            return (
              <div key={tag.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                <button
                  type="button"
                  className="pill"
                  onClick={() => toggleFilterTag(tag.id)}
                  style={
                    active
                      ? {
                          backgroundColor: tag.color,
                          borderColor: tag.color,
                          color: '#fff',
                          fontWeight: 600,
                        }
                      : undefined
                  }
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 99,
                      background: active ? '#fff' : tag.color,
                    }}
                  />
                  {tagName(tag)}
                  <span className="tabular" style={{ opacity: 0.78 }}>
                    {cnt}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22 }}
                  title={t(`删除 Tag「${tagName(tag)}」`, `Delete tag “${tagName(tag)}”`)}
                  onClick={() => {
                    setActiveTagIds((prev) => prev.filter((id) => id !== tag.id));
                    void onDeleteTag(tag.id);
                  }}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="toolbar-strip">
        <div className="toolbar-left">
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
            {t('匹配', 'Matches')} <strong>{items.length}</strong> {t('条（未拥有曲包', '· Missing sets')} <strong>{unownedItems.length}</strong>{t('）', '')}
          </span>
          {activeTagIds.length > 1 && (
            <div className="seg-tabs">
              <button
                type="button"
                className={`seg-tab ${matchMode === 'any' ? 'active' : ''}`}
                onClick={() => setMatchMode('any')}
              >
                {t('并集 (任一匹配)', 'Match any')}
              </button>
              <button
                type="button"
                className={`seg-tab ${matchMode === 'all' ? 'active' : ''}`}
                onClick={() => setMatchMode('all')}
              >
                {t('交集 (全部满足)', 'Match all')}
              </button>
            </div>
          )}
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
            className="btn btn-primary btn-sm"
            disabled={unownedItems.length === 0}
            onClick={() => onDownloadMany(unownedItems)}
          >
            <Download size={13} />
            {t('批量下载当前 Tag 未拥有 (', 'Download missing (')}{unownedItems.length})
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          {t('还没有给谱面打上当前筛选的 Tag。去「吃分推荐」或「全库检索」点卡片左下角的「Tag」按钮试试！', 'No maps match these tags. Use the Tag button on a map in PP Farm or Explore to start a list.')}
        </div>
      ) : (
        <div className="beatmap-grid">
          {items.map((item) => (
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
              annotation={tagStore.annotations[beatmapSelectionId(item)]}
              allCustomTags={tagStore.tags}
              activeTask={taskBySid.get(item.sid)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
