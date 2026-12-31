import { useLocale } from '../i18n';
import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { BeatmapSetItem, BeatmapUserAnnotation, CustomTag } from '@shared/types';
import { PRESET_TAG_COLORS } from '../utils/format';
import { practiceTarget } from '@shared/beatmap-selection';

interface TagPopoverProps {
  item: BeatmapSetItem;
  allTags: CustomTag[];
  annotation?: BeatmapUserAnnotation;
  onClose: () => void;
  onSave: (sid: number, tagIds: string[], note: string) => Promise<void>;
  onCreateTag: (name: string, color: string) => Promise<void>;
}

export const TagPopover: React.FC<TagPopoverProps> = ({
  item,
  allTags,
  annotation,
  onClose,
  onSave,
  onCreateTag,
}) => {
  const { t, tagName } = useLocale();
  const [selectedIds, setSelectedIds] = useState<string[]>(annotation?.tagIds ?? []);
  const [note, setNote] = useState<string>(annotation?.note ?? '');
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_TAG_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const target = practiceTarget(item);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleQuickCreate = async () => {
    if (!newName.trim()) return;
    await onCreateTag(newName.trim(), newColor);
    setNewName('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(item.sid, selectedIds, note);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{t('编辑个性化 Tag', 'Edit tags')}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {item.artist} - {item.title}
              {target ? ` · ${target.version} · ${target.mod}` : t(' · 整个曲包', ' · Entire set')}
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" title={t('关闭', 'Close')} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 7 }}>
            {t('点击选择标签（可多选）', 'Choose one or more tags')}
          </div>
          <div className="pill-bar">
            {allTags.map((tag) => {
              const active = selectedIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  className="pill"
                  onClick={() => toggleId(tag.id)}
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
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder={t('新建自定义 Tag，如「交互练习」', 'New tag, e.g. Trill practice')}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleQuickCreate();
            }}
          />
          <div style={{ display: 'flex', gap: 3 }}>
            {PRESET_TAG_COLORS.slice(0, 5).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewColor(c)}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 99,
                  background: c,
                  border: newColor === c ? '2px solid var(--text-primary)' : '2px solid transparent',
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            ))}
          </div>
          <button type="button" className="btn btn-sm" onClick={() => void handleQuickCreate()}>
            <Plus size={13} />
          </button>
        </div>

        <div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 5 }}>
            {t('个人备注（可选）', 'Notes (optional)')}
          </div>
          <textarea
            className="textarea"
            rows={2}
            placeholder={t('例如：尾杀 200BPM 对切，稳住前面就能 +30PP', 'e.g. Save stamina for the 200 BPM ending')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn" onClick={onClose}>
            {t('取消', 'Cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {t('保存', 'Save')}
          </button>
        </div>
      </div>
    </div>
  );
};
