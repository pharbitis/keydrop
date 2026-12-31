import { useLocale } from '../i18n';
import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FolderOpen,
  RotateCw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { ClientType, DownloadHistoryItem, DownloadTask } from '@shared/types';
import { formatBytes, formatSpeed } from '../utils/format';

interface DownloadDrawerProps {
  tasks: DownloadTask[];
  history: DownloadHistoryItem[];
  open: boolean;
  clientType: ClientType;
  onToggleOpen: () => void;
  onDrawerMouseEnter: () => void;
  onDrawerMouseLeave: () => void;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onRetryAllFailed: () => void;
  onClearCompleted: () => void;
  onOpenFolder: () => void;
  onOpenTaskPath: (targetPath: string) => void;
  onConfirmImport: (taskId: string) => void;
  onImportAllToLazer: (paths: string[]) => void;
}

const MIRROR_LABEL: Record<string, string> = {
  sayobot: 'Sayobot',
  osudirect: 'osu.direct',
  beatconnect: 'Beatconnect',
};

export const DownloadDrawer: React.FC<DownloadDrawerProps> = ({
  tasks,
  history,
  open,
  clientType,
  onToggleOpen,
  onDrawerMouseEnter,
  onDrawerMouseLeave,
  onCancel,
  onRetry,
  onRetryAllFailed,
  onClearCompleted,
  onOpenFolder,
  onOpenTaskPath,
  onConfirmImport,
  onImportAllToLazer,
}) => {
  const { t, message, language } = useLocale();
  const [tab, setTab] = useState<'queue' | 'history'>('queue');

  const activeTasks = tasks.filter(
    (t) =>
      t.status === 'queued' ||
      t.status === 'downloading' ||
      t.status === 'verifying' ||
      t.status === 'importing'
  );
  const failedCount = tasks.filter((t) => t.status === 'failed').length;
  const completedOszPaths = tasks
    .filter((t) => t.status === 'completed' && t.lazerState === 'saved' && t.targetPath)
    .map((t) => t.targetPath!);
  const totalSpeed = activeTasks.reduce((sum, t) => sum + (t.speedBytesPerSec || 0), 0);

  return (
    <>
      {open && (
        <div
          className="dl-drawer"
          onMouseEnter={onDrawerMouseEnter}
          onMouseLeave={onDrawerMouseLeave}
        >
          <div className="dl-drawer-header">
            <div className="seg-tabs">
              <button
                type="button"
                className={`seg-tab ${tab === 'queue' ? 'active' : ''}`}
                onClick={() => setTab('queue')}
              >
                {t('队列 (', 'Queue (')}{tasks.length})
              </button>
              <button
                type="button"
                className={`seg-tab ${tab === 'history' ? 'active' : ''}`}
                onClick={() => setTab('history')}
              >
                {t('历史 (', 'History (')}{history.length})
              </button>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                title={t('打开目标目录', 'Open destination folder')}
                onClick={onOpenFolder}
              >
                <FolderOpen size={14} />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                title={t('收起', 'Collapse')}
                onClick={onToggleOpen}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {tab === 'queue' && (
            <>
              {tasks.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    borderBottom: '1px solid var(--border-subtle)',
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span className="tabular">
                    {t('进行中', 'Active')} {activeTasks.length} {t('· 失败', '· Failed')} {failedCount}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {clientType === 'lazer' && completedOszPaths.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onImportAllToLazer(completedOszPaths)}
                      >
                        {t('导入 lazer (', 'Send to lazer (')}{completedOszPaths.length})
                      </button>
                    )}
                    {failedCount > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={onRetryAllFailed}
                      >
                        <RotateCw size={12} />
                        {t('重试失败', 'Retry failed')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={onClearCompleted}
                    >
                      <Trash2 size={12} />
                      {t('清理已完成', 'Clear completed')}
                    </button>
                  </div>
                </div>
              )}

              <div className="dl-list">
                {tasks.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-muted)', fontSize: 12.5 }}>
                    {t('下载队列为空，勾选谱面即可批量极速下载', 'Your queue is empty. Select beatmaps to download them together.')}
                  </div>
                ) : (
                  tasks.map((task) => {
                    const isActive =
                      task.status === 'queued' ||
                      task.status === 'downloading' ||
                      task.status === 'verifying';

                    return (
                      <div key={task.id} className="dl-item">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 12.5,
                                fontWeight: 600,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {task.title}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="tabular">
                              {task.mirror ? `${MIRROR_LABEL[task.mirror]} · ` : ''}
                              {task.status === 'queued' && t('等待队列...', 'Queued…')}
                              {task.status === 'downloading' &&
                                `${formatBytes(task.bytesReceived)}${
                                  task.totalBytes > 0 ? ` / ${formatBytes(task.totalBytes)}` : ''
                                } ${formatSpeed(task.speedBytesPerSec)}`}
                              {task.status === 'verifying' && t('校验 .osz 完整性...', 'Verifying .osz…')}
                              {task.status === 'importing' && (task.lazerState ? t('正在发送导入请求…', 'Sending import request…') : t('正在保存文件…', 'Saving file…'))}
                              {task.status === 'completed' && (task.lazerState === 'saved'
                                ? t('已保存 .osz · 待导入', 'Saved .osz · Ready to import')
                                : task.lazerState === 'sent'
                                  ? t('已发送 · 请在游戏内核实', 'Sent · Check in game')
                                  : task.lazerState === 'confirmed'
                                    ? t('已确认导入', 'Import confirmed')
                                    : task.targetPath?.toLowerCase().endsWith('.osz')
                                      ? t('已下载 .osz', 'Downloaded .osz')
                                      : t('已完成并解压（游戏内按 F5 刷新）', 'Extracted · Press F5 in game'))}
                              {task.status === 'cancelled' && t('已取消', 'Cancelled')}
                              {task.status === 'failed' && (task.error ? message(task.error) : t('下载失败', 'Download failed'))}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                            {isActive && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title={t('取消', 'Cancel')}
                                onClick={() => onCancel(task.id)}
                              >
                                <XCircle size={14} />
                              </button>
                            )}
                            {(task.status === 'failed' || task.status === 'cancelled') && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title={task.lazerState === 'failed' ? t('仅重试导入', 'Retry import only') : t('重试下载', 'Retry download')}
                                onClick={() => onRetry(task.id)}
                              >
                                <RotateCw size={14} />
                              </button>
                            )}
                            {clientType === 'lazer' && task.status === 'completed' &&
                              (task.lazerState === 'sent' || task.lazerState === 'saved') && (
                              <>
                                <button type="button" className="btn btn-sm"
                                  onClick={() => onImportAllToLazer([task.targetPath!])}>
                                  {task.lazerState === 'saved' ? t('导入', 'Send') : t('重发', 'Resend')}
                                </button>
                                <button type="button" className="btn btn-sm"
                                  title={t('已在游戏内确认导入，今后批量下载可跳过此曲包', 'Mark this set as imported after checking in game. Future batches can skip it.')}
                                  onClick={() => onConfirmImport(task.id)}>
                                  {t('确认已导入', 'Confirm import')}
                                </button>
                              </>
                            )}
                            {(task.status === 'completed' || task.lazerState === 'failed') && task.targetPath && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title={t('定位文件', 'Show file')}
                                onClick={() => onOpenTaskPath(task.targetPath!)}
                              >
                                <CheckCircle2 size={14} color="var(--emerald)" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="progress-track">
                          <div
                            className={`progress-fill ${
                              task.status === 'completed'
                                ? 'done'
                                : task.status === 'failed'
                                  ? 'err'
                                  : ''
                            }`}
                            style={{
                              width: `${
                                task.status === 'completed'
                                  ? 100
                                  : task.status === 'failed'
                                    ? 100
                                    : task.progress
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {tab === 'history' && (
            <div className="dl-list">
              {history.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-muted)', fontSize: 12.5 }}>
                  {t('暂无下载历史记录', 'No download history yet')}
                </div>
              ) : (
                history.slice(0, 60).map((h, i) => (
                  <div key={`${h.sid}-${h.timestamp}-${i}`} className="dl-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {h.title}
                      </span>
                      <span
                        className={`badge ${h.status === 'completed' ? 'badge-owned' : 'badge-mod'}`}
                      >
                        {h.lazerState === 'sent' ? t('已发送', 'Sent') : h.lazerState === 'saved' ? t('已保存', 'Saved') :
                          h.lazerState === 'failed' ? t('导入失败', 'Import failed') : h.status === 'completed' ? t('成功', 'Completed') : t('失败', 'Failed')}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="tabular">
                      {h.mirror ? MIRROR_LABEL[h.mirror] : '-'} · {formatBytes(h.sizeBytes)} ·{' '}
                      {new Date(h.timestamp).toLocaleString(language)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className={`dl-fab ${activeTasks.length > 0 ? 'active' : ''}`}
        onClick={onToggleOpen}
      >
        <Download size={15} color={activeTasks.length > 0 ? 'var(--accent)' : undefined} />
        <span className="tabular">
          {activeTasks.length > 0
            ? t(`下载中 (${activeTasks.length}) ${totalSpeed > 0 ? formatSpeed(totalSpeed) : ''}`, `Downloading (${activeTasks.length}) ${totalSpeed > 0 ? formatSpeed(totalSpeed) : ''}`)
            : t(`下载队列${tasks.length > 0 ? ` (${tasks.length})` : ''}`, `Downloads${tasks.length > 0 ? ` (${tasks.length})` : ''}`)}
        </span>
      </button>
    </>
  );
};
