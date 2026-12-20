# KEYDROP — Osu!Mania 谱面批量下载与吃分推荐桌面端

面向 **osu!mania**（以 4K 为核心，兼顾 7K 与全键数）玩家的开源 Windows 独立桌面端谱面检索、吃分推荐与批量下载工具。同时支持 **osu! stable（传统版）** 与 **osu! lazer（新版）**。

## 核心特性

- **双轨吃分推荐（PP Farm）**
  - **内置段位 4K 精选库（免登录开箱可用）**：覆盖 `萌新 0–1k`、`进阶 1k–4k`、`6~8 段`、`9~10 段`、`α~β 段`、`γ~δ 段` 六大梯度，内置 45 条已实测核验的经典 4K 谱面，提供推荐 Mod（`-`/`DT`）、优先级（`优先`/`普通`/`困难`/`极难`）、键型与难点短评。
  - **AlphaOsu 实时推荐（持久登录）**：仅凭 osu! 用户名直连 `alphaosu.keytoix.vip` 拉取个人 ML 吃分推荐（存活概率、预测 Acc、预测 PP、期望 PP 增量），支持按星级、存活率、键数与 Mod 筛选及分页；登录态本地持久化，重启软件自动恢复连接（UID 过期自动无感刷新）。
- **全库原生 mania 检索（Explore）**
  - 免密钥检索全量原生 mania 谱面（自动过滤转谱），支持 `4K` / `7K` / `全键数`、星级、BPM、状态（Ranked / Loved / Qualified / Graveyard）、自动键型（`常规(米)` / `HB(混合)` / `LN(面)`）以及官网搜图语法（如 `key=4 star>5 bpm>180 status=r`）。
  - **官网同款多彩难度条 + 悬停预览**：按 osu! 官方星级光谱色系展示全部难度，鼠标悬停即可浮窗查看各难度星级、键数、BPM、OD/HP 与 LN 占比，无需点击子菜单。
- **双层 Tag 与个人歌单（My Tags）**
  - 自动根据单点/长条占比渲染 LN 比例条与系统特征 Tag；支持创建彩色自定义 Tag、写备注、批量打标、多 Tag 交集/并集筛选、离线歌单浏览、一键打包下载某 Tag 下全部未拥有谱面，以及 JSON 导出/导入备份。
- **粘贴批量导入（Quick Import）**
  - 直接贴入腾讯文档表格 `bid` 列、官网 `beatmapsets/b` 链接或 QQ 群曲单，自动提取去重并反查元数据批量下载。
- **多镜像容灾下载 & 双客户端（stable / lazer）适配**
  - 默认 3 并发（1–5 可调）+ 无视频包，按 **Sayobot（小夜镜像）→ osu.direct → Beatconnect** 自动容灾切换，落盘前校验 ZIP 文件头防损坏假包。
  - **osu! stable 模式**：自动探测并高速扫描本地 `Songs/` 标记「已拥有」，默认直接下载原始 `.osz` 到 `Songs/` 根目录（游戏进选歌界面或按 `F5` 自动导入），也支持自动解压或自定义目录。
  - **osu! lazer 模式**：自动探测 `osu!.exe`，下载 `.osz` 后支持按安全间隔自动逐一唤起 osu!lazer 导入，或在队列中一键批量导入 / 打开文件夹拖入游戏窗口，并本地追踪已下载/导入记录防重复下歌。
  - **无打扰下载队列**：加入下载任务后短暂浮现 3.5 秒自动收起（悬停自动暂停隐藏，手动点击则保持展开），不遮挡选歌视野。

## 技术栈与项目结构

- **技术栈**：Electron 35 + React 19 + TypeScript 5.8 + Vite 6 + Vitest 3
- **目录结构**：
  - `shared/`：纯 TypeScript 领域层（类型定义、LN/键型分析、osu! 星级色系、官网语法解析、多行链接提取）
  - `electron/main/`：主进程本地引擎（多源检索、AlphaOsu 客户端、三镜像并发下载调度器、stable/lazer 本地库管理、原子 JSON 持久化）
  - `electron/preload/`：`contextBridge` 类型化安全 IPC 桥接
  - `src/`：React 渲染层（明/暗双主题、卡片/紧凑表格双视图、全局 10 秒音频试听）
  - `data/`：内置 4K 段位精选库 (`curated-mania-4k.json`)
  - `tests/`：Vitest 自动化单元测试套件

## 快速开发与打包

```bash
# 安装依赖
npm install

# 开发模式（Vite 热更新 + Electron）
npm run dev

# 生产构建并启动桌面端
npm start

# 打包为 Windows 免安装便携桌面端（输出至 release/win-unpacked/KEYDROP.exe）
npm run build:win
```

## 测试与类型校验

```bash
npm run typecheck
npm test
```

## 致谢与数据来源

- [osu!](https://osu.ppy.sh/) — 官方封面与 10 秒音频试听资源
- [AlphaOsu!](https://alphaosu.keytoix.vip/) — 机器学习 PP 吃分推荐算法与接口
- [Sayobot](https://osu.sayobot.cn/) / [osu.direct](https://osu.direct/) / [Beatconnect](https://beatconnect.io/) — 社区谱面镜像与检索服务
