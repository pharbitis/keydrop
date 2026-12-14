import React from 'react';
import { FolderOpen, FolderSearch, RefreshCw } from 'lucide-react';
import type {
  AppSettings,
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
  onPickDownloadDir,
  onOpenSongsFolder,
  onOpenDownloadFolder,
  onExportTags,
  onImportTags,
}) => {
  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1 className="view-title">设置与目录</h1>
          <p className="view-desc">配置本地 osu! stable 目录、自动导入模式、镜像源偏好与并发速度</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="settings-card">
          <h3>osu! stable 本地曲库与导入模式</h3>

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
              <strong>默认 .osz 下载目录</strong>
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

          <div className="setting-row">
            <div className="setting-label">
              <strong>下载完成后导入方式</strong>
              <small>osu! stable 推荐「直接保存 .osz 到 Songs 根目录」，进入选歌界面或重开游戏即可自动导入且零加载报错</small>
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
