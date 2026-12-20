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
  onRescanSongs,
  scanning,
}) => {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'recommend', label: '吃分推荐', icon: <Sparkles size={16} /> },
    { id: 'explore', label: '全库检索', icon: <Compass size={16} /> },
    {
      id: 'tags',
      label: '个性化 Tag',
      icon: <Tags size={16} />,
      badge: taggedCount > 0 ? taggedCount : undefined,
    },
    { id: 'import', label: '批量导入', icon: <Import size={16} /> },
    { id: 'settings', label: '设置与目录', icon: <Settings size={16} /> },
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
          <div className="brand-sub">osu!mania 谱面下载器</div>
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
                  ? 'osu!lazer 已就绪'
                  : 'osu!lazer 模式'
                : localStatus?.detected
                  ? '已连接 Songs'
                  : '未配置 Songs'}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              title="重新扫描本地曲库"
              onClick={onRescanSongs}
              disabled={scanning}
            >
              <RefreshCw size={13} />
            </button>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }} className="tabular">
            {localStatus?.clientType === 'lazer'
              ? `已追踪 ${localStatus.ownedCount.toLocaleString()} 套下载/导入谱面`
              : localStatus?.detected
                ? `本地已收录 ${localStatus.ownedCount.toLocaleString()} 套谱面`
                : '将默认保存 .osz 到下载目录'}
          </div>
          {!localStatus?.detected && (
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginTop: 3, width: '100%' }}
              onClick={() => onSelectTab('settings')}
            >
              <FolderSync size={13} />
              {localStatus?.clientType === 'lazer' ? '配置 osu!lazer' : '配置 osu! 目录'}
            </button>
          )}
        </div>

        <div className="sidebar-bottom-actions">
          <button
            type="button"
            className="btn btn-sm"
            style={{ flex: 1 }}
            onClick={onToggleTheme}
            title="切换浅色 / 深色模式"
          >
            {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            {theme === 'dark' ? '浅色模式' : '深色模式'}
          </button>
        </div>
      </div>
    </aside>
  );
};
