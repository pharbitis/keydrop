import { contextBridge, ipcRenderer } from 'electron';
import type {
  AlphaOsuRecommendParams,
  AppSettings,
  BeatmapTagSnapshot,
  DownloadRequestItem,
  DownloadTask,
  LocalOsuStatus,
  OsuDesktopApi,
  ParsedImportItem,
  SearchQueryParams,
} from '../../shared/types';

const api: OsuDesktopApi = {
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:update', patch),
    pickDirectory: (title: string) => ipcRenderer.invoke('settings:pickDirectory', title),
    pickExecutable: (title: string) => ipcRenderer.invoke('settings:pickExecutable', title),
  },
  localOsu: {
    getStatus: () => ipcRenderer.invoke('localOsu:getStatus'),
    rescan: () => ipcRenderer.invoke('localOsu:rescan'),
    autoDetect: () => ipcRenderer.invoke('localOsu:autoDetect'),
    openSongsFolder: () => ipcRenderer.invoke('localOsu:openSongsFolder'),
    openDownloadFolder: () => ipcRenderer.invoke('localOsu:openDownloadFolder'),
    openPath: (targetPath: string) => ipcRenderer.invoke('localOsu:openPath', targetPath),
    importOszToLazer: (filePaths: string[]) =>
      ipcRenderer.invoke('localOsu:importOszToLazer', filePaths),
    onOwnedUpdated: (cb: (status: LocalOsuStatus) => void) => {
      const listener = (_evt: Electron.IpcRendererEvent, status: LocalOsuStatus) => cb(status);
      ipcRenderer.on('localOsu:ownedUpdated', listener);
      return () => ipcRenderer.removeListener('localOsu:ownedUpdated', listener);
    },
  },
  search: {
    query: (params: SearchQueryParams) => ipcRenderer.invoke('search:query', params),
    resolveByIds: (items: ParsedImportItem[]) => ipcRenderer.invoke('search:resolveByIds', items),
  },
  curated: {
    list: () => ipcRenderer.invoke('curated:list'),
    hydrate: (sids: number[]) => ipcRenderer.invoke('curated:hydrate', sids),
  },
  alphaosu: {
    getSession: () => ipcRenderer.invoke('alphaosu:getSession'),
    login: (username: string) => ipcRenderer.invoke('alphaosu:login', username),
    logout: () => ipcRenderer.invoke('alphaosu:logout'),
    getRecommendations: (params: AlphaOsuRecommendParams) =>
      ipcRenderer.invoke('alphaosu:getRecommendations', params),
    getConfig: () => ipcRenderer.invoke('alphaosu:getConfig'),
  },
  tags: {
    getStore: () => ipcRenderer.invoke('tags:getStore'),
    createTag: (name: string, color: string) => ipcRenderer.invoke('tags:createTag', name, color),
    updateTag: (id: string, name: string, color: string) =>
      ipcRenderer.invoke('tags:updateTag', id, name, color),
    deleteTag: (id: string) => ipcRenderer.invoke('tags:deleteTag', id),
    setMapAnnotation: (
      sid: number,
      tagIds: string[],
      note: string,
      snapshot: BeatmapTagSnapshot
    ) => ipcRenderer.invoke('tags:setMapAnnotation', sid, tagIds, note, snapshot),
    batchAddTag: (tagId: string, snapshots: BeatmapTagSnapshot[]) =>
      ipcRenderer.invoke('tags:batchAddTag', tagId, snapshots),
    exportBackup: () => ipcRenderer.invoke('tags:exportBackup'),
    importBackup: () => ipcRenderer.invoke('tags:importBackup'),
  },
  downloads: {
    getQueue: () => ipcRenderer.invoke('downloads:getQueue'),
    getHistory: () => ipcRenderer.invoke('downloads:getHistory'),
    enqueue: (items: DownloadRequestItem[], options?: { skipOwned?: boolean }) =>
      ipcRenderer.invoke('downloads:enqueue', items, options),
    cancel: (taskId: string) => ipcRenderer.invoke('downloads:cancel', taskId),
    retry: (taskId: string) => ipcRenderer.invoke('downloads:retry', taskId),
    confirmLazerImport: (taskId: string) => ipcRenderer.invoke('downloads:confirmLazerImport', taskId),
    retryAllFailed: () => ipcRenderer.invoke('downloads:retryAllFailed'),
    clearCompleted: () => ipcRenderer.invoke('downloads:clearCompleted'),
    onQueueUpdated: (cb: (tasks: DownloadTask[]) => void) => {
      const listener = (_evt: Electron.IpcRendererEvent, tasks: DownloadTask[]) => cb(tasks);
      ipcRenderer.on('downloads:queueUpdated', listener);
      return () => ipcRenderer.removeListener('downloads:queueUpdated', listener);
    },
  },
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  },
};

contextBridge.exposeInMainWorld('osuApi', api);
