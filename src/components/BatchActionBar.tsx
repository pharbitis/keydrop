import { useLocale } from '../i18n';
import React, { useState } from 'react';
import { Download, Tag, X } from 'lucide-react';
import type { CustomTag } from '@shared/types';

interface BatchActionBarProps {
  selectedCount: number;
  setCount: number;
  unownedSelectedCount: number;
  customTags: CustomTag[];
  onBatchDownload: () => void;
  onBatchAddTag: (tagId: string) => void;
  onClearSelection: () => void;
}

export const BatchActionBar: React.FC<BatchActionBarProps> = ({
  selectedCount,
  setCount,
  unownedSelectedCount,
  customTags,
  onBatchDownload,
  onBatchAddTag,
  onClearSelection,
}) => {
  const { t, tagName } = useLocale();
  const [showTags, setShowTags] = useState(false);

  if (selectedCount === 0) return null;

  return (
    <div className="batch-bar">
      <span style={{ fontSize: 12.5, fontWeight: 600 }} className="tabular">
        {t(`已选 ${selectedCount} 条 · ${setCount} 个曲包`, `${selectedCount} selected · ${setCount} sets`)}
        {unownedSelectedCount < setCount && (
          <span style={{ opacity: 0.72, fontWeight: 400 }}>
            {t(`（未拥有 ${unownedSelectedCount}）`, ` (${unownedSelectedCount} missing)`)}
          </span>
        )}
      </span>

      <div style={{ position: 'relative' }}>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setShowTags((v) => !v)}
        >
          <Tag size={13} />
          {t('批量打 Tag', 'Tag selected')}
        </button>

        {showTags && (
          <div
            style={{
              position: 'absolute',
              bottom: '120%',
              left: 0,
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              padding: 8,
              minWidth: 180,
              boxShadow: 'var(--shadow-lg)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {customTags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  onBatchAddTag(tag.id);
                  setShowTags(false);
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 99,
                    background: tag.color,
                  }}
                />
                {tagName(tag)}
              </button>
            ))}
          </div>
        )}
      </div>

      <button type="button" className="btn btn-primary btn-sm" onClick={onBatchDownload}>
        <Download size={13} />
        {t('批量下载', 'Download')}
      </button>

      <button
        type="button"
        className="btn btn-ghost btn-icon"
        style={{ color: 'inherit' }}
        onClick={onClearSelection}
        title={t('清空选择', 'Clear selection')}
      >
        <X size={14} />
      </button>
    </div>
  );
};
