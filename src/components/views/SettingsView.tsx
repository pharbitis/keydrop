import { useLocale } from '../../i18n';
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
  const { t } = useLocale();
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
          <h1 className="view-title">{t('设置与目录', 'Settings')}</h1>
          <p className="view-desc">
            {t('支持 osu! stable（传统版）与 osu! lazer（新版）双模式切换、镜像容灾与个人数据备份', 'Choose your osu! client, configure downloads and back up your tags.')}
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="settings-card">
          <div className="setting-row">
            <div className="setting-label">
              <h3>{t('osu! 客户端版本', 'osu! client')}</h3>
              <small>{t('根据你游玩的客户端版本自动适配本地去重与 .osz 导入流程', 'The client determines how KEYDROP imports maps and detects duplicates.')}</small>
            </div>
            <div className="seg-tabs">
              <button
                type="button"
                className={`seg-tab ${settings.clientType === 'stable' ? 'active' : ''}`}
                onClick={() => handleSwitchClient('stable')}
              >
                {t('osu! stable（传统版）', 'osu! stable')}
              </button>
              <button
                type="button"
                className={`seg-tab ${settings.clientType === 'lazer' ? 'active' : ''}`}
                onClick={() => handleSwitchClient('lazer')}
              >
                {t('osu! lazer（新版）', 'osu! lazer')}
              </button>
            </div>
          </div>

          {settings.clientType === 'stable' ? (
            <>
              <div className="setting-row">
                <div className="setting-label">
                  <strong>{t('Songs 目录（用于自动去重与一键导入）', 'Songs folder')}</strong>
                  <small className="mono">{settings.songsDir || t('尚未设置', 'Not set')}</small>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => void onAutoDetectOsu()}>
                    <FolderSearch size={13} />
                    {t('自动探测', 'Detect')}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => void onPickSongsDir()}>
                    {t('选择目录', 'Browse')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!settings.songsDir}
                    onClick={() => void onRescanSongs()}
                  >
                    <RefreshCw size={13} />
                    {t('重新扫描 (', 'Rescan (')}{localStatus?.ownedCount ?? 0})
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    disabled={!settings.songsDir}
                    title={t('在资源管理器中打开 Songs', 'Open Songs in Explorer')}
                    onClick={() => void onOpenSongsFolder()}
                  >
                    <FolderOpen size={14} />
                  </button>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>{t('下载完成后导入方式（stable）', 'Import method (stable)')}</strong>
                  <small>{t('osu! stable 推荐「直接保存 .osz 到 Songs 根目录」，进入选歌界面或按 F5 即自动导入', 'Save .osz files to Songs. Open song selection or press F5 to import them.')}</small>
                </div>
                <select
                  className="select"
                  value={settings.importMode}
                  onChange={(e) =>
                    void onUpdateSettings({ importMode: e.target.value as ImportMode })
                  }
                >
                  <option value="save_osz_to_songs">{t('直接下载 .osz 到 Songs 根目录（osu! stable 推荐）', 'Save .osz to Songs (recommended)')}</option>
                  <option value="save_osz_to_dir">{t('仅保存 .osz 到下载目录（手动拖入游戏）', 'Save .osz to downloads for manual import')}</option>
                  <option value="extract_to_songs">{t('手动解压文件夹到 Songs（需游戏内按 F5 重建索引）', 'Extract to Songs (press F5 in game)')}</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="banner info" style={{ marginBottom: 0 }}>
                <span>
                  {t('osu!lazer 使用 Realm 哈希库存储谱面，不支持直接丢入文件夹；KEYDROP 会将 `.osz` 下载至下方目录，并可自动逐个唤起 osu!lazer 导入，或在下载队列中一键批量导入 / 打开文件夹拖入游戏窗口。', 'osu!lazer stores beatmaps in a managed library. KEYDROP saves .osz files to the folder below. Send them to lazer automatically, send a batch from the queue or drag files into the game.')}
                </span>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>{t('osu!lazer 可执行文件（osu!.exe）', 'osu!lazer executable (osu!.exe)')}</strong>
                  <small className="mono">
                    {settings.lazerExePath || t('未指定（将尝试使用系统 .osz 文件关联自动打开）', 'Not set. KEYDROP will try the default .osz app.')}
                  </small>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => void onAutoDetectOsu()}>
                    <FolderSearch size={13} />
                    {t('自动探测 lazer', 'Detect lazer')}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => void onPickLazerExe()}>
                    {t('选择 osu!.exe', 'Select osu!.exe')}
                  </button>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>{t('下载完成后导入方式（lazer）', 'Import method (lazer)')}</strong>
                  <small>{t('自动唤起会按 0.45 秒间隔逐一交给 osu!lazer 导入，避免并发拉起拥堵', 'Automatic import sends files to osu!lazer at 450 ms intervals.')}</small>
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
                  <option value="lazer_auto_import">{t('下载后自动唤起 osu!lazer 导入（推荐）', 'Send to osu!lazer automatically (recommended)')}</option>
                  <option value="save_osz_to_dir">{t('仅保存 .osz 到下载目录（拖入游戏窗口或队列一键导入）', 'Save .osz only (send later or drag into game)')}</option>
                </select>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>{t('lazer 去重记录', 'lazer import history')}</strong>
                  <small className="tabular">
                    {t(`共 ${localStatus?.ownedCount ?? 0} 套。新下载的谱面需在队列确认导入后才会去重。旧版记录可手动清空。`, `Tracking ${localStatus?.ownedCount ?? 0} sets. Confirm new imports in the queue to skip them in future batches. You can clear older records.`)}
                  </small>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => void onRescanSongs()}>
                    <RefreshCw size={13} />
                    {t('重新扫描', 'Rescan')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!localStatus?.ownedCount}
                    onClick={() => void onUpdateSettings({ lazerImportedSids: [] })}
                  >
                    {t('清空历史记录', 'Clear history')}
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
                    ? t('.osz 下载与导入目录（lazer）', 'lazer download folder')
                    : t('自定义 .osz 下载目录', 'Custom .osz download folder')}
                </strong>
                <small className="mono">{settings.downloadDir}</small>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-sm" onClick={() => void onPickDownloadDir()}>
                  {t('更改目录', 'Change folder')}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  title={t('打开下载目录', 'Open downloads')}
                  onClick={() => void onOpenDownloadFolder()}
                >
                  <FolderOpen size={14} />
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="settings-card">
          <h3>{t('下载引擎与镜像容灾', 'Download settings')}</h3>

          <div className="setting-row">
            <div className="setting-label">
              <strong>{t('首选下载镜像源', 'Preferred mirror')}</strong>
              <small>{t('单源超时或限流时自动在 Sayobot / osu.direct / Beatconnect 间无缝切换', 'KEYDROP switches between Sayobot, osu.direct and Beatconnect if a mirror times out or limits requests.')}</small>
            </div>
            <select
              className="select"
              value={settings.preferredMirror}
              onChange={(e) =>
                void onUpdateSettings({ preferredMirror: e.target.value as MirrorId })
              }
            >
              <option value="sayobot">{t('Sayobot（小夜镜像，国内最快）', 'Sayobot (China)')}</option>
              <option value="osudirect">{t('osu.direct（全球 CDN）', 'osu.direct (global CDN)')}</option>
              <option value="beatconnect">{t('Beatconnect（海外稳定备用）', 'Beatconnect (backup)')}</option>
            </select>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>{t('谱面包体积偏好', 'Package size')}</strong>
              <small>{t('mania 玩家通常关闭背景视频，选「无视频」可节省 60%+ 流量与硬盘空间', 'Skip background videos to save bandwidth and disk space.')}</small>
            </div>
            <select
              className="select"
              value={settings.packageVariant}
              onChange={(e) =>
                void onUpdateSettings({ packageVariant: e.target.value as PackageVariant })
              }
            >
              <option value="novideo">{t('无视频（推荐）', 'No video (recommended)')}</option>
              <option value="full">{t('完整包（含背景视频）', 'Full (includes videos)')}</option>
              <option value="mini">{t('极简包（无视频/无故事板，仅 Sayobot 支持）', 'Minimal (no video or storyboard, Sayobot only)')}</option>
            </select>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>{t('最大并发下载数', 'Simultaneous downloads')}</strong>
              <small>{t('同时下载的谱面任务数（1–5），默认 3 兼顾速度与镜像站友好度', 'Choose 1–5 concurrent downloads. The default is 3.')}</small>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="range"
                min={1}
                max={5}
                value={settings.concurrency}
                onChange={(e) => void onUpdateSettings({ concurrency: Number(e.target.value) })}
              />
              <span className="badge badge-neutral tabular">{settings.concurrency} {t('并发', 'at once')}</span>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>{t('批量下载时自动跳过本地已拥有谱面', 'Skip owned sets in batches')}</strong>
              <small>{t('避免重复下歌与覆盖已有本地目录', 'Avoid downloading duplicates or overwriting local folders.')}</small>
            </div>
            <input
              type="checkbox"
              checked={settings.skipOwnedOnBatch}
              onChange={(e) => void onUpdateSettings({ skipOwnedOnBatch: e.target.checked })}
            />
          </div>
        </section>

        <section className="settings-card">
          <h3>{t('界面与个人数据备份', 'Interface and backups')}</h3>

          <div className="setting-row">
            <div className="setting-label">
              <strong>{t('默认全库检索键数', 'Default key count')}</strong>
              <small>{t('打开「全库检索」时默认锁定的 mania 键数', 'Initial key filter for Explore.')}</small>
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
              <option value="4">{t('4K（默认）', '4K (default)')}</option>
              <option value="7">7K</option>
              <option value="all">{t('全部键数', 'All keys')}</option>
            </select>
          </div>

          <div className="setting-row">
            <div className="setting-label">
              <strong>{t('个性化 Tag 与歌单备份', 'Tags and playlists')}</strong>
              <small>{t('导出或导入 JSON 备份，换电脑也不丢自定义分类和备注', 'Transfer your tags and notes between computers with a JSON backup.')}</small>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => void onImportTags()}>
                {t('导入 JSON 备份', 'Import JSON')}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void onExportTags()}>
                {t('导出 JSON 备份', 'Export JSON')}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
