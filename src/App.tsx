import { LocaleContext, localeFor } from './i18n';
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
import { beatmapSelectionId, downloadSets, selectBeatmaps } from '@shared/beatmap-selection';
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
  const [openedExplore, setOpenedExplore] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const locale = localeFor(settings?.language);
  const { t, tagName, message } = locale;
  useEffect(() => {
    document.documentElement.lang = locale.language;
    document.title = t('KEYDROP — Osu!Mania 谱面下载器', 'KEYDROP — osu!mania downloader');
  }, [locale, t]);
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
  const [selection, setSelection] = useState<Map<string, BeatmapSetItem>>(new Map());
  const [taggingItem, setTaggingItem] = useState<BeatmapSetItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const { playingSid, togglePreview } = useAudioPreview();

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const ownedSet = useMemo(
    () => new Set<number>(localStatus?.ownedSids ?? []),
    [localStatus]
  );

  // Initial bootstrap
  useEffect(() => {
    let alive = true;
    let previousTasks: DownloadTask[] = [];
    let historyRequest = 0;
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
      setTagStore(tags);
      previousTasks = queue;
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
          }
        } finally {
          if (alive) setAlphaLoading(false);
        }
      }
    })();

    const offQueue = window.osuApi.downloads.onQueueUpdated((nextTasks) => {
      setTasks(nextTasks);
      const previous = new Map(previousTasks.map(task => [task.id, task.finishedAt]));
      previousTasks = nextTasks;
      if (nextTasks.some(task => task.finishedAt && previous.get(task.id) !== task.finishedAt)) {
        const request = ++historyRequest;
        void window.osuApi.downloads.getHistory().then(entries => {
          if (alive && request === historyRequest) setHistory(entries);
        });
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
  }, [clearDrawerAutoHide]);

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

  const handleToggleSelect = useCallback((item: BeatmapSetItem) => {
    setSelection((prev) => selectBeatmaps(prev, [item], true));
  }, []);

  const handleSelectMany = useCallback((items: BeatmapSetItem[]) => {
    setSelection((prev) => selectBeatmaps(prev, items));
  }, []);

  // Keep selections made while the IPC operation was in progress.
  const clearSubmitted = useCallback(() => {
    setSelection((prev) => {
      const next = new Map(prev);
      for (const [id, item] of selection) {
        if (next.get(id) === item) next.delete(id);
      }
      return next;
    });
  }, [selection]);

  const handleDownloadOne = useCallback(
    async (item: BeatmapSetItem) => {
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
        showToast(t(`已加入下载队列：${item.title}`, `Queued: ${item.title}`));
      } else {
        showToast(t('该谱面已在下载队列中', 'This beatmap is already in the queue'));
      }
    },
    [flashDrawerTemporarily, showToast, t]
  );

  const handleDownloadMany = useCallback(
    async (items: BeatmapSetItem[]) => {
      if (items.length === 0) return { added: 0, skippedOwned: 0, skippedDuplicate: 0 };
      const res = await window.osuApi.downloads.enqueue(
        downloadSets(items).map((item) => ({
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
      const parts = [t(`已加入 ${res.added} 套谱面`, `Added ${res.added} sets`)];
      if (res.skippedOwned > 0) parts.push(t(`跳过已拥有 ${res.skippedOwned}`, `Skipped owned: ${res.skippedOwned}`));
      if (res.skippedDuplicate > 0) parts.push(t(`已在队列 ${res.skippedDuplicate}`, `Already queued: ${res.skippedDuplicate}`));
      showToast(parts.join(' · '));
      return res;
    },
    [settings?.skipOwnedOnBatch, flashDrawerTemporarily, showToast, t]
  );

  const handleBatchDownloadSelected = useCallback(async () => {
    try {
      const result = await handleDownloadMany([...selection.values()]);
      if (result.added > 0) clearSubmitted();
    } catch (err) {
      showToast(err instanceof Error ? message(err.message) : t('批量下载失败，请重试', 'Could not queue the selected sets. Please try again.'));
    }
  }, [selection, handleDownloadMany, clearSubmitted, showToast, t, message]);

  const handleBatchAddTag = useCallback(
    async (tagId: string) => {
      const snapshots = [...selection.values()].map(buildTagSnapshot);
      if (snapshots.length === 0) return;
      try {
        const updated = await window.osuApi.tags.batchAddTag(tagId, snapshots);
        setTagStore(updated);
        const tag = updated.tags.find((t) => t.id === tagId);
        if (!tag) return showToast(t('该 Tag 已不存在，请重新选择', 'This tag no longer exists. Choose another one.'));
        showToast(t(`已为 ${snapshots.length} 张谱面添加 Tag「${tag.name}」`, `Tagged ${snapshots.length} entries with “${tagName(tag)}”`));
        clearSubmitted();
      } catch (err) {
        showToast(err instanceof Error ? message(err.message) : t('批量打标失败，请重试', 'Could not apply the tag. Please try again.'));
      }
    },
    [selection, clearSubmitted, showToast, t, tagName, message]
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
        showToast(t(`已拉取 ${recRes.items.length} / ${recRes.total} 张 AlphaOsu 吃分推荐`, `Loaded ${recRes.items.length} of ${recRes.total} AlphaOsu picks`));
      }
    } finally {
      setAlphaLoading(false);
    }
  }, [alphaUsernameInput, showToast, t]);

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
              ? [...prev, ...recRes.items.filter((x) => !prev.some((p) => beatmapSelectionId(p) === beatmapSelectionId(x)))]
              : recRes.items
          );
        }
      } finally {
        setAlphaLoading(false);
      }
    },
    [alphaPage]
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
      showToast(t(`扫描完成：本地共收录 ${status.ownedCount} 套谱面`, `Scan complete. Sets found: ${status.ownedCount}`));
    } finally {
      setScanning(false);
    }
  }, [showToast, t]);

  const handleAutoDetectOsu = useCallback(async () => {
    const status = await window.osuApi.localOsu.autoDetect();
    setLocalStatus(status);
    const s = await window.osuApi.settings.get();
    setSettings(s);
    if (s.clientType === 'lazer') {
      showToast(
        status.lazerDetected
          ? t(`已自动定位 osu!lazer：${status.lazerExePath}`, `Found osu!lazer at ${status.lazerExePath}`)
          : t('未在默认路径找到 osu!lazer，请手动选择 osu!.exe', 'Could not find osu!lazer. Choose osu!.exe manually.')
      );
    } else {
      showToast(
        status.detected
          ? t(`已自动定位 osu! Songs（${status.ownedCount} 套谱面）`, `Found the Songs folder (${status.ownedCount} sets)`)
          : t('未在默认路径找到 osu!，请手动选择 Songs 目录', 'Could not find osu!. Choose your Songs folder manually.')
      );
    }
  }, [showToast, t]);

  const handleExportTags = useCallback(async () => {
    const res = await window.osuApi.tags.exportBackup();
    if (res.savedPath) showToast(t(`备份已保存到 ${res.savedPath}`, `Backup saved to ${res.savedPath}`));
  }, [showToast, t]);

  const handleImportTags = useCallback(async () => {
    const res = await window.osuApi.tags.importBackup();
    if (res.error) {
      showToast(t(`导入失败：${res.error}`, `Import failed: ${message(res.error)}`));
    } else if (res.store) {
      setTagStore(res.store);
      showToast(t(`已成功合并导入 ${res.importedCount ?? 0} 条谱面标签`, `Merged ${res.importedCount ?? 0} tagged entries`));
    }
  }, [showToast, t, message]);

  const selectedSets = useMemo(() => downloadSets([...selection.values()]), [selection]);
  const unownedSelectedCount = selectedSets.filter((item) => !ownedSet.has(item.sid)).length;

  if (!settings) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        KEYDROP…
      </div>
    );
  }

  return (
    <LocaleContext.Provider value={locale}>
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={tab => {
          if (tab === 'explore') setOpenedExplore(true);
          setActiveTab(tab);
        }}
        localStatus={localStatus}
        taggedCount={Object.keys(tagStore.annotations).length}
        theme={settings.theme}
        onToggleLanguage={() => void handleUpdateSettings({ language: locale.language === 'en' ? 'zh-CN' : 'en' })}
        onToggleTheme={handleToggleTheme}
        onRescanSongs={() => void handleRescanSongs()}
        scanning={scanning}
      />

      <main className="workspace">
        <div className="view-pane" hidden={activeTab !== 'recommend'}>
          <RecommendView
            curatedItems={hydratedCurated}
            onHydrate={async sids => {
              try {
                const ids = new Set(sids);
                const data = await window.osuApi.curated.hydrate(sids);
                const byBid = new Map(data.filter(i => ids.has(i.sid)).map(i => [i.curatedMeta?.bid, i.diffs[0]]));
                const measured = [...byBid.values()].filter(diff => diff?.lnRatio != null);
                setCuratedItems(current => current.map(item => {
                  const metrics = byBid.get(item.curatedMeta?.bid);
                  if (!metrics || !item.diffs.length) return item;
                  const old = item.diffs[0];
                  return { ...item, diffs: [{ ...old, od: metrics.od ?? old.od, hp: metrics.hp ?? old.hp,
                    lnRatio: metrics.lnRatio ?? old.lnRatio, circles: metrics.circles || old.circles,
                    sliders: metrics.sliders || old.sliders }] };
                }));
                showToast(t(`已获取 ${measured.length} / ${byBid.size} 个难度的 LN 数据，未返回的数值保持原样`, `Loaded LN data for ${measured.length} of ${byBid.size} difficulties. Other values are unchanged.`));
              } catch {
                showToast(t('获取难度数据失败，已保留离线信息', 'Could not load stats. Offline data is unchanged.'));
              }
            }}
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
            selection={selection}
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
        </div>

        {openedExplore && <div className="view-pane" hidden={activeTab !== 'explore'}>
          <ExploreView
            defaultKeyCount={settings.defaultKeyCount}
            selection={selection}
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
          />
        </div>}

        <div className="view-pane" hidden={activeTab !== 'tags'}>
          <TagsView
            tagStore={tagStore}
            ownedSet={ownedSet}
            selection={selection}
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
        </div>

        <div className="view-pane" hidden={activeTab !== 'import'}>
          <ImportView
            ownedSet={ownedSet}
            selection={selection}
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
        </div>

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            localStatus={localStatus}
            onUpdateSettings={handleUpdateSettings}
            onAutoDetectOsu={handleAutoDetectOsu}
            onRescanSongs={handleRescanSongs}
            onPickSongsDir={async () => {
              const picked = await window.osuApi.settings.pickDirectory(t('选择 osu! Songs 文件夹', 'Select your osu! Songs folder'));
              if (picked) {
                await handleUpdateSettings({ songsDir: picked });
                showToast(t('已更新 Songs 目录并完成扫描', 'Songs folder updated and scanned'));
              }
            }}
            onPickLazerExe={async () => {
              const picked = await window.osuApi.settings.pickExecutable(
                t('选择 osu!lazer 可执行文件 (osu!.exe)', 'Select the osu!lazer executable (osu!.exe)')
              );
              if (picked) {
                await handleUpdateSettings({ lazerExePath: picked });
                showToast(t('已设置 osu!lazer 客户端路径', 'Updated the osu!lazer path'));
              }
            }}
            onPickDownloadDir={async () => {
              const picked = await window.osuApi.settings.pickDirectory(t('选择 .osz 默认下载目录', 'Select the default .osz download folder'));
              if (picked) {
                await handleUpdateSettings({ downloadDir: picked });
                showToast(t('已更新默认下载目录', 'Download folder updated'));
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
        selectedCount={selection.size}
        setCount={selectedSets.length}
        unownedSelectedCount={unownedSelectedCount}
        customTags={tagStore.tags}
        onBatchDownload={handleBatchDownloadSelected}
        onBatchAddTag={(tagId) => void handleBatchAddTag(tagId)}
        onClearSelection={() => setSelection(new Map())}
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
        onConfirmImport={async (id) => {
          try {
            await window.osuApi.downloads.confirmLazerImport(id);
          } catch (err) {
            showToast(err instanceof Error ? message(err.message) : t('确认导入失败', 'Could not confirm the import'));
          }
        }}
        onImportAllToLazer={async (paths) => {
          const res = await window.osuApi.localOsu.importOszToLazer(paths);
          if (res.error) {
            showToast(t(`导入 lazer 出错：${res.error}`, `lazer import failed: ${message(res.error)}`));
          } else {
            showToast(t(`已向 osu!lazer 发送 ${res.launched} 个 .osz 导入请求`, `Sent ${res.launched} .osz import requests to osu!lazer`));
          }
        }}
      />

      {taggingItem && (
        <TagPopover
          item={taggingItem}
          allTags={tagStore.tags}
          annotation={tagStore.annotations[beatmapSelectionId(taggingItem)]}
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
            showToast(t('已保存个性化 Tag', 'Tags saved'));
          }}
        />
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}
    </div>
    </LocaleContext.Provider>
  );
};
