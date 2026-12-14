# KEYDROP — Osu!Mania 谱面批量下载器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build KEYDROP, a clean Windows desktop osu!mania beatmap batch downloader (4K-first, supporting 7K & all key counts) combining AlphaOsu live PP recommendations, built-in Dan-tier curated 4K PP library, dual-layer pattern/custom tagging, multi-mirror failover downloading, and osu! stable `Songs/` scanning & import.

**Architecture:** Electron desktop client cleanly split into three layers: `shared/` pure TypeScript domain logic & types (zero Node/DOM dependencies), `electron/main/` services exposed via typed `contextBridge` IPC (network search, AlphaOsu cookie client, 3-mirror concurrent downloader, local osu! stable scanner/extractor, atomic JSON persistence), and `src/` React 19 + TypeScript + Vite renderer UI.

**Tech Stack:** Electron 35, React 19, TypeScript 5.8, Vite 6, Vitest 3, lucide-react, adm-zip, electron-builder.

---

## File Map

- `package.json`, `tsconfig.json`, `tsconfig.electron.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `index.html`: Build, test, dev, and Windows packaging setup.
- `data/curated-mania-4k.json`: Verified built-in 4K curated PP & practice beatmaps across 6 tiers (`beginner_0_1k`, `advance_1k_4k`, `dan_6_8`, `dan_9_10`, `dan_alpha_beta`, `dan_gamma_delta`).
- `shared/types.ts`: Shared domain models, IPC payloads, filter state, download states, user tags, and settings schemas.
- `shared/pattern-analyzer.ts`: Pure computation of LN ratio, NPS, pass rate, `PatternCategory` (`rice` | `hb` | `ln`), and automatic Chinese pattern tags.
- `shared/search-syntax.ts`: Parser for osu! search syntax (`key=4`, `star>5`, `bpm<=200`, `length<180`, `status=r`) merged with UI filter state.
- `shared/text-import-parser.ts`: Regex extractor & deduplicator for pasted osu! URLs, `bid`/`sid` lists, and spreadsheet text.
- `electron/main/services/store.ts`: Atomic JSON persistence (`settings.json`, `user-tags.json`, `metadata-cache.json`, `download-history.json`) + export/import backup.
- `electron/main/services/local-osu.ts`: Auto-detect osu! stable installation, fast `Songs/` folder scanning (`sid` prefix + `.osu` fallback), Windows filename sanitization, safe ZIP extraction with Zip Slip protection.
- `electron/main/services/osu-search.ts`: `osu.direct` primary + `Sayobot` fallback search, native mania filtering (no converts), `bid -> sid` resolution with metadata cache.
- `electron/main/services/alphaosu.ts`: AlphaOsu cookie-managed login (`POST /api/v1/login`) & live recommendation fetcher (`GET /api/v1/self/maps/recommend`) with rank-threshold graceful messaging.
- `electron/main/services/curated-library.ts`: Loads `data/curated-mania-4k.json`, merges cached/resolved beatmapset metadata & local owned status.
- `electron/main/services/download-manager.ts`: Bounded concurrent download queue, 3-mirror failover (`sayobot` -> `osudirect` -> `beatconnect`), `.part` streaming + ZIP magic check (`PK\x03\x04`), import mode execution, real-time progress events.
- `electron/main/ipc-handlers.ts`, `electron/main/index.ts`, `electron/preload/index.ts`: Electron main window, IPC registration, secure `window.osuApi` bridge.
- `src/`: Clean Swiss-precision React UI (`App.tsx`, `styles/theme.css`, `hooks/useAudioPreview.ts`, `components/*`, `components/views/*`).
- `tests/`: Unit test suite (`pattern-analyzer`, `search-syntax`, `text-import-parser`, `store`, `local-osu`, `osu-search`, `alphaosu`, `download-manager`).

---

### Task 1: Project Scaffolding & Dependencies

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.electron.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `index.html`

- [ ] **Step 1:** Create config files (`package.json`, `tsconfig.json`, `tsconfig.electron.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `index.html`).
- [ ] **Step 2:** Run `npm install` in `e:\geminiProject\osu-mania-downloader` and verify clean install.
- [ ] **Step 3:** Commit scaffold (`chore: scaffold electron react typescript project`).

---

### Task 2: Shared Types & Pattern Analyzer (TDD)

**Files:**
- Create: `shared/types.ts`
- Test: `tests/pattern-analyzer.test.ts`
- Create: `shared/pattern-analyzer.ts`

- [ ] **Step 1:** Define complete shared types in `shared/types.ts`.
- [ ] **Step 2:** Write failing tests in `tests/pattern-analyzer.test.ts` verifying:
  - Pure rice (`sliders=35, circles=3818` -> `rice`, `lnRatio < 0.15`, includes `常规(米)`)
  - Hybrid (`sliders=1069, circles=2061` -> `hb`, `0.15 <= lnRatio < 0.40`, includes `HB(混合)`)
  - Pure LN (`sliders=1800, circles=600` -> `ln`, `lnRatio >= 0.40`, includes `LN(面)`)
  - Density & length tags (`nps >= 18` -> `高密爆发`, `lengthSec >= 240` -> `耐力长图`, `lengthSec <= 105` -> `短小水图`, `passRate >= 0.35 && playcount >= 500` -> `高通过率`)
  - Zero-length & zero-playcount safety (no `NaN`/`Infinity`).
- [ ] **Step 3:** Run `npx vitest run tests/pattern-analyzer.test.ts` and confirm RED.
- [ ] **Step 4:** Implement `shared/pattern-analyzer.ts` and re-run test to confirm GREEN.
- [ ] **Step 5:** Commit (`feat: add shared domain types and mania pattern analyzer`).

---

### Task 3: Search Syntax & Text Import Parsers (TDD)

**Files:**
- Test: `tests/search-syntax.test.ts`, `tests/text-import-parser.test.ts`
- Create: `shared/search-syntax.ts`, `shared/text-import-parser.ts`

- [ ] **Step 1:** Write failing tests in `tests/search-syntax.test.ts` covering `key=4`, `keys=7`, `star>5`, `star<=6.5`, `bpm>=180`, `length<150`, `status=r|l|q|g`, plus leftover free-text keywords (`Triumph & Regret`).
- [ ] **Step 2:** Write failing tests in `tests/text-import-parser.test.ts` covering `osu.ppy.sh/beatmapsets/347650#mania/767046`, `osu.ppy.sh/b/767046`, `osu.ppy.sh/beatmaps/992512`, `osu.ppy.sh/s/347650`, bare numeric `bid` columns copied from spreadsheets, mixed Chinese notes, and deduplication.
- [ ] **Step 3:** Run `npx vitest run tests/search-syntax.test.ts tests/text-import-parser.test.ts` and confirm RED.
- [ ] **Step 4:** Implement both modules and verify GREEN.
- [ ] **Step 5:** Commit (`feat: add osu search syntax and batch text import parsers`).

---

### Task 4: Atomic Local Persistence Store (TDD)

**Files:**
- Test: `tests/store.test.ts`
- Create: `electron/main/services/store.ts`

- [ ] **Step 1:** Write failing tests in `tests/store.test.ts` using temporary directories covering:
  - Default settings & default starter custom tags (`待刷PP`, `热手图`, `手感极佳`, `耐力练习`)
  - Atomic write & reload of settings and user tags
  - Tag CRUD, assigning tags + note + map snapshot to a `sid`, removing a tag cascades cleanly from map entries
  - Export & import backup JSON (merge mode)
  - Metadata cache TTL & LRU pruning
  - Graceful fallback when a JSON file is corrupted.
- [ ] **Step 2:** Run `npx vitest run tests/store.test.ts` and confirm RED.
- [ ] **Step 3:** Implement `electron/main/services/store.ts` and verify GREEN.
- [ ] **Step 4:** Commit (`feat: add atomic JSON persistence store for settings tags and cache`).

---

### Task 5: Local osu! stable Scanner & Safe Extractor (TDD)

**Files:**
- Test: `tests/local-osu.test.ts`
- Create: `electron/main/services/local-osu.ts`

- [ ] **Step 1:** Write failing tests in `tests/local-osu.test.ts` using temp dirs & real `AdmZip` buffers covering:
  - Scanning standard `<sid> Artist - Title` folders into `ownedSids`
  - Fallback reading `.osu` file `BeatmapSetID:` and `BeatmapID:` in non-numeric folder names
  - `sanitizeFolderName` stripping Windows forbidden chars `<>:"/\|?*`, trailing dots/spaces, and truncating length
  - Extracting valid `.osz` to `Songs/<sid> <Artist> - <Title>/` and updating owned index
  - Rejecting malicious ZIP entries containing `../evil.txt` (Zip Slip protection).
- [ ] **Step 2:** Run `npx vitest run tests/local-osu.test.ts` and confirm RED.
- [ ] **Step 3:** Implement `electron/main/services/local-osu.ts` and verify GREEN.
- [ ] **Step 4:** Commit (`feat: add osu! stable Songs scanner and safe osz extractor`).

---

### Task 6: Search, AlphaOsu Client & Verified Curated 4K Library (TDD)

**Files:**
- Create: `data/curated-mania-4k.json` (verified live `bid`/`sid`/metadata across 6 tiers)
- Test: `tests/osu-search.test.ts`, `tests/alphaosu.test.ts`
- Create: `electron/main/services/osu-search.ts`, `electron/main/services/alphaosu.ts`, `electron/main/services/curated-library.ts`

- [ ] **Step 1:** Write failing tests in `tests/osu-search.test.ts` (filtering out converts, key/star/BPM/pattern filtering, Sayobot fallback when osu.direct fails, `bid -> sid` cache hit + resolution) and `tests/alphaosu.test.ts` (cookie extraction from `Set-Cookie`, recommend query serialization, rank-threshold error message formatting).
- [ ] **Step 2:** Run tests and confirm RED.
- [ ] **Step 3:** Implement `osu-search.ts`, `alphaosu.ts`, `curated-library.ts` and populate verified `data/curated-mania-4k.json`.
- [ ] **Step 4:** Run tests and verify GREEN.
- [ ] **Step 5:** Commit (`feat: add multi-source search, AlphaOsu client, and curated 4K library`).

---

### Task 7: Multi-Mirror Concurrent Download Manager (TDD)

**Files:**
- Test: `tests/download-manager.test.ts`
- Create: `electron/main/services/download-manager.ts`

- [ ] **Step 1:** Write failing tests in `tests/download-manager.test.ts` using an in-process Node `http` mock server covering:
  - Bounded concurrency (`maxActive <= concurrency`)
  - Automatic failover from Mirror 1 (HTTP 503) & Mirror 2 (HTML error page failing ZIP magic check) to Mirror 3 (valid ZIP `.osz`)
  - Automatic skip of already-owned `sid` when `skipOwned=true`
  - Auto-extract into `Songs/` & callback updating owned index
  - Task cancellation and failed-task retry.
- [ ] **Step 2:** Run `npx vitest run tests/download-manager.test.ts` and confirm RED.
- [ ] **Step 3:** Implement `electron/main/services/download-manager.ts` and verify GREEN.
- [ ] **Step 4:** Commit (`feat: add concurrent multi-mirror download manager with zip verification`).

---

### Task 8: Electron Main Process, IPC & Preload Bridge

**Files:**
- Create: `electron/main/ipc-handlers.ts`, `electron/main/index.ts`, `electron/preload/index.ts`, `src/env.d.ts`

- [ ] **Step 1:** Wire all services into typed IPC handlers (`settings:*`, `localOsu:*`, `search:*`, `curated:*`, `alphaosu:*`, `tags:*`, `import:*`, `downloads:*`, `shell:*`).
- [ ] **Step 2:** Create `electron/preload/index.ts` exposing `window.osuApi` via `contextBridge` plus event listeners (`onDownloadUpdate`, `onOwnedUpdated`).
- [ ] **Step 3:** Create `electron/main/index.ts` managing window creation, dev/prod URL loading, safe external link handling, and graceful shutdown.
- [ ] **Step 4:** Run `npm run typecheck` and verify zero errors across Electron & shared code.
- [ ] **Step 5:** Commit (`feat: wire Electron main process, IPC router, and typed preload bridge`).

---

### Task 9: Minimalist React Desktop UI, End-to-End Verification & Packaging

**Files:**
- Create: `src/main.tsx`, `src/styles/theme.css`, `src/hooks/useAudioPreview.ts`, `src/hooks/useDownloader.ts`, `src/components/Sidebar.tsx`, `src/components/FilterBar.tsx`, `src/components/BeatmapCard.tsx`, `src/components/TagPopover.tsx`, `src/components/BatchActionBar.tsx`, `src/components/DownloadDrawer.tsx`, `src/components/views/RecommendView.tsx`, `src/components/views/ExploreView.tsx`, `src/components/views/TagsView.tsx`, `src/components/views/ImportView.tsx`, `src/components/views/SettingsView.tsx`, `src/App.tsx`, `README.md`

- [ ] **Step 1:** Build the clean Swiss-precision dual-theme CSS system (`src/styles/theme.css`) with tabular numeric styling, 4K key-lane accent motif, and crisp micro-interactions.
- [ ] **Step 2:** Implement shared components (`Sidebar`, `FilterBar`, `BeatmapCard` card/table dual modes, `TagPopover`, `BatchActionBar`, `DownloadDrawer`) and global single-instance audio preview hook.
- [ ] **Step 3:** Implement all 5 views (`RecommendView`, `ExploreView`, `TagsView`, `ImportView`, `SettingsView`) and root `App.tsx`.
- [ ] **Step 4:** Run full verification: `npm test`, `npm run typecheck`, `npm run build`, live Electron desktop runtime smoke check, and `npm run build:win` portable Windows build.
- [ ] **Step 5:** Commit (`feat: implement KEYDROP desktop UI and Windows build configuration`).
