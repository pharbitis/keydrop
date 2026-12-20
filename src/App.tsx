import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AlphaOsuUserMeta,
  AppSettings,
  BeatmapSetItem,
  DownloadHistoryItem,
  DownloadTask,
  LocalOsuStatus,
  UserTagStore,
} from '@shared/types';
import { BatchActionBar } from './components/BatchActionBar';
import { DownloadDrawer } from './components/DownloadDrawer';
import { type NavTab, Sidebar } from './components/Sidebar';
import { TagPopover } from './components/TagPopover';
import { ExploreView } from './components/views/ExploreView';
import { ImportView } from './components/views/ImportView';
import { RecommendView } from './components/views/RecommendView';
import { SettingsView } from './components/views/SettingsView';
import { TagsView } from './components/views/TagsView';
import { useAudioPreview } from './hooks/useAudioPreview';
import { buildTagSnapshot } from './utils/format';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('recommend');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [localStatus, setLocalStatus] = useState<LocalOsuStatus | null>(null);
  const [scanning, setScanning] = useState(false);

  const [curatedItems, setCuratedItems] = useState<BeatmapSetItem[]>([]);
  const [tagStore, setTagStore] = useState<UserTagStore>({
    version: 1,
    tags: [],
    annotations: {},
  });

  // AlphaOsu state
  const [alphaUsernameInput, setAlphaUsernameInput] = useState('');
  const [alphaUser, setAlphaUser] = useState<AlphaOsuUserMeta | null>(null);
  const [alphaItems, setAlphaItems] = useState<BeatmapSetItem[]>([]);
  const [alphaTotal, setAlphaTotal] = useState(0);
  const [alphaPage, setAlphaPage] = useState(1);
  const [alphaLoading, setAlphaLoading] = useState(false);
  const [alphaMessage, setAlphaMessage] = useState<string | null>(null);

  // Download state
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [history, setHistory] = useState<DownloadHistoryItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerPinnedRef = useRef(false);
  const drawerAutoHideRef = useRef<number | null>(null);

  const clearDrawerAutoHide = useCallback(() => {
    if (drawerAutoHideRef.current) {
      window.clearTimeout(drawerAutoHideRef.current);
      drawerAutoHideRef.current = null;
    }
  }, []);

  const flashDrawerTemporarily = useCallback(
    (delayMs = 3500) => {
      setDrawerOpen(true);
      if (drawerPinnedRef.current) return;
      clearDrawerAutoHide();
      drawerAutoHideRef.current = window.setTimeout(() => {
        if (!drawerPinnedRef.current) {
          setDrawerOpen(false);
        }
        drawerAutoHideRef.current = null;
      }, delayMs);
    },
    [clearDrawerAutoHide]
  );

  const handleToggleDrawerManual = useCallback(() => {
    clearDrawerAutoHide();
    setDrawerOpen((prev) => {
      const next = !prev;
      drawerPinnedRef.current = next;
      return next;
    });
  }, [clearDrawerAutoHide]);

  const handleDrawerMouseEnter = useCallback(() => {
    clearDrawerAutoHide();
  }, [clearDrawerAutoHide]);

  const handleDrawerMouseLeave = useCallback(() => {
    if (!drawerPinnedRef.current) {
      clearDrawerAutoHide();
      drawerAutoHideRef.current = window.setTimeout(() => {
        if (!drawerPinnedRef.current) setDrawerOpen(false);
        drawerAutoHideRef.current = null;
      }, 1800);
    }
  }, [clearDrawerAutoHide]);

  // Selection, modal, toast
  const [selectedSids, setSelectedSids] = useState<Set<number>>(new Set());
  const [knownItemsMap, setKnownItemsMap] = useState<Map<number, BeatmapSetItem>>(new Map());
  const [taggingItem, setTaggingItem] = useState<BeatmapSetItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const { playingSid, togglePreview } = useAudioPreview();

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const registerItems = useCallback((list: BeatmapSetItem[]) => {
    setKnownItemsMap((prev) => {
      const next = new Map(prev);
      for (const item of list) {
        next.set(item.sid, item);
      }
      return next;
    });
  }, []);

  const ownedSet = useMemo(
    () => new Set<number>(localStatus?.ownedSids ?? []),
    [localStatus]
  );

  // Initial bootstrap
  useEffect(() => {
    let alive = true;
    (async () => {
      const [s, loc, curated, tags, queue, hist, savedSession] = await Promise.all([
        window.osuApi.settings.get(),
        window.osuApi.localOsu.getStatus(),
        window.osuApi.curated.list(),
        window.osuApi.tags.getStore(),
        window.osuApi.downloads.getQueue(),
        window.osuApi.downloads.getHistory(),
        window.osuApi.alphaosu.getSession(),
      ]);
      if (!alive) return;
      setSettings(s);
      setAlphaUsernameInput(s.alphaUsername || '');
      document.documentElement.setAttribute('data-theme', s.theme);
      setLocalStatus(loc);
      setCuratedItems(curated);
      registerItems(curated);
      setTagStore(tags);
      setTasks(queue);
      setHistory(hist);

      // Auto-restore persisted AlphaOsu session (or silently login legacy saved username)
      let activeUser = savedSession;
      if (!activeUser && s.alphaUsername?.trim()) {
        const autoLogin = await window.osuApi.alphaosu.login(s.alphaUsername.trim());
        if (alive && autoLogin.success && autoLogin.user) {
          activeUser = autoLogin.user;
        }
      }
      if (alive && activeUser) {
        setAlphaUser(activeUser);
        const preferredKeys = activeUser.keyCount ? [activeUser.keyCount] : [4];
        setAlphaLoading(true);
        try {
          const recRes = await window.osuApi.alphaosu.getRecommendations({
            minStars: 0,
            maxStars: 15,
            minPassPercent: 20,
            keyCount: preferredKeys,
            mods: activeUser.defaultMods,
            page: 1,
            pageSize: 24,
          });
          if (alive && recRes.success) {
            setAlphaItems(recRes.items);
            setAlphaTotal(recRes.total);
            setAlphaPage(1);
            registerItems(recRes.items);
          }
        } finally {
          if (alive) setAlphaLoading(false);
        }
      }
    })();

    const offQueue = window.osuApi.downloads.onQueueUpdated((nextTasks) => {
      setTasks(nextTasks);
      if (nextTasks.some((t) => t.status === 'completed' || t.status === 'failed')) {
        void window.osuApi.downloads.getHistory().then(setHistory);
      }
    });

    const offOwned = window.osuApi.localOsu.onOwnedUpdated((nextStatus) => {
      setLocalStatus(nextStatus);
    });

    return () => {
      alive = false;
      clearDrawerAutoHide();
      offQueue();
      offOwned();
    };
  }, [registerItems, clearDrawerAutoHide]);

  const hydratedCurated = useMemo(
    () =>
      curatedItems.map((i) => ({
        ...i,
        owned: ownedSet.has(i.sid),
      })),
    [curatedItems, ownedSet]
  );

  const hydratedAlpha = useMemo(
    () =>
      alphaItems.map((i) => ({
        ...i,
        owned: ownedSet.has(i.sid),
      })),
    [alphaItems, ownedSet]
  );

  const taskBySid = useMemo(() => {
    const map = new Map<number, DownloadTask>();
    for (const t of tasks) {
      if (!map.has(t.sid)) map.set(t.sid, t);
    }
    return map;
  }, [tasks]);

  const handleToggleSelect = useCallback((sid: number) => {
    setSelectedSids((prev) => {
      const next = new Set(prev);
      if (next.has(sid)) next.delete(sid);
      else next.add(sid);
      return next;
    });
  }, []);

  const handleSelectMany = useCallback((sids: number[]) => {
    setSelectedSids((prev) => {
      const next = new Set(prev);
      for (const sid of sids) next.add(sid);
      return next;
    });
  }, []);

  const handleDownloadOne = useCallback(
    async (item: BeatmapSetItem) => {
      registerItems([item]);
      const res = await window.osuApi.downloads.enqueue(
        [
          {
            sid: item.sid,
            title: item.title,
            artist: item.artist,
            creator: item.creator,
            coverUrl: item.coverUrl,
          },
        ],
        { skipOwned: false }
      );
      if (res.added > 0) {
        flashDrawerTemporarily(3500);
        showToast(`已加入下载队列：${item.title}`);
      } else {
        showToast('该谱面已在下载队列中');
      }
    },
    [registerItems, flashDrawerTemporarily, showToast]
  );

  const handleDownloadMany = useCallback(
    async (items: BeatmapSetItem[]) => {
      if (items.length === 0) return;
      registerItems(items);
      const unique = new Map<number, BeatmapSetItem>();
      for (const item of items) unique.set(item.sid, item);

      const res = await window.osuApi.downloads.enqueue(
        [...unique.values()].map((item) => ({
          sid: item.sid,
          title: item.title,
          artist: item.artist,
          creator: item.creator,
          coverUrl: item.coverUrl,
        })),
        { skipOwned: settings?.skipOwnedOnBatch ?? true }
      );
      if (res.added > 0) {
        flashDrawerTemporarily(3500);
      }
      const parts = [`已加入 ${res.added} 套谱面`];
      if (res.skippedOwned > 0) parts.push(`跳过已拥有 ${res.skippedOwned}`);
      if (res.skippedDuplicate > 0) parts.push(`已在队列 ${res.skippedDuplicate}`);
      showToast(parts.join(' · '));
    },
    [registerItems, settings?.skipOwnedOnBatch, flashDrawerTemporarily, showToast]
  );

  const handleBatchDownloadSelected = useCallback(() => {
    const selectedItems: BeatmapSetItem[] = [];
    for (const sid of selectedSids) {
      const item = knownItemsMap.get(sid);
      if (item) {
        selectedItems.push(item);
      } else {
        const ann = tagStore.annotations[String(sid)];
        if (ann) {
          selectedItems.push({
            sid: ann.snapshot.sid,
            title: ann.snapshot.title,
            artist: ann.snapshot.artist,
            creator: ann.snapshot.creator,
            status: ann.snapshot.status,
            bpm: ann.snapshot.bpm,
            playCount: 0,
            favouriteCount: 0,
            coverUrl: ann.snapshot.coverUrl,
            previewUrl: ann.snapshot.previewUrl,
            sourceTags: [],
            diffs: [],
          });
        }
      }
    }
    void handleDownloadMany(selectedItems);
    setSelectedSids(new Set());
  }, [selectedSids, knownItemsMap, tagStore.annotations, handleDownloadMany]);

  const handleBatchAddTag = useCallback(
    async (tagId: string) => {
      const snapshots = [...selectedSids]
        .map((sid) => {
          const item = knownItemsMap.get(sid);
          if (item) return buildTagSnapshot(item);
          return tagStore.annotations[String(sid)]?.snapshot ?? null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (snapshots.length === 0) return;
      const updated = await window.osuApi.tags.batchAddTag(tagId, snapshots);
      setTagStore(updated);
      const tagName = updated.tags.find((t) => t.id === tagId)?.name ?? '';
      showToast(`已为 ${snapshots.length} 张谱面添加 Tag「${tagName}」`);
      setSelectedSids(new Set());
    },
    [selectedSids, knownItemsMap, tagStore.annotations, showToast]
  );

  const handleAlphaLogin = useCallback(async () => {
    if (!alphaUsernameInput.trim()) return;
    setAlphaLoading(true);
    setAlphaMessage(null);
    try {
      const loginRes = await window.osuApi.alphaosu.login(alphaUsernameInput.trim());
      if (!loginRes.success || !loginRes.user) {
        setAlphaMessage(loginRes.message || '连接 AlphaOsu 失败');
        return;
      }
      setAlphaUser(loginRes.user);
      const preferredKeys = loginRes.user.keyCount ? [loginRes.user.keyCount] : [4];
      const recRes = await window.osuApi.alphaosu.getRecommendations({
        minStars: 0,
        maxStars: 15,
        minPassPercent: 20,
        keyCount: preferredKeys,
        mods: loginRes.user.defaultMods,
        page: 1,
        pageSize: 24,
      });
      if (!recRes.success) {
        setAlphaMessage(recRes.message || '拉取推荐列表失败');
      } else {
        setAlphaItems(recRes.items);
        setAlphaTotal(recRes.total);
        setAlphaPage(1);
        registerItems(recRes.items);
        showToast(`已拉取 ${recRes.items.length} / ${recRes.total} 张 AlphaOsu 吃分推荐`);
      }
    } finally {
      setAlphaLoading(false);
    }
  }, [alphaUsernameInput, registerItems, showToast]);

  const handleAlphaRefresh = useCallback(
    async (filters: {
      minStars: number;
      maxStars: number;
      minPassPercent: number;
      keys: number[];
      mods?: string[];
      append?: boolean;
    }) => {
      setAlphaLoading(true);
      setAlphaMessage(null);
      const targetPage = filters.append ? alphaPage + 1 : 1;
      try {
        const recRes = await window.osuApi.alphaosu.getRecommendations({
          minStars: filters.minStars,
          maxStars: filters.maxStars,
          minPassPercent: filters.minPassPercent,
          keyCount: filters.keys,
          mods: filters.mods,
          page: targetPage,
          pageSize: 24,
        });
        if (!recRes.success) {
          setAlphaMessage(recRes.message || '拉取失败');
        } else {
          setAlphaTotal(recRes.total);
          setAlphaPage(targetPage);
          setAlphaItems((prev) =>
            filters.append
              ? [...prev, ...recRes.items.filter((x) => !prev.some((p) => p.sid === x.sid && p.alphaMeta?.bid === x.alphaMeta?.bid))]
              : recRes.items
          );
          registerItems(recRes.items);
        }
      } finally {
        setAlphaLoading(false);
      }
    },
    [alphaPage, registerItems]
  );

  const handleAlphaLogout = useCallback(async () => {
    await window.osuApi.alphaosu.logout();
    setAlphaUser(null);
    setAlphaItems([]);
    setAlphaTotal(0);
    setAlphaPage(1);
    setAlphaMessage(null);
  }, []);

  const handleUpdateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const updated = await window.osuApi.settings.update(patch);
      setSettings(updated);
      document.documentElement.setAttribute('data-theme', updated.theme);
    },
    []
  );

  const handleToggleTheme = useCallback(() => {
    if (!settings) return;
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    void handleUpdateSettings({ theme: nextTheme });
  }, [settings, handleUpdateSettings]);

  const handleRescanSongs = useCallback(async () => {
    setScanning(true);
    try {
      const status = await window.osuApi.localOsu.rescan();
      setLocalStatus(status);
      showToast(`扫描完成：本地共收录 ${status.ownedCount} 套谱面`);
    } finally {
      setScanning(false);
    }
  }, [showToast]);

  const handleAutoDetectOsu = useCallback(async () => {
    const status = await window.osuApi.localOsu.autoDetect();
    setLocalStatus(status);
    const s = await window.osuApi.settings.get();
    setSettings(s);
    if (s.clientType === 'lazer') {
      showToast(
        status.lazerDetected
          ? `已自动定位 osu!lazer：${status.lazerExePath}`
          : '未在默认路径找到 osu!lazer，请手动选择 osu!.exe'
      );
    } else {
      showToast(
        status.detected
          ? `已自动定位 osu! Songs（${status.ownedCount} 套谱面）`
          : '未在默认路径找到 osu!，请手动选择 Songs 目录'
      );
    }
  }, [showToast]);

  const handleExportTags = useCallback(async () => {
    const res = await window.osuApi.tags.exportBackup();
    if (res.savedPath) showToast(`备份已保存到 ${res.savedPath}`);
  }, [showToast]);

  const handleImportTags = useCallback(async () => {
    const res = await window.osuApi.tags.importBackup();
    if (res.error) {
      showToast(`导入失败：${res.error}`);
    } else if (res.store) {
      setTagStore(res.store);
      showToast(`已成功合并导入 ${res.importedCount ?? 0} 条谱面标签`);
    }
  }, [showToast]);

  const unownedSelectedCount = useMemo(
    () => [...selectedSids].filter((sid) => !ownedSet.has(sid)).length,
    [selectedSids, ownedSet]
  );

  if (!settings) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        正在初始化 KEYDROP...
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        localStatus={localStatus}
        taggedCount={Object.keys(tagStore.annotations).length}
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        onRescanSongs={() => void handleRescanSongs()}
        scanning={scanning}
      />

      <main className="workspace">
        {activeTab === 'recommend' && (
          <RecommendView
            curatedItems={hydratedCurated}
            alphaUser={alphaUser}
            alphaItems={hydratedAlpha}
            alphaTotal={alphaTotal}
            alphaLoading={alphaLoading}
            alphaMessage={alphaMessage}
            alphaUsernameInput={alphaUsernameInput}
            onAlphaUsernameChange={setAlphaUsernameInput}
            onAlphaLogin={handleAlphaLogin}
            onAlphaLogout={handleAlphaLogout}
            onAlphaRefresh={handleAlphaRefresh}
            selectedSids={selectedSids}
            onToggleSelect={handleToggleSelect}
            onSelectMany={handleSelectMany}
            onDownloadOne={(item) => void handleDownloadOne(item)}
            onDownloadMany={(items) => void handleDownloadMany(items)}
            onOpenTagModal={setTaggingItem}
            onOpenExternal={(url) => void window.osuApi.shell.openExternal(url)}
            playingSid={playingSid}
            onTogglePreview={togglePreview}
            annotations={tagStore.annotations}
            allCustomTags={tagStore.tags}
            taskBySid={taskBySid}
          />
        )}

        {activeTab === 'explore' && (
          <ExploreView
            defaultKeyCount={settings.defaultKeyCount}
            selectedSids={selectedSids}
            onToggleSelect={handleToggleSelect}
            onSelectMany={handleSelectMany}
            onDownloadOne={(item) => void handleDownloadOne(item)}
            onDownloadMany={(items) => void handleDownloadMany(items)}
            onOpenTagModal={setTaggingItem}
            onOpenExternal={(url) => void window.osuApi.shell.openExternal(url)}
            playingSid={playingSid}
            onTogglePreview={togglePreview}
            annotations={tagStore.annotations}
            allCustomTags={tagStore.tags}
            taskBySid={taskBySid}
            ownedSet={ownedSet}
            onItemsLoaded={registerItems}
          />
        )}

        {activeTab === 'tags' && (
          <TagsView
            tagStore={tagStore}
            ownedSet={ownedSet}
            selectedSids={selectedSids}
            onToggleSelect={handleToggleSelect}
            onCreateTag={async (name, color) => {
              const next = await window.osuApi.tags.createTag(name, color);
              setTagStore(next);
            }}
            onDeleteTag={async (id) => {
              const next = await window.osuApi.tags.deleteTag(id);
              setTagStore(next);
            }}
            onExportBackup={handleExportTags}
            onImportBackup={handleImportTags}
            onDownloadOne={(item) => void handleDownloadOne(item)}
            onDownloadMany={(items) => void handleDownloadMany(items)}
            onOpenTagModal={setTaggingItem}
            onOpenExternal={(url) => void window.osuApi.shell.openExternal(url)}
            playingSid={playingSid}
            onTogglePreview={togglePreview}
            taskBySid={taskBySid}
          />
        )}

        {activeTab === 'import' && (
          <ImportView
            ownedSet={ownedSet}
            selectedSids={selectedSids}
            onToggleSelect={handleToggleSelect}
            onDownloadOne={(item) => void handleDownloadOne(item)}
            onDownloadMany={(items) => void handleDownloadMany(items)}
            onOpenTagModal={setTaggingItem}
            onOpenExternal={(url) => void window.osuApi.shell.openExternal(url)}
            playingSid={playingSid}
            onTogglePreview={togglePreview}
            annotations={tagStore.annotations}
            allCustomTags={tagStore.tags}
            taskBySid={taskBySid}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            localStatus={localStatus}
            onUpdateSettings={handleUpdateSettings}
            onAutoDetectOsu={handleAutoDetectOsu}
            onRescanSongs={handleRescanSongs}
            onPickSongsDir={async () => {
              const picked = await window.osuApi.settings.pickDirectory('选择 osu! Songs 文件夹');
              if (picked) {
                await handleUpdateSettings({ songsDir: picked });
                showToast('已更新 Songs 目录并完成扫描');
              }
            }}
            onPickLazerExe={async () => {
              const picked = await window.osuApi.settings.pickExecutable(
                '选择 osu!lazer 可执行文件 (osu!.exe)'
              );
              if (picked) {
                await handleUpdateSettings({ lazerExePath: picked });
                showToast('已设置 osu!lazer 客户端路径');
              }
            }}
            onPickDownloadDir={async () => {
              const picked = await window.osuApi.settings.pickDirectory('选择 .osz 默认下载目录');
              if (picked) {
                await handleUpdateSettings({ downloadDir: picked });
                showToast('已更新默认下载目录');
              }
            }}
            onOpenSongsFolder={() => window.osuApi.localOsu.openSongsFolder()}
            onOpenDownloadFolder={() => window.osuApi.localOsu.openDownloadFolder()}
            onExportTags={handleExportTags}
            onImportTags={handleImportTags}
          />
        )}
      </main>

      <BatchActionBar
        selectedCount={selectedSids.size}
        unownedSelectedCount={unownedSelectedCount}
        customTags={tagStore.tags}
        onBatchDownload={handleBatchDownloadSelected}
        onBatchAddTag={(tagId) => void handleBatchAddTag(tagId)}
        onClearSelection={() => setSelectedSids(new Set())}
      />

      <DownloadDrawer
        tasks={tasks}
        history={history}
        open={drawerOpen}
        clientType={settings.clientType}
        onToggleOpen={handleToggleDrawerManual}
        onDrawerMouseEnter={handleDrawerMouseEnter}
        onDrawerMouseLeave={handleDrawerMouseLeave}
        onCancel={(id) => void window.osuApi.downloads.cancel(id)}
        onRetry={(id) => void window.osuApi.downloads.retry(id)}
        onRetryAllFailed={() => void window.osuApi.downloads.retryAllFailed()}
        onClearCompleted={() => void window.osuApi.downloads.clearCompleted()}
        onOpenFolder={() => {
          if (
            settings.clientType === 'stable' &&
            settings.importMode !== 'save_osz_to_dir' &&
            settings.songsDir
          ) {
            void window.osuApi.localOsu.openSongsFolder();
          } else {
            void window.osuApi.localOsu.openDownloadFolder();
          }
        }}
        onOpenTaskPath={(p) => void window.osuApi.localOsu.openPath(p)}
        onImportAllToLazer={async (paths) => {
          const res = await window.osuApi.localOsu.importOszToLazer(paths);
          if (res.error) {
            showToast(`导入 lazer 出错：${res.error}`);
          } else {
            showToast(`已向 osu!lazer 发送 ${res.launched} 个 .osz 导入请求`);
          }
        }}
      />

      {taggingItem && (
        <TagPopover
          item={taggingItem}
          allTags={tagStore.tags}
          annotation={tagStore.annotations[String(taggingItem.sid)]}
          onClose={() => setTaggingItem(null)}
          onCreateTag={async (name, color) => {
            const next = await window.osuApi.tags.createTag(name, color);
            setTagStore(next);
          }}
          onSave={async (sid, tagIds, note) => {
            const next = await window.osuApi.tags.setMapAnnotation(
              sid,
              tagIds,
              note,
              buildTagSnapshot(taggingItem)
            );
            setTagStore(next);
            showToast('已保存个性化 Tag');
          }}
        />
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}
    </div>
  );
};
