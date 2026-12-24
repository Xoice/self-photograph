# XOICE / self_photograph

个人摄影展示站（品牌 Xoice），前后端分离单仓项目，包含对外展示网站和单管理员后台。

当前主要在本地开发与运行，暂未部署到云服务器（仓库内保留了部署手册 `云服务.md` 备用）。

## 你能做什么

### 访客（公开站点）

- **首页 `/`**：六大区块——Hero（Three.js 银河拱桥与流星动效，低功耗设备/减少动态效果时降级为精选封面背景）、个人简介（Bio）、精选画廊横滚、影视作品、摄影研学、联系方式。精选横滚支持组图：同一作品可有多张精选图相邻展示。
- **画廊 `/gallery` 与 `/gallery/:slug`**：按分类筛选作品、分页浏览；画廊展墙支持组图（封面保底展示，同作品多张图相邻排列并带位置序号）。详情页展示封面大图与按顺序铺开的组内其余图片（共 N 张），支持大图灯箱翻阅整组（左右切换、键盘与手势操作）、分享链接。
- **摄影研学 `/workshops` 与 `/workshops/:slug`**：查看活动亮点、行程、费用说明，在线提交报名（同一手机号不能重复报名同一活动，满员后自动拦截；被取消的报名可重新报名）。
- **联系表单**：提交联系方式与留言到后台线索库。
- **旧链接兼容**：`/photographystudy/kenya-expedition` 自动跳转到真实研学 `/workshops/kenya-wildlife-expedition`。

### 管理员（后台 `/admin`）

后台入口：`http://localhost:5173/admin/login`。

- **概览 Dashboard**：作品、视频、研学、媒体等统计与快捷入口。
- **作品管理**：增删改查、分类筛选、拼音自动生成 slug（支持查重与冲突后缀）、封面与缩略图上传裁剪、拍摄信息（日期/地点/器材）、精选/发布开关、关键词搜索；支持组图上传与管理——本地批量上传跳过逐张裁剪保留原画幅、媒体库多选图片，可指定组内某张为封面（默认回退组内首张），逐张勾选「首页精选」与「画廊展墙」，作品级「精选」作为整组上首页的总开关。
- **分类管理**：画廊分类的增删改查、排序、显示隐藏与层级关系。
- **视频管理**：视频条目维护，首次发布自动记录 `publishedAt`（后续编辑不会覆盖首次发布时间）；B 站跳转链接在「站点配置」维护。
- **研学管理**：活动增删改查，亮点/行程/费用子项独立编辑（自动防抖保存 + 失败提示 + 未保存离开保护）。
- **线索管理**：联系线索状态流转（`new` 新线索 / `read` 已读 / `replied` 已回复 / `archived` 已归档）、关键词搜索；研学报名记录查看与状态管理（`new` 待处理 / `contacted` 已联系 / `confirmed` 已确认 / `cancelled` 已取消，取消自动释放名额）。
- **媒体库**：上传（自动压缩与三档 WebP 变体生成）、浏览、搜索、重命名、删除（同步删除磁盘原图与变体），也可一键为历史图片补齐变体。
- **站点配置**：品牌名、Hero 标题/副标题、个人简介与简介配图、联系电话/邮箱/微信、所在地、B 站空间链接、页脚文案。
- **账号设置**：修改管理员邮箱和密码。

## 图片加载与变体机制

上传图片时后端会保留原图，并用 sharp 生成三种 WebP 尺寸：

| 档位 | 宽度 | 用途 |
|------|------|------|
| `thumbnail` | 400px | 列表卡片、首页画廊横滚卡 |
| `medium` | 1200px | 简介配图、详情正文图、降级场景 Hero 背景 |
| `detail` | 2400px | 灯箱大图查看 |

所有静态图片和缩略图统一从 `apps/api/uploads/` 提供访问，前端通过响应式 `srcSet` 按屏幕尺寸挑选合适档位，避免列表页直接加载几 MB 的原图。作品组图内的每张图片各自拥有独立变体（列表格用 `thumbnail`、详情铺图用 `medium`、灯箱翻阅用 `detail`）；未建组图的旧作品仍按封面单图展示，无需额外迁移数据。

如果历史图片缺少变体，登录后台调用（或在后台媒体库操作）：
`POST /api/v1/admin/media/generate-variants`。它会扫描 `apps/api/uploads` 中未入库的原图补建记录并生成缺失的 WebP 文件。

## 技术栈

- 前端：rolldown-vite（Vite 兼容构建器）+ React 19 + TypeScript + MUI 7（深色主题，暖琥珀主色 `#E0A458`）+ GSAP + Lenis + React Three Fiber / Three.js + Axios + TanStack Query + React Hook Form + Zod
- 后端：NestJS 10 + Prisma 6 + JWT + bcryptjs + Multer 2 + sharp + sanitize-html + Helmet + Throttler
- 数据库：SQLite（`apps/api/prisma/dev.db`，开箱即用）
- 媒体存储：本地磁盘 `apps/api/uploads/`

## 快速启动（本地）

要求：Node.js >= 20、npm。

### 1. 安装依赖

```bash
npm install
cd apps/api && npm install
```

### 2. 配置环境变量

根目录 `.env`（前端）：

```env
VITE_API_BASE_URL=/api/v1
VITE_SITE_URL=http://localhost:5173
VITE_USE_MOCK=false
```

- `VITE_API_BASE_URL`：设为 `/api/v1` 时走 Vite 代理转发到 3000 端口；也可直接写 `http://localhost:3000/api/v1`。
- `VITE_SITE_URL`：用于分享链接与 og:url / og:image 拼接。
- `VITE_USE_MOCK=true` 时不连后端，使用内置 Mock 数据（仅用于纯前端预览，Mock 代码不会打进生产包）。

`apps/api/.env`（后端）：

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=file:./dev.db
JWT_SECRET=dev-secret-key-change-in-production
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
```

可选变量：`TRUST_PROXY`（放在 Nginx 等反向代理后面时设为 `1`）、`UPLOADS_DIR`（自定义上传目录绝对路径，默认 `apps/api/uploads`）。

> 安全提醒：`NODE_ENV` 只要不是 `development`，后端强制要求非默认的强 `JWT_SECRET`，否则启动即退出。生产环境初始化种子数据还必须显式设置 `SEED_ADMIN_PASSWORD`。

### 3. 初始化数据库

在 `apps/api/` 目录执行：

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

种子数据包含默认管理员（`admin@xoice.com` / `admin123`）、默认站点配置、示例分类、视频和研学活动。seed 的封面使用外部占位图链接，不是本地媒体。

### 4. 启动前后端

开两个终端：

```bash
# 终端 1：后端（http://localhost:3000）
cd apps/api
npm run start:dev

# 终端 2：前端（http://localhost:5173）
npm run dev
```

健康检查：`http://localhost:3000/health`。

## 构建与检查

```bash
# 前端（根目录）
npm run build      # tsc -b && vite build，产物在 dist/
npm run lint       # eslint

# 后端（apps/api/）
npm run build      # nest build，产物在 apps/api/dist/
```

仓库当前未配置持久化的单元测试或 `test:e2e` 脚本；如需改后端接口，建议启动服务后用 curl 或临时脚本实测关键路径。

## 目录结构

```text
self_photograph/
├─ src/                        # 前端站点与后台页面
│  ├─ api/                     # Axios 客户端与 8 个 API 模块
│  ├─ components/              # 布局、UI、Three.js 组件
│  ├─ contexts/                # 登录态、未保存变更保护
│  ├─ hooks/                   # TanStack Query hooks
│  ├─ mocks/                   # Mock 数据与适配器
│  ├─ pages/                   # Home / Gallery / Workshops / Admin
│  ├─ theme/                   # MUI 主题（#E0A458）
│  ├─ types/api.ts             # 全部业务类型定义
│  └─ utils/                   # 滚动、动效、图片变体、安全外链等工具
├─ apps/api/                   # NestJS 后端
│  ├─ prisma/                  # schema、migrations、seed、dev.db
│  ├─ src/modules/             # auth/site/gallery/videos/workshops/leads/media/health
│  └─ uploads/                 # 本地上传原图与 WebP 变体（不入 git）
├─ public/                     # robots.txt、sitemap.xml
├─ docs/                       # 规划、前端、后端、接口详细文档
├─ docker-compose.yml          # PostgreSQL 16 容器（仅备用，需配合改 schema）
├─ AGENTS.md                   # 面向 AI 助手的工程规范
├─ 工作.md                     # 项目工作日志
├─ 问题.md                     # 审查问题追踪与未决清单
└─ 云服务.md                   # 云服务器部署手册（备用）
```

## 当前已知限制与后续方向

- **JWT 吊销**：修改密码或邮箱后，已签发的旧 JWT 在过期前（默认 7 天）仍有效，尚无 token 版本吊销机制（`问题.md` O29）。
- **限流存储**：Throttler 默认使用内存存储，单实例本地/单服务器部署足够；多实例部署需在 Nginx 层限流。
- **视觉与体验优化候选**：`/gallery` 列表瀑布流布局、首页各区块入场动画节奏差异化。
- **后台数据请求**：部分后台页面仍直接调用 `apiClient`，尚未全部统一为 TanStack Query hooks。
- **未配置 CI/CD 与测试脚本**：后续可按需引入 Vitest / Playwright 持久化测试与 GitHub Actions。
- **切 PostgreSQL 或云存储**：`schema.prisma` 当前固定为 SQLite；如未来重新上云，需先改 `provider` 为 `postgresql` 并验证迁移（详见 `docs/03-后端文档.md`），再按 `云服务.md` 操作并收紧安全项。

## 文档导航

- `AGENTS.md` — 给 AI 助手的工程规则与陷阱说明
- `docs/01-项目规划.md` — 项目定位、业务域、路线图
- `docs/02-前端文档.md` — 前端模块、路由、数据流与约束
- `docs/03-后端文档.md` — 后端模块、数据库模型、配置与安全机制
- `docs/04-API接口文档.md` — 完整接口契约
- `云服务.md` — 云服务器部署步骤（当前备用）
- `工作.md` / `问题.md` — 工作日志与问题清单
