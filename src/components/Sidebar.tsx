import { useLocale } from '../i18n';
import React from 'react';
import {
  Compass,
  FolderSync,
  Import,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Tags,
} from 'lucide-react';
import type { LocalOsuStatus, ThemeMode } from '@shared/types';

export type NavTab = 'recommend' | 'explore' | 'tags' | 'import' | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  localStatus: LocalOsuStatus | null;
  taggedCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onRescanSongs: () => void;
  scanning: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  localStatus,
  taggedCount,
  theme,
  onToggleTheme,
  onToggleLanguage,
  onRescanSongs,
  scanning,
}) => {
  const { t, language } = useLocale();
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'recommend', label: t('吃分推荐', 'PP Farm'), icon: <Sparkles size={16} /> },
    { id: 'explore', label: t('全库检索', 'Explore'), icon: <Compass size={16} /> },
    {
      id: 'tags',
      label: t('个性化 Tag', 'My Tags'),
      icon: <Tags size={16} />,
      badge: taggedCount > 0 ? taggedCount : undefined,
    },
    { id: 'import', label: t('批量导入', 'Quick Import'), icon: <Import size={16} /> },
    { id: 'settings', label: t('设置与目录', 'Settings'), icon: <Settings size={16} /> },
  ];

  return (
    <aside className="sidebar">
      <div className="brand-header">
        <div className="brand-lanes" aria-hidden="true">
          <span className="brand-lane" />
          <span className="brand-lane" />
          <span className="brand-lane" />
          <span className="brand-lane" />
        </div>
        <div>
          <div className="brand-title">KEYDROP</div>
          <div className="brand-sub">{t('osu!mania 谱面下载器', 'osu!mania downloader')}</div>
        </div>
      </div>

      <nav className="nav-list">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && <span className="nav-badge tabular">{item.badge}</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="local-status-card">
          <div className="local-status-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
              <span className={`status-dot ${localStatus?.detected ? 'ok' : 'warn'}`} />
              {localStatus?.clientType === 'lazer'
                ? localStatus.lazerDetected
                  ? t('osu!lazer 已就绪', 'lazer ready')
                  : t('osu!lazer 模式', 'lazer mode')
                : localStatus?.detected
                  ? t('已连接 Songs', 'Songs connected')
                  : t('未配置 Songs', 'Songs not set')}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              title={t('重新扫描本地曲库', 'Rescan local library')}
              onClick={onRescanSongs}
              disabled={scanning}
            >
              <RefreshCw size={13} />
            </button>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }} className="tabular">
            {localStatus?.clientType === 'lazer'
              ? t(`已记录 ${localStatus.ownedCount.toLocaleString()} 套谱面用于去重`, `${localStatus.ownedCount.toLocaleString('en-US')} sets tracked`)
              : localStatus?.detected
                ? t(`本地已收录 ${localStatus.ownedCount.toLocaleString()} 套谱面`, `${localStatus.ownedCount.toLocaleString('en-US')} local sets`)
                : t('将默认保存 .osz 到下载目录', 'Files go to your download folder')}
          </div>
          {!localStatus?.detected && (
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginTop: 3, width: '100%' }}
              onClick={() => onSelectTab('settings')}
            >
              <FolderSync size={13} />
              {localStatus?.clientType === 'lazer' ? t('配置 osu!lazer', 'Set up lazer') : t('配置 osu! 目录', 'Set up osu!')}
            </button>
          )}
        </div>

        <div className="sidebar-bottom-actions">
          <button type="button" className="btn btn-sm" onClick={onToggleLanguage}
            lang={language === 'en' ? 'zh-CN' : 'en'}
            title={t('Switch to English', '切换到简体中文')}>
            {t('English', '中文')}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ flex: 1 }}
            onClick={onToggleTheme}
            title={t('切换浅色 / 深色模式', 'Switch light or dark theme')}
          >
            {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            {theme === 'dark' ? t('浅色模式', 'Light') : t('深色模式', 'Dark')}
          </button>
        </div>
      </div>
    </aside>
  );
};
