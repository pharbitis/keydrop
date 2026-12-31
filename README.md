# KEYDROP — Osu!Mania 谱面批量下载与吃分推荐桌面端

[English README](README.en.md)

> 面向 **osu!mania**（4K 核心，兼顾 7K 与全键数）玩家的开源 Windows 独立桌面客户端。  
> 整合 **AlphaOsu 实时吃分推荐**、**段位 4K 精选吃分库**、**全库原生 mania 检索**、**双层个性化 Tag** 与 **多镜像并发批量下载**，完整支持 **osu! stable（传统版）** 与 **osu! lazer（新版）**。

![KEYDROP 吃分推荐界面预览](docs/screenshots/recommend-light.png)

---

## 核心功能

### 1. 双轨吃分推荐（PP Farm）
- **内置段位 4K 精选库（免登录开箱即用）**：覆盖 `萌新 0–1k`、`进阶 1k–4k`、`6~8 段`、`9~10 段`、`α~β 段`、`γ~δ 段` 六大梯度，提供 45 条 4K 推荐，涉及 42 个难度和 35 个曲包，提供推荐 Mod（`-`/`DT`）、优先级（`优先` / `普通` / `困难` / `极难`）、键型与人工难点短评，支持按分段与特性标签一键批量下歌。
- **AlphaOsu 实时吃分推荐（持久登录）**：无需密码与 OAuth 密钥，仅输入 osu! 用户名直连 `alphaosu.keytoix.vip` 获取个人机器学习吃分推荐（存活概率、预测 Acc、预测 PP、期望 PP 增量），支持按星级、存活概率、键数（4K/7K）、Mod（NM/DT/HT/EZ）筛选与分页加载。登录会话本地持久化，重启软件自动恢复连接，UID 失效自动无感刷新。

### 2. 全库原生 mania 检索（Explore）
- 免密钥检索全量原生 osu!mania 谱面（自动过滤非 mania 转谱 `convert`），支持 `4K` / `7K` / `全键数`、星级区间、BPM 区间、状态（`Ranked` / `Loved` / `Qualified` / `Graveyard`）、自动键型分类（`常规(米)` / `HB(混合)` / `LN(面)`），并原生兼容 osu! 官网搜图语法（如 `key=4 star>5 bpm>180 status=r`）。
- **官网同款多彩难度条 + 悬停即时预览**：复刻 osu! 官方连续星级光谱色系（天蓝 → 亮绿 → 金黄/橙 → 玫红 → 紫罗兰 → 8★+ 黑底金字），鼠标悬停在卡片或表格行的难度条上即可直接浮窗查看全难度星级、键数、BPM、OD/HP 与 LN 占比，无需点击子菜单。
- **内置 10 秒音频试听**：点击任意谱面封面即可直接播放官网试听片段，支持卡片 / 紧凑表格双视图与明 / 暗双主题切换。

### 3. 双层 Tag 与个人歌单（My Tags）

精选、AlphaOsu 推荐和粘贴的难度 ID 按 **BID（难度）和 Mod** 单独勾选、打标、写备注。检索结果、曲包链接和旧版整包标签仍使用 **SID（曲包）**。同曲不同难度可分别收藏，批量下载时自动合并成一个曲包。
- **自动键型标注**：依据单点与长条数量自动计算并展示 LN 占比微条及系统特征标签（`常规(米)`、`HB(混合)`、`LN(面)`、`高密爆发`、`耐力长图`、`短小水图`、`高通过率`）。
- **自定义个人 Tag 与离线歌单**：支持新建彩色自定义 Tag、单曲/批量勾选打标、写个人备注、多 Tag 交集/并集筛选、离线浏览已收藏谱面快照、一键批量下载指定 Tag 下全部未拥有谱面，以及 JSON 备份导入/导出。

### 4. 粘贴批量导入（Quick Import）
- 直接粘贴从腾讯文档练习表、QQ 群曲单、B 站专栏或官网复制的多行链接与数字 ID（支持 `beatmapsets` / `beatmaps` / `b` / `s` 链接、纯 `bid` 列与制表符表格行），自动正则提取、去重、批量反查元数据并对比本地曲库一键下载。

### 5. 三镜像容灾并发下载 & 双客户端（stable / lazer）适配
- **高速稳定下载引擎**：支持 1–5 线程并发（默认 3 并发）与包体积偏好（默认无视频，可选完整包/极简包）；按 **Sayobot（小夜镜像）→ osu.direct → Beatconnect** 自动故障转移，落盘前校验 ZIP 文件头（`PK\x03\x04`）防范镜像错误页假包。
- **无打扰下载抽屉**：加入下载任务后抽屉短暂展开 3.5 秒自动收起（悬停暂停隐藏，手动点击固定展开），不遮挡选歌视野。
- **osu! stable（传统版）**：自动探测本地 `osu!\Songs` 目录并高速扫描已拥有谱面实现自动去重；默认直接下载原始 `.osz` 到 `Songs/` 根目录（进游戏选歌界面或按 `F5` 自动导入），也支持保存到自定义目录或手动解压。
- **osu! lazer（新版）** 支持仅保存、逐个自动发送（间隔 450ms）和从队列批量发送。发送失败时点击重试可直接复用已下载的 `.osz` 文件。

---

### 界面语言

侧栏底部可以切换 English / 中文。中文是默认语言，选择会保存在本地设置中。内置标签、精选短评和服务提示会随语言切换，用户自己创建的 Tag、备注和歌曲内容保持原文。

### 精选库的难度数据

离线时保留谱面类型和人工短评，缺失的 LN 占比、OD、HP 显示为「—」。点击「补全难度数据」可以查询筛选范围内的曲包，只补充对应难度的数据，保留精选条目的 Mod 和星级。切换页面会保留本次打开应用时的筛选、滚动位置和粘贴草稿。

## 快速开始

### 环境要求
- Node.js >= 20（推荐 Node 22+）
- Windows 10 / 11（64 位）

### 安装与运行

```bash
# 克隆仓库
git clone https://github.com/pharbitis/keydrop.git
cd keydrop

# 安装依赖
npm install

# 开发模式（Vite 热更新 + Electron）
npm run dev

# 生产构建并启动桌面端
npm start
```

### 打包为 Windows 独立便携桌面端

```bash
npm run build:win
```

打包完成后可在 `release/win-unpacked/KEYDROP.exe` 直接双击运行。

### 测试与类型校验

```bash
npm run typecheck
npm test
```

---

## 项目结构

```text
osu-mania-downloader/
├── data/
│   └── curated-mania-4k.json          # 内置 4K 段位精选吃分库（45 条推荐）
├── shared/                            # 共享纯 TypeScript 领域层（无 Node/DOM 依赖）
│   ├── types.ts                       # 统一数据模型与 IPC 契约
│   ├── pattern-analyzer.ts            # LN 占比、NPS、通过率与自动键型分析
│   ├── star-color.ts                  # osu! 官方连续星级光谱色系计算
│   ├── search-syntax.ts               # osu! 官网搜图语法解析器
│   └── text-import-parser.ts          # 多行链接/表格/ID 提取与去重
├── electron/
│   ├── main/                          # 主进程引擎（检索、AlphaOsu、下载器、本地库、持久化）
│   └── preload/                       # contextBridge 类型化安全 IPC 桥接
├── src/                               # React 19 + TypeScript + Vite 桌面端界面
└── tests/                             # Vitest 单元测试和集成测试
```

---

## 常见问题（FAQ）

- **为什么 AlphaOsu 提示未收录我的账号？**  
  AlphaOsu 服务端训练数据目前覆盖 osu!mania 世界前 9,999 或国区前 10,000 名玩家。若暂未达到门槛，可直接使用免登录的「段位精选库」，或输入好友/同分段已上榜玩家用户名参考推荐。
- **osu! stable 下载完谱面后如何在游戏里看到？**  
  默认模式会将原始 `.osz` 直接保存到 `osu!\Songs` 根目录，打开 osu! 进入选歌界面（或在选歌界面按一次 `F5`）即可自动导入。
- **osu! lazer 如何批量导入？**  
  在「设置与目录」切换到 `osu! lazer（新版）`，选择自动唤起，或在队列点击「导入 lazer」。也可将已保存的 `.osz` 拖入游戏。「已发送」只表示系统接受了打开请求，KEYDROP 无法直接读取游戏内的导入结果。请在游戏中核实后，在清理队列或退出前点击「确认已导入」，该曲包就会加入去重记录。旧版记录会保留，如有误可在设置中清空。

---

## 致谢与数据源

- [osu!](https://osu.ppy.sh/) — 官方封面与音频试听资源
- [AlphaOsu!](https://alphaosu.keytoix.vip/) — 机器学习 PP 吃分推荐服务
- [Sayobot](https://osu.sayobot.cn/) / [osu.direct](https://osu.direct/) / [Beatconnect](https://beatconnect.io/) — 社区谱面检索与镜像下载源

## License

[MIT](LICENSE)
