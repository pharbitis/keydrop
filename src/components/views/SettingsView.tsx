import React from 'react';
import { FolderOpen, FolderSearch, RefreshCw } from 'lucide-react';
import type {
  AppSettings,
  ClientType,
  ImportMode,
  LocalOsuStatus,
  MirrorId,
  PackageVariant,
} from '@shared/types';

interface SettingsViewProps {
  settings: AppSettings;
  localStatus: LocalOsuStatus | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onAutoDetectOsu: () => Promise<void>;
  onRescanSongs: () => Promise<void>;
  onPickSongsDir: () => Promise<void>;
  onPickLazerExe: () => Promise<void>;
  onPickDownloadDir: () => Promise<void>;
  onOpenSongsFolder: () => Promise<void>;
  onOpenDownloadFolder: () => Promise<void>;
  onExportTags: () => Promise<void>;
  onImportTags: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  localStatus,
  onUpdateSettings,
  onAutoDetectOsu,
  onRescanSongs,
  onPickSongsDir,
  onPickLazerExe,
  onPickDownloadDir,
  onOpenSongsFolder,
  onOpenDownloadFolder,
  onExportTags,
  onImportTags,
}) => {
  const handleSwitchClient = (nextClient: ClientType) => {
    if (nextClient === settings.clientType) return;
    if (nextClient === 'lazer') {
      void onUpdateSettings({
        clientType: 'lazer',
        importMode:
          settings.importMode === 'save_osz_to_dir'
            ? 'save_osz_to_dir'
            : 'lazer_auto_import',
      });
    } else {
      void onUpdateSettings({
        clientType: 'stable',
        importMode:
          settings.importMode === 'lazer_auto_import'
            ? 'save_osz_to_songs'
            : settings.importMode,
      });
    }
  };

  const usesDownloadDir =
    settings.clientType === 'lazer' ||
    settings.importMode === 'save_osz_to_dir' ||
    !settings.songsDir;

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1 className="view-title">设置与目录</h1>
          <p className="view-desc">
            支持 osu! stable（传统版）与 osu! lazer（新版）双模式切换、镜像容灾与个人数据备份
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="settings-card">
          <div className="setting-row">
            <div className="setting-label">
              <h3>osu! 客户端版本</h3>
              <small>根据你游玩的客户端版本自动适配本地去重与 .osz 导入流程</small>
            </div>
            <div className="seg-tabs">
              <button
                type="button"
                className={`seg-tab ${settings.clientType === 'stable' ? 'active' : ''}`}
                onClick={() => handleSwitchClient('stable')}
              >
                osu! stable（传统版）
              </button>
              <button
                type="button"
                className={`seg-tab ${settings.clientType === 'lazer' ? 'active' : ''}`}
                onClick={() => handleSwitchClient('lazer')}
              >
                osu! lazer（新版）
              </button>
            </div>
          </div>

          {settings.clientType === 'stable' ? (
            <>
              <div className="setting-row">
                <div className="setting-label">
                  <strong>Songs 目录（用于自动去重与一键导入）</strong>
                  <small className="mono">{settings.songsDir || '尚未设置'}</small>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => void onAutoDetectOsu()}>
                    <FolderSearch size={13} />
                    自动探测
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => void onPickSongsDir()}>
                    选择目录
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!settings.songsDir}
                    onClick={() => void onRescanSongs()}
                  >
                    <RefreshCw size={13} />
                    重新扫描 ({localStatus?.ownedCount ?? 0})
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    disabled={!settings.songsDir}
                    title="在资源管理器中打开 Songs"
                    onClick={() => void onOpenSongsFolder()}
                  >
                    <FolderOpen size={14} />
                  </button>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>下载完成后导入方式（stable）</strong>
                  <small>osu! stable 推荐「直接保存 .osz 到 Songs 根目录」，进入选歌界面或按 F5 即自动导入</small>
                </div>
                <select
                  className="select"
                  value={settings.importMode}
                  onChange={(e) =>
                    void onUpdateSettings({ importMode: e.target.value as ImportMode })
                  }
                >
                  <option value="save_osz_to_songs">直接下载 .osz 到 Songs 根目录（osu! stable 推荐）</option>
                  <option value="save_osz_to_dir">仅保存 .osz 到下载目录（手动拖入游戏）</option>
                  <option value="extract_to_songs">手动解压文件夹到 Songs（需游戏内按 F5 重建索引）</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="banner info" style={{ marginBottom: 0 }}>
                <span>
                  osu!lazer 使用 Realm 哈希库存储谱面，不支持直接丢入文件夹；KEYDROP 会将 `.osz` 下载至下方目录，并可自动逐个唤起 osu!lazer 导入，或在下载队列中一键批量导入 / 打开文件夹拖入游戏窗口。
                </span>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>osu!lazer 可执行文件（osu!.exe）</strong>
                  <small className="mono">
                    {settings.lazerExePath || '未指定（将尝试使用系统 .osz 文件关联自动打开）'}
                  </small>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => void onAutoDetectOsu()}>
                    <FolderSearch size={13} />
                    自动探测 lazer
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => void onPickLazerExe()}>
                    选择 osu!.exe
                  </button>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>下载完成后导入方式（lazer）</strong>
                  <small>自动唤起会按 0.45 秒间隔逐一交给 osu!lazer 导入，避免并发拉起拥堵</small>
                </div>
                <select
                  className="select"
                  value={
                    settings.importMode === 'save_osz_to_dir'
                      ? 'save_osz_to_dir'
                      : 'lazer_auto_import'
                  }
                  onChange={(e) =>
                    void onUpdateSettings({ importMode: e.target.value as ImportMode })
                  }
                >
                  <option value="lazer_auto_import">下载后自动唤起 osu!lazer 导入（推荐）</option>
                  <option value="save_osz_to_dir">仅保存 .osz 到下载目录（拖入游戏窗口或队列一键导入）</option>
                </select>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>lazer 已追踪下载/导入记录</strong>
                  <small className="tabular">
                    当前已记录 {localStatus?.ownedCount ?? 0} 套谱面用于批量去重（结合下载目录中的 .osz）
                  </small>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => void onRescanSongs()}>
                    <RefreshCw size={13} />
                    重新扫描
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={settings.lazerImportedSids.length === 0}
                    onClick={() => void onUpdateSettings({ lazerImportedSids: [] })}
                  >
                    清空历史记录
                  </button>
                </div>
              </div>
            </>
          )}

          {usesDownloadDir && (
            <div className="setting-row">
              <div className="setting-label">
                <strong>
                  {settings.clientType === 'lazer'
                    ? '.osz 下载与导入目录（lazer）'
                    : '自定义 .osz 下载目录'}
                </strong>
                <small className="mono">{settings.downloadDir}</small>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-sm" onClick={() => void onPickDownloadDir()}>
                  更改目录
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  title="打开下载目录"
                  onClick={() => void onOpenDownloadFolder()}
                >
                  <FolderOpen size={14} />
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="settings-card">
          <h3>下载引擎与镜像容灾</h3>

          <div className="setting-row">
            <div className="setting-label">
              <strong>首选下载镜像源</strong>
              <small>单源超时或限流时自动在 Sayobot / osu.direct / Beatconnect 间无缝切换</small>
            </div>
            <select
              className="select"
              value={settings.preferredMirror}
              onChange={(e) =>
                void onUpdateSettings({ preferredMirror: e.target.value as MirrorId })
              }
            >
              <option value="sayobot">Sayobot（小夜镜像，国内最快）</option>
              <option value="osudirect">osu.direct（全球 CDN）</option>
              <option value="beatconnect">Beatconnect（海外稳定备用）</option>
            </select>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>谱面包体积偏好</strong>
              <small>mania 玩家通常关闭背景视频，选「无视频」可节省 60%+ 流量与硬盘空间</small>
            </div>
            <select
              className="select"
              value={settings.packageVariant}
              onChange={(e) =>
                void onUpdateSettings({ packageVariant: e.target.value as PackageVariant })
              }
            >
              <option value="novideo">无视频（推荐）</option>
              <option value="full">完整包（含背景视频）</option>
              <option value="mini">极简包（无视频/无故事板，仅 Sayobot 支持）</option>
            </select>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>最大并发下载数</strong>
              <small>同时下载的谱面任务数（1–5），默认 3 兼顾速度与镜像站友好度</small>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="range"
                min={1}
                max={5}
                value={settings.concurrency}
                onChange={(e) => void onUpdateSettings({ concurrency: Number(e.target.value) })}
              />
              <span className="badge badge-neutral tabular">{settings.concurrency} 并发</span>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>批量下载时自动跳过本地已拥有谱面</strong>
              <small>避免重复下歌与覆盖已有本地目录</small>
            </div>
            <input
              type="checkbox"
              checked={settings.skipOwnedOnBatch}
              onChange={(e) => void onUpdateSettings({ skipOwnedOnBatch: e.target.checked })}
            />
          </div>
        </section>

        <section className="settings-card">
          <h3>界面与个人数据备份</h3>

          <div className="setting-row">
            <div className="setting-label">
              <strong>默认全库检索键数</strong>
              <small>打开「全库检索」时默认锁定的 mania 键数</small>
            </div>
            <select
              className="select"
              value={settings.defaultKeyCount === null ? 'all' : String(settings.defaultKeyCount)}
              onChange={(e) =>
                void onUpdateSettings({
                  defaultKeyCount: e.target.value === 'all' ? null : Number(e.target.value),
                })
              }
            >
              <option value="4">4K（默认）</option>
              <option value="7">7K</option>
              <option value="all">全部键数</option>
            </select>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>个性化 Tag 与歌单备份</strong>
              <small>导出或导入 JSON 备份，换电脑也不丢自定义分类和备注</small>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => void onImportTags()}>
                导入 JSON 备份
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void onExportTags()}>
                导出 JSON 备份
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
