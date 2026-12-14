# Osu!Mania 谱面批量下载与吃分推荐桌面端 — 设计规格文档

- **日期**：2026-12-14
- **项目路径**：`e:\geminiProject\osu-mania-downloader`
- **产品形态**：Windows 独立桌面客户端（Electron + React + TypeScript + Vite）
- **核心定位**：面向 osu!mania 玩家（以 4K 为核心，兼顾 7K 与其他键数）的极简、高效谱面检索、吃分推荐、个性化 Tag 管理与多线程批量下载工具，深度适配 osu! stable 本地 `Songs/` 目录。

---

## 1. 目标与范围

### 1.1 核心目标
解决 osu!mania 玩家在官网逐首找图、逐个下载 `.osz` 与手动管理练习谱面繁琐的问题，实现「发现好图 / 吃分图 → 按键型与个人 Tag 精准筛选 → 自动跳过已拥有 → 一键多线程批量下载并导入 osu! stable」的极简闭环。

### 1.2 明确范围（In-Scope）
1. **双轨吃分推荐（PP Farm）**
   - **AlphaOsu 实时推荐**：无需密码与 OAuth，仅输入 osu! 用户名即可直连 `alphaosu.keytoix.vip` 拉取个人 ML 吃分推荐（支持按星级、Mod、存活/上榜概率、破纪录概率、PP 期望筛选排序）；对于未达 AlphaOsu 排名门槛（世界前 9,999 / 国区前 10,000）的账号，清晰提示原因并允许无缝切换内置精选库或输入参考玩家 ID。
   - **内置段位吃分精选库**：开箱即用、免登录，预置整理自《各段位 PP 图列表》与《Osu!Mania 4K 新人指南》的精选 4K 谱面库，按段位/PP 梯度分层（`萌新 0-1k`、`进阶 1k-4k`、`6~8 段`、`9~10 段`、`α~β`、`γ~δ`），包含难度 ID (`bid`)、推荐 Mod (`-`/`DT`)、星级、主键型 (`常规`/`HB`/`LN`)、人工难点短评、定版优先级 (`优先`/`普通`/`困难`/`极难`) 与热门 BP 统计参考。
2. **全库检索（Explore）**
   - 免密钥检索全量原生 osu!mania 谱面（自动过滤非 mania 转谱 `convert`），默认锁定 `4K`，可一键切换 `7K` 或 `全部键数`。
   - 支持关键词（曲名/曲师/谱师/SID/BID）、星级范围、BPM 范围、时长范围、谱面状态（`Ranked`、`Loved`、`Qualified`、`Graveyard`、`全部`）、排序方式（热门游玩/收藏/最新/星级）、自动键型标签筛选，以及兼容 osu! 官网常用搜图语法（如 `key=4 star>5 bpm>180 length<180 status=r`）。
3. **双层 Tag 与个人歌单管理（My Tags）**
   - **系统/社区键型 Tag**：
     - 全库 100% 自动计算：依据单点（`count_circles`）与长条（`count_sliders`）计算 **LN 占比**（`<15%` 标记 `常规(米)`，`15%~40%` 标记 `HB(混合)`，`>=40%` 标记 `LN(面)`）；结合每秒物量（NPS）与时长自动标注 `高密爆发`、`耐力长图`、`短小水图`、`高通过率`。
     - 精选库社区实战 Tag：涵盖 `切`、`叠`、`对拍`、`对切`、`楼梯`、`纵连`、`小叠`、`反键`、`SV`、`JS`、`HS`、`水图`、`尾杀` 等。
   - **玩家自定义 Tag**：支持创建/编辑/删除彩色个人 Tag（内置默认推荐如「待刷PP」「热手图」「手感极佳」「重点练习」）、单张或批量勾选打标、写个人备注、按多 Tag 交集/并集筛选，并一键把任意 Tag 下的所有「未拥有谱面」加入下载队列；支持导出/导入 JSON 备份。
4. **粘贴批量导入（Quick Import）**
   - 支持粘贴任意含 osu! 链接或 ID 的多行文本（`osu.ppy.sh/beatmapsets/{sid}`、`osu.ppy.sh/b/{bid}`、`osu.ppy.sh/beatmaps/{bid}`、纯数字 `bid`/`sid` 列表或从腾讯文档复制的整列数据），自动正则提取、去重、批量反查元数据并对比本地已有曲库，一键批量下载。
5. **多镜像并发下载与 osu! stable 本地引擎**
   - 自动探测本地 osu! stable 安装目录及 `Songs/`，也支持用户手动选择文件夹；高速扫描已有谱面（文件夹前缀 `sid` + 可选 `.osu` 元数据回退），在全界面显示「已拥有」标识并支持一键「隐藏已拥有」与批量下载自动跳过。
   - 并发下载队列（默认 3 并发，1–5 可调），支持包类型选择（`无视频` 默认、`完整包`、`精简版`），主源 **Sayobot** 自动容灾降级至 **osu.direct** 与 **Beatconnect**。
   - 支持 3 种导入模式：自动解压到 `Songs/<sid> <Artist> - <Title>/`（默认，游戏内按 `F5` 即刻生效）、保存 `.osz` 到 `Songs/` 根目录、仅保存 `.osz` 到自定义目录并支持一键打开/唤起导入。
6. **高频交互细节**
   - 卡片与紧凑表格双视图切换；封面一键播放 10 秒音频试听（`https://b.ppy.sh/preview/{sid}.mp3`，全局单实例互斥播放）；底部勾选悬浮批量操作栏；右下角可收起下载进度抽屉；浅色/深色主题切换。

### 1.3 明确不做（Out-of-Scope / YAGNI）
- 不引入 osu! 官方 OAuth 开发者密钥配置流程（免密钥方案已覆盖全部检索、推荐、试听与下载需求）。
- 不内置音频/谱面编辑器或游戏启动器。
- 不实现自动登录腾讯文档抓取受保护私有文档（精选库采用离线内置 JSON + 粘贴导入支持玩家自由扩展最新表格内容）。

---

## 2. 系统架构与目录划分

采用 Electron 安全隔离模型（`contextIsolation: true`、`nodeIntegration: false`、`sandbox: false` 仅限 preload 桥接），将业务拆分为三个清晰边界层：

```text
osu-mania-downloader/
├── data/
│   └── curated-mania-4k.json          # 内置 4K 段位吃分与练习精选库
├── shared/                            # 纯 TypeScript 领域层（主/渲染共享，无 Node/DOM 依赖）
│   ├── types.ts                       # 统一数据模型与 IPC 契约类型
│   ├── pattern-analyzer.ts            # LN 占比、NPS、通过率与自动键型 Tag 计算
│   ├── search-syntax.ts               # osu! 官网搜图语法解析器与过滤条件归一化
│   └── text-import-parser.ts          # 多行链接/BID/SID/表格文本提取与去重
├── electron/
│   ├── main/
│   │   ├── index.ts                   # 窗口生命周期、应用菜单与 IPC 注册入口
│   │   ├── ipc-handlers.ts            # 类型化 IPC 处理器路由
│   │   └── services/
│   │       ├── store.ts               # settings / user-tags / cache / history JSON 持久化
│   │       ├── local-osu.ts           # osu! stable 目录探测、Songs 扫描索引与 ZIP 安全解压
│   │       ├── osu-search.ts          # osu.direct 主检 + Sayobot 降级 + bid→sid 批量反查
│   │       ├── alphaosu.ts            # AlphaOsu Cookie 登录与实时 PP 推荐拉取
│   │       ├── curated-library.ts     # 内置精选库加载、bid 补全与元数据合并
│   │       └── download-manager.ts    # 多镜像并发下载调度器、ZIP 魔数校验与实时进度推送
│   └── preload/
│       └── index.ts                   # contextBridge 安全暴露 window.osuApi
├── src/                               # React 19 + TypeScript + Vite 渲染层
│   ├── App.tsx                        # 主框架：左侧导航 + 顶栏 + 视图切换 + 下载抽屉 + 音频播放器
│   ├── styles/                        # 简洁现代明暗双主题 CSS 变量与排版系统
│   ├── hooks/                         # 本地状态、下载事件订阅、全局试听音频 Hook
│   └── components/
│       ├── Sidebar.tsx                # 导航栏、本地库状态卡、AlphaOsu 账号胶囊
│       ├── FilterBar.tsx              # 键数/星级/BPM/状态/键型/个人 Tag 筛选条
│       ├── BeatmapCard.tsx            # 谱面卡片与紧凑表格行（封面试听、难度展开、Tag 胶囊）
│       ├── TagPopover.tsx             # 单张/批量自定义 Tag 打标与备注弹窗
│       ├── BatchActionBar.tsx         # 底部勾选悬浮栏（批量打标 / 批量下载）
│       ├── DownloadDrawer.tsx         # 可收起并发下载队列面板与历史记录
│       └── views/
│           ├── RecommendView.tsx      # 吃分推荐视图（AlphaOsu 实时 + 内置段位精选双 Tab）
│           ├── ExploreView.tsx        # 全库检索视图
│           ├── TagsView.tsx           # 个人 Tag 与歌单管理视图
│           ├── ImportView.tsx         # 粘贴链接/文本批量解析导入视图
│           └── SettingsView.tsx       # osu! 路径、导入模式、镜像源、备份与主题设置
└── tests/                             # Vitest 单元测试套件
```

### 模块职责与边界说明
| 模块 | 职责 | 依赖 |
| :--- | :--- | :--- |
| `shared/pattern-analyzer.ts` | 根据难度 `circles/sliders/length/playcount/passcount` 计算 `lnRatio`、`nps`、`passRate` 与系统键型 Tag | 无外部依赖 |
| `shared/search-syntax.ts` | 解析用户在搜索框输入的 `key=4 star>5 bpm<=200 status=r` 等官网语法并合并 UI 筛选项 | 无外部依赖 |
| `shared/text-import-parser.ts` | 从任意粘贴文本抽取 `sid`、`bid` 与上下文备注，去重并返回解析摘要 | 无外部依赖 |
| `services/osu-search.ts` | 屏蔽不同镜像 API 字段差异，输出统一 `BeatmapSetItem`；执行 `bid → sid` 批量解析并复用本地缓存 | `store.ts`, `pattern-analyzer.ts` |
| `services/alphaosu.ts` | 封装 AlphaOsu 会话管理与参数序列化，统一映射接口错误码（如未入榜提示） | `osu-search.ts` |
| `services/local-osu.ts` | 扫描本地 `Songs/` 建立 `ownedSids`/`ownedBids` 索引；安全解压 `.osz` 或触发系统导入 | Node `fs/path`, `adm-zip` |
| `services/download-manager.ts` | 管理有界并发队列、镜像故障转移、`.part` 写入、ZIP 头校验与导入落盘，推送状态事件 | `local-osu.ts`, `store.ts` |

---

## 3. 核心数据模型与外部接口契约

### 3.1 统一领域模型（`shared/types.ts`）
```ts
export type MapStatus = 'ranked' | 'qualified' | 'loved' | 'approved' | 'pending' | 'wip' | 'graveyard';
export type PatternCategory = 'rice' | 'hb' | 'ln';
export type ImportMode = 'extract_to_songs' | 'save_osz_to_songs' | 'save_osz_to_dir';
export type MirrorId = 'sayobot' | 'osudirect' | 'beatconnect';
export type PackageVariant = 'novideo' | 'full' | 'mini';

export interface BeatmapDiff {
  bid: number;
  sid: number;
  version: string;
  mode: 'mania' | 'osu' | 'taiko' | 'fruits';
  keys: number;              // mania 中对应 CS（如 4、7）
  stars: number;
  bpm: number;
  lengthSec: number;
  od: number;
  hp: number;
  circles: number;           // 单点（米）
  sliders: number;           // 长条（面/LN）
  lnRatio: number;           // sliders / max(1, circles + sliders)
  nps: number;               // (circles + sliders) / max(1, lengthSec)
  playcount: number;
  passcount: number;
  passRate: number;
  patternCategory: PatternCategory;
  autoTags: string[];        // 自动生成的中文键型标签
}

export interface BeatmapSetItem {
  sid: number;
  title: string;
  titleUnicode?: string;
  artist: string;
  artistUnicode?: string;
  creator: string;
  status: MapStatus;
  bpm: number;
  playCount: number;
  favouriteCount: number;
  coverUrl: string;          // https://assets.ppy.sh/beatmaps/{sid}/covers/card.jpg
  previewUrl: string;        // https://b.ppy.sh/preview/{sid}.mp3
  sourceTags: string[];
  diffs: BeatmapDiff[];      // 仅保留原生 mania 难度，按星级升序排列
  owned?: boolean;           // 由本地 Songs 索引实时注入
  curatedMeta?: CuratedEntry;
  alphaMeta?: AlphaOsuRecItem;
}

export type CuratedTier = 'beginner_0_1k' | 'advance_1k_4k' | 'dan_6_8' | 'dan_9_10' | 'dan_alpha_beta' | 'dan_gamma_delta';
export type CuratedPriority = '优先' | '普通' | '困难' | '极难';

export interface CuratedEntry {
  bid: number;
  sid?: number;
  title: string;
  version: string;
  tier: CuratedTier;
  mod: '-' | 'DT' | 'HT' | 'EZ';
  stars: number;
  patternType: '常规' | 'HB' | 'LN';
  tags: string[];            // 社区人工标签（如 对拍、切、面叠、楼梯、纵连、SV、水图）
  note: string;              // 人工难点短评
  priority: CuratedPriority;
  bpCount?: number;
  avgPp?: number;
}

export interface AlphaOsuRecItem {
  bid: number;
  sid?: number;
  title: string;
  version: string;
  mod: string;
  stars: number;
  passPercent: number;       // 存活/上榜概率 (0–100)
  newRecordPercent: number;  // 破纪录概率 (0–100)
  expectedPpGain: number;    // 预期 PP 增量
  estimatedPp?: number;
}
```

### 3.2 已实测验证的外部接口契约
1. **全库检索与元数据**：
   - **主源 `osu.direct`**：
     - 检索：`GET https://osu.direct/api/v2/search?mode=3&amount={n}&offset={o}&status={status}&sort={sort}&query={kw}`
     - 按 `bid` 反查：`GET https://osu.direct/api/v2/b/{bid}`
     - 按 `sid` 查询：`GET https://osu.direct/api/v2/s/{sid}`
   - **CN 快速降级源 `Sayobot`**：
     - 检索：`POST https://api.sayobot.cn/?post`（Body：`{ cmd: "beatmaplist", limit, offset, type: "search", mode: 8, class, keyword, stars, cs, bpm, length }`）
     - 元数据与 `bid → sid` 反查：`GET https://api.sayobot.cn/v2/beatmapinfo?K={id}&T={0|1}`（`T=0` 按 `sid`，`T=1` 按 `bid`）
   - 统一强制过滤：`beatmaps` 中只保留 `mode === 'mania'` 且 `!convert` 的原生 mania 难度；若指定键数（如 `4K`）或星级范围，在服务端参数之外额外做客户端精准二次过滤，确保结果零误差。
2. **AlphaOsu 吃分推荐**：
   - 配置检查：`GET https://alphaosu.keytoix.vip/api/v1/config`
   - 用户名登录：`POST https://alphaosu.keytoix.vip/api/v1/login`（Body：`{ username }`，主进程保存 `Set-Cookie` / Token）
   - 获取推荐：`GET https://alphaosu.keytoix.vip/api/v1/self/maps/recommend`（参数：`gameMode=3`, `rule=4`, `passPercent`, `newRecordPercent`, `difficulty`, `keyCount`, `mods`, `current`, `pageSize`）
3. **`.osz` 多镜像下载（自动故障转移顺序）**：
   - `sayobot`：`https://dl.sayobot.cn/beatmaps/download/{novideo|full|mini}/{sid}`（CN 实测 ~125ms）
   - `osudirect`：`https://osu.direct/api/d/{sid}`（无视频附 `?noVideo=1`）
   - `beatconnect`：`https://beatconnect.io/b/{sid}`
   - 封面图：`https://assets.ppy.sh/beatmaps/{sid}/covers/card.jpg`（失败时自动回退本地渐变占位卡）
   - 10 秒音频试听：`https://b.ppy.sh/preview/{sid}.mp3`

---

## 4. 本地持久化与数据流

所有持久化文件存放在 Electron `app.getPath('userData')` 下，采用「写临时文件再 `rename`」的原子写入机制，防止异常退出损坏 JSON：

| 文件名 | 内容 | 策略 |
| :--- | :--- | :--- |
| `settings.json` | `osuDir`、`songsDir`、`downloadDir`、`importMode`、`preferredMirror`、`packageVariant`、`concurrency`、`theme`、`alphaUsername`、`defaultKeyCount` | 启动加载，设置变更即时原子保存 |
| `user-tags.json` | 自定义 Tag 列表（`id`, `name`, `color`）、按 `sid` 索引的 `tagIds` + `note` + 谱面轻量快照（`title`, `artist`, `creator`, `keys`, `stars`, `coverUrl`） | 离线可浏览；支持一键导出/导入备份 JSON |
| `metadata-cache.json` | `bidToSid` 映射表与精简 `BeatmapSetItem` 缓存（TTL 7 天，上限 3,000 条 LRU 淘汰） | 加速精选库、AlphaOsu 与批量导入解析 |
| `download-history.json` | 最近 500 条下载完成/失败记录（`sid`, `title`, `mirror`, `sizeBytes`, `targetPath`, `timestamp`, `status`） | 队列面板可查看历史与一键重下 |

### 核心下载数据流
1. 用户勾选若干谱面（或点击某 Tag / 段位下的「批量下载未拥有」）→ 前端调用 `window.osuApi.downloads.enqueue(items)`。
2. `DownloadManager` 过滤掉当前已在队列中或（当勾选“跳过已拥有”时）已在 `localOsu.ownedSids` 中的条目。
3. 调度器按 `concurrency`（默认 3）并行拉取：
   - 依次尝试 `[preferredMirror, ...其余可用镜像]`；
   - 流式写入 `<tempDir>/<sid>.osz.part`，每 200ms 节流广播一次 `downloads:progress` 事件给渲染层；
   - 校验响应状态 `200`、字节数 `> 1024` 且前 4 字节为 ZIP 魔数 `50 4B 03 04`（防止镜像报错 HTML 混入）；
   - 按 `importMode` 完成落盘：
     - `extract_to_songs`：清理文件夹名非法字符后，安全校验 ZIP 内路径（拒绝 `..` 与绝对路径）并解压到 `<songsDir>/<sid> <Artist> - <Title>/`，删除临时 `.part`；
     - `save_osz_to_songs`：重命名移动到 `<songsDir>/<sid> <Artist> - <Title>.osz`；
     - `save_osz_to_dir`：重命名移动到 `<downloadDir>/<sid> <Artist> - <Title>.osz`。
   - 立即将 `sid` 写入 `localOsu` 内存索引并向渲染层广播 `localOsu:updated`，界面卡片秒变「已拥有」。

---

## 5. 容错与边界处理

| 场景 | 处理策略 |
| :--- | :--- |
| 镜像返回 403/429/5xx、超时或 HTML 错误页 | ZIP 魔数与状态校验拦截 → 自动退避 500ms 并切换下一镜像；三源均失败则标记任务为 `failed` 并展示明确原因，支持一键全部重试 |
| AlphaOsu 用户名未达榜单门槛 / 网络不可达 | 捕获服务端消息并转为友好中文提示，不阻塞页面；提供「切换内置段位精选库」与「更换参考用户名」按钮 |
| 未检测到本地 `osu!` 目录或权限受限 | 首次启动自动尝试 `%LOCALAPPDATA%\osu!` 与常见路径；若未找到，自动默认切到 `save_osz_to_dir`（下载至 `Documents/osu-mania-downloads`），并在顶栏提供温和的一次性配置提示 |
| `Songs/` 下存在非标准命名的文件夹 | 第一阶段极速扫描目录前缀数字（毫秒级）；对非数字前缀文件夹异步读取其首个 `.osu` 文件头部的 `BeatmapSetID:`，不阻塞首屏启动 |
| Windows 文件名非法字符与超长路径 | 统一过滤 `<>:"/\|?*` 及尾随点/空格，文件夹名截断至 120 字符内 |
| 批量粘贴包含无效/混合文本与重复 ID | 正则容错提取并报告「识别 X 条有效 ID，去重 Y 条，跳过已拥有 Z 条」，部分反查失败的 ID 单独列出原因而不中断其余下载 |

---

## 6. 测试、验证与交付计划

1. **单元测试（Vitest）**：
   - `pattern-analyzer.test.ts`：覆盖纯米、混合 HB、纯面 LN、高密爆发、耐力长图、零长度除零保护等边界。
   - `search-syntax.test.ts`：覆盖官网搜图语法（`key=4 star>5.2 bpm>=180 length<150 status=r`）及中英文关键词混合解析。
   - `text-import-parser.test.ts`：覆盖官网 `beatmapsets` / `b` / `beatmaps` 链接、纯 `bid` 列、含中文备注的多行混合文本与去重逻辑。
   - `local-osu.test.ts`：使用临时目录验证标准前缀扫描、非标准目录 `.osu` 元数据解析、文件名清洗、正常 `.osz` 解压与 Zip Slip 路径穿越拦截。
   - `download-manager.test.ts`：使用 Mock HTTP 流测试并发限流、三镜像容灾切换、HTML 假包拦截、取消与重试逻辑。
   - `store.test.ts`：测试原子写入、Tag 增删改查、导入/导出 JSON 与损坏文件降级恢复。
2. **类型校验与构建验证**：
   - `npm run typecheck`（覆盖 `shared`、`electron`、`src` 三个 TypeScript 工程）零报错；
   - `npm test` 全部单元测试通过；
   - `npm run build` 验证 Vite 渲染层 + Electron 主进程/Preload 构建产物完整。
3. **桌面端联调与打包交付**：
   - 启动真实 Electron 窗口验证主流程（全库 4K 检索、内置段位库筛选、AlphaOsu 接口调用、自定义 Tag 打标与刷新持久化、本地目录扫描、真实 `.osz` 下载与解压校验）；
   - 配置 `electron-builder`（`npm run build:win`），生成 Windows 免安装便携桌面目录（`win-unpacked`）与可执行程序。
