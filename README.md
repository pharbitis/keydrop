# KEYDROP — Osu!Mania 谱面批量下载与吃分推荐桌面端

面向 **osu!mania**（以 4K 为核心，兼顾 7K 与全键数）玩家的独立 Windows 桌面端谱面下载与管理工具。结合 **AlphaOsu 实时吃分推荐**、**内置段位 4K 精选库**、**自动键型与个性化 Tag 体系**、**三镜像自动容灾并发下载** 以及 **osu! stable 本地 `Songs/` 去重与一键导入**。

## 核心特性

- **双轨吃分推荐（PP Farm）**
  - **段位精选吃分库（免登录开箱可用）**：按 `萌新 0–1k`、`进阶 1k–4k`、`6~8 段`、`9~10 段`、`α~β 段`、`γ~δ 段` 梯度分类，内置 42 首真实校验过的经典 4K 谱面，含推荐 Mod (`-`/`DT`)、星级、优先级 (`优先`/`普通`/`困难`/`极难`)、社区键型标签与难点短评。
  - **AlphaOsu 实时推荐**：输入 osu! 用户名（免密码）直连 `alphaosu.keytoix.vip` 拉取个人 ML 吃分推荐（星级、存活概率、破纪录概率、PP 增量期望）；未入 AlphaOsu 排名门槛时提供友好降级引导。
- **全库原生 mania 检索（Explore）**
  - 免密钥检索全量原生 mania 谱面（自动过滤转谱），支持 `4K`/`7K`/`全键数`、星级、BPM、状态（Ranked / Loved / Qualified / Graveyard）、自动键型（`常规(米)` / `HB(混合)` / `LN(面)`）以及官网搜图语法（如 `key=4 star>5 bpm>180 status=r`）。
- **双层 Tag 与个人歌单（My Tags）**
  - 自动依据单点/长条比与密度标注键型与 LN 占比条；支持自由创建彩色自定义 Tag、写个人备注、多 Tag 交集/并集筛选、离线浏览歌单快照、一键打包下载某 Tag 下全部未拥有谱面，以及 JSON 导出/导入备份。
- **粘贴批量导入（Quick Import）**
  - 支持从腾讯文档表格、QQ 群或官网复制多行链接 / `bid` / `sid`，自动提取去重并批量反查下载。
- **多镜像高并发下载 & osu! stable 深度集成**
  - 自动探测本地 `osu!\Songs` 扫描已有谱面，批量下载自动跳过已拥有。
  - 默认 3 并发（1–5 可调）与无视频包偏好，自动按 **Sayobot（小夜镜像）→ osu.direct → Beatconnect** 顺次容灾切换，落盘前校验 ZIP 文件头防假包。
  - 支持下载后自动安全解压至 `Songs/`（游戏内按 `F5` 即刻生效）、保存 `.osz` 至 `Songs/` 或自定义目录。

## 快速运行与打包

```bash
# 安装依赖
npm install

# 生产构建并启动独立桌面客户端
npm start

# 开发模式启动（Vite 热更新 + Electron）
npm run dev

# 打包为 Windows 独立便携桌面端（输出至 release/win-unpacked/KEYDROP.exe）
npm run build:win
```

## 测试与类型校验

```bash
npm test
npm run typecheck
```
