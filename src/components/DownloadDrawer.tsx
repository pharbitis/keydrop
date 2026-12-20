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
  onImportAllToLazer,
}) => {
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
    .filter((t) => t.status === 'completed' && t.targetPath?.toLowerCase().endsWith('.osz'))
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
                队列 ({tasks.length})
              </button>
              <button
                type="button"
                className={`seg-tab ${tab === 'history' ? 'active' : ''}`}
                onClick={() => setTab('history')}
              >
                历史 ({history.length})
              </button>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                title="打开目标目录"
                onClick={onOpenFolder}
              >
                <FolderOpen size={14} />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                title="收起"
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
                    进行中 {activeTasks.length} · 失败 {failedCount}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {clientType === 'lazer' && completedOszPaths.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onImportAllToLazer(completedOszPaths)}
                      >
                        导入 lazer ({completedOszPaths.length})
                      </button>
                    )}
                    {failedCount > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={onRetryAllFailed}
                      >
                        <RotateCw size={12} />
                        重试失败
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={onClearCompleted}
                    >
                      <Trash2 size={12} />
                      清理已完成
                    </button>
                  </div>
                </div>
              )}

              <div className="dl-list">
                {tasks.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-muted)', fontSize: 12.5 }}>
                    下载队列为空，勾选谱面即可批量极速下载
                  </div>
                ) : (
                  tasks.map((task) => {
                    const isActive =
                      task.status === 'queued' ||
                      task.status === 'downloading' ||
                      task.status === 'verifying' ||
                      task.status === 'importing';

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
                              {task.status === 'queued' && '等待队列...'}
                              {task.status === 'downloading' &&
                                `${formatBytes(task.bytesReceived)}${
                                  task.totalBytes > 0 ? ` / ${formatBytes(task.totalBytes)}` : ''
                                } ${formatSpeed(task.speedBytesPerSec)}`}
                              {task.status === 'verifying' && '校验 .osz 完整性...'}
                              {task.status === 'importing' && '正在导入本地目录...'}
                              {task.status === 'completed' &&
                                (clientType === 'lazer'
                                  ? '已下载 .osz（已唤起或可点上方导入 osu!lazer）'
                                  : task.targetPath?.toLowerCase().endsWith('.osz')
                                    ? '已下载 .osz（进入选歌界面或按 F5 自动导入）'
                                    : '已完成并解压（游戏内按 F5 刷新）')}
                              {task.status === 'cancelled' && '已取消'}
                              {task.status === 'failed' && (task.error || '下载失败')}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                            {isActive && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title="取消"
                                onClick={() => onCancel(task.id)}
                              >
                                <XCircle size={14} />
                              </button>
                            )}
                            {(task.status === 'failed' || task.status === 'cancelled') && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title="重试"
                                onClick={() => onRetry(task.id)}
                              >
                                <RotateCw size={14} />
                              </button>
                            )}
                            {task.status === 'completed' && task.targetPath && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                title="定位文件"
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
                  暂无下载历史记录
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
                        {h.status === 'completed' ? '成功' : '失败'}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="tabular">
                      {h.mirror ? MIRROR_LABEL[h.mirror] : '-'} · {formatBytes(h.sizeBytes)} ·{' '}
                      {new Date(h.timestamp).toLocaleString()}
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
            ? `下载中 (${activeTasks.length}) ${totalSpeed > 0 ? formatSpeed(totalSpeed) : ''}`
            : `下载队列${tasks.length > 0 ? ` (${tasks.length})` : ''}`}
        </span>
      </button>
    </>
  );
};
