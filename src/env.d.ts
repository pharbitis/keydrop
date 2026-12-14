import type { OsuDesktopApi } from '../shared/types';

declare global {
  interface Window {
    osuApi: OsuDesktopApi;
  }
}
