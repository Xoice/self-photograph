# AGENTS.md

本文件面向 AI 编码助手，规定本仓库的工程约束、常见陷阱与协作规范。面向使用者的启动与功能说明见 `README.md`。

## 项目与技术栈

`self_photograph`（品牌 Xoice）是个人摄影展示站：单仓前后端分离、单管理员后台。

| 层次 | 技术 |
|------|------|
| 前端 | rolldown-vite + React 19 + TypeScript + MUI 7 + GSAP + Lenis + R3F/Three |
| 数据层 | Axios + TanStack Query + React Hook Form + Zod |
| 后端 | NestJS 10 + Prisma 6 + JWT + bcryptjs + Multer 2 + sharp + sanitize-html |
| 数据库 | 当前 `schema.prisma` 固定 `provider = "sqlite"`（开发用 SQLite） |
| 媒体存储 | 本地 `apps/api/uploads/`（原图 + WebP 变体），生产可切云存储 |

环境要求：Node.js >= 20、npm（不要用 pnpm/yarn）。

## 目录与关键文件

- `/src` — 前端：`pages/`（公开页与 `/admin` 后台）、`components/`、`hooks/`（TanStack Query）、`api/`（8 个模块 + `client.ts`）、`types/api.ts`（全部业务类型）、`theme/index.ts`、`mocks/`
- `/apps/api` — 后端 NestJS：`src/modules/`（auth / site / gallery / videos / workshops / leads / media / health）、`src/common/`、`prisma/`（schema、6 个迁移、seed、dev.db）
- 媒体目录由 `apps/api/src/common/utils/uploads.ts` 的 `uploadsDir` 统一定义（默认 `apps/api/uploads`，支持环境变量 `UPLOADS_DIR` 覆盖）
- 部署手册：`云服务.md`（当前为备用参考，非近期执行计划）

## 常用命令

前端（根目录）：

```bash
npm run dev          # http://localhost:5173（/api、/uploads 代理到 localhost:3000）
npm run build        # tsc -b && vite build
npm run lint         # eslint .
```

后端（`apps/api/`）：

```bash
npm run start:dev    # http://localhost:3000（健康检查 /health，接口前缀 /api/v1）
npm run build        # nest build（使用 tsconfig.build.json）
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed  # 非 production 默认 admin@xoice.com / admin123；production 必须传 SEED_ADMIN_PASSWORD
```

注意：仓库当前没有配置 `test:e2e` npm script，也没有持久化的 Playwright 配置；验证以 `build`、`lint`、真实接口 curl 和临时浏览器脚本实测为准，临时脚本/截图跑完即删。

## 常见陷阱（改动前必读）

### 前端

- **Lenis 与 GSAP 高危**：`src/App.tsx` 创建 Lenis 并同步 `ScrollTrigger.update`；不要移除 Lenis 或破坏其他 Section 的 ScrollTrigger。`GallerySection` 横向滚动当前是原生 `position: sticky` + rAF `translateX`（**不是** GSAP pin），改动后仍需实测横滚。
- **Hero 首屏规则**：满足 `canvasEligible && !reducedMotion` 时，Hero 直接首帧挂载 `HeroCanvas`，`HeroFallback` 深色渐变垫底，**不得**再拉精选作品背景图或恢复图片 `onLoad` 门控（会引入 1~2 秒闪图）；只有低功耗或减少动态效果的降级分支才拉 1 条精选封面且用 `medium` 档。
- **原画幅字段（画廊不裁切依赖）**：后端 `coverImageVariants` / `imageVariants` 现已携带 `width`/`height`（原图像素尺寸，外链图或缺 MediaAsset 时为 `null`）；前端卡片与详情用 `getImageAspectRatio(variants, fallback)` 读取比例避免硬裁横幅作品，不要退回写死 `aspectRatio` 裁一切。
- **图片变体必须走对档位**：
  - 卡片/列表优先 `thumbnail`（400w）或按场景用 `medium`（1200w），`srcSet` 用 `getImageSrcSet(variants, preferred)` 裁剪候选，避免浏览器挑到 1200w/2400w。
  - 灯箱当前图与相邻预加载用 `detail`，不要预加载 `original`（原图可达数 MB ~ 10MB）。
  - 外链图（picsum 等）没有 `*ImageVariants`（为 `null`），会回退原 URL，不要因此报错或隐藏图片。
  - `via.placeholder.com` 历史地址由 `ResponsiveImage` 替换为内嵌透明占位。
- **API 客户端已解包**：`src/api/client.ts` 响应拦截器直接返回 `body.data`，API 函数返回领域对象，**不要再取 `.data`**。401 会清 `localStorage.auth_token` 并派发 `auth:unauthorized`。
- **上传不要手动设 Content-Type**：`client.ts` 检测到 `FormData` 会自动删除 `Content-Type` 让浏览器生成 boundary。
- **上传组件链路固定**：`ImageUploader` -> `ImageCropper` -> `MediaBrowser`，不要另建上传链路。
- **类型统一在 `src/types/api.ts`**：后端返回字段变更（如 `bioImageVariants`）必须同步这里。
- **Mock 模式**：`VITE_USE_MOCK=true` 时 `client.ts` 通过动态 `import('@/mocks')` 挂载 AxiosAdapter，不进生产 bundle。
- **字体加载**：Google Fonts 样式表由 `App.tsx` useEffect 动态注入（不要在 `index.html` 恢复阻塞式 `<link rel="stylesheet">`，也不要写内联 `onload`——会被 CSP `script-src 'self'` 拦截）。
- **SEO meta 唯一来源**：`og:*`/`description`/`twitter:*` 统一由 `SEOHead`（react-helmet-async）注入，`index.html` 不重复声明静态 og/description 标签（避免客户端渲染后 meta 重复）。
- **主题色**：暖琥珀 `#E0A458`（`src/theme/index.ts`），不要回退到荧光绿 `#CCFF00` 或 `#b3e600`。
- **按钮与材质规范**：
  - 按钮统一三级变体：`variant="contained"`（主行动，每屏少量，琥珀实心深字）、`variant="outlined"`（次行动细灰框）、`variant="text"`（行内轻量/返回，无边框）。**凡是主提交按钮（如弹窗保存、提交报名）必须显式写 `variant="contained"`**，不要省略（省略会变成默认 text 透明按钮）；删除确认用低饱和砖红（参考 `ConfirmDialog.tsx`），不要用强发光阴影或 `50px` 大胶囊圆角（按钮统一 `borderRadius: 0`）。
  - Paper / Card / Dialog 已在主题中关闭 MUI `backgroundImage` 白色高光罩层（`background.paper` 为 `#101010`、`background.default` 为 `#060606`），组件写背景色时用 `background.default` / `background.paper` 或 `#101010`，不要自创多种偏色灰黑。
- **标签统一用 `TagChip`**：公开站标签/角标使用 `src/components/ui/TagChip.tsx`（`media` 深黑压图、`neutral` 细线标签、`accent` 琥珀强调、`muted` 中性灰），不要用高饱和橙红/翠绿胶囊或亮红亮绿 `0.9` 实底状态角标。
- **字体与标题排印规则**：
  - 主题已去掉 `responsiveFontSizes` 包装：MUI `Typography` 带 `variant="h1~h6"` 时**必须显式写 `sx.fontSize` 响应式对象**（如 `{ xs: '2rem', md: '3rem' }`），否则会显示 MUI 默认基准字号（h1 96px、h2 60px、h6 20px）。
  - Google Fonts 已请求 `300~700` 全字重，`fontWeight: 500/600` 均为真实字重，不要假设 600 会退化；按钮字体栈已含 `Noto Sans SC`，不要在局部 Button 覆盖掉它。
  - 区块 H2 统一规范：中文主标 `{ xs: '2rem', md: '3rem' }` 字重 600 + 英文小副标（Space Grotesk、500、`{ xs: '1.05rem', md: '2rem' }`、色 `text.secondary`），标题文案直接写清楚大小写，**不要给中文标题套 `uppercase` 或负字距**（中文/详情标题字距用 `0~0.02em`）。
  - 文本中的 `&` 由后端 `sanitize.ts` 直接存原文（React 文本节点自动转义），前端直接渲染字符串即可，不要手动拼 `&amp;` 实体。
- **旧兼容入口**：`src/pages/KenyaExpedition.tsx` 文件保留不删，但路由 `/photographystudy/kenya-expedition` 在 `App.tsx` 中已改为 `<Navigate to="/workshops/kenya-wildlife-expedition" replace>`。
- **弹层滚动锁**：所有 MUI Dialog/Drawer 打开时背景 Lenis 由 `src/components/ModalScrollLockBridge.tsx` 自动 `stop()/start()`（且 Lenis `prevent` 放行弹窗内部滚动），新增弹窗无需再手动 stop Lenis。
- **错误提示**：面向用户的错误提示统一使用 `src/utils/error.ts` 的 `getFriendlyErrorMessage`，不要直接渲染 `err.message`（会露出 Axios 英文报错）；表单汇总用 `formValidation.ts` 的 `summarizeFieldErrors`（含中文字段名）。
- **媒体删除保护**：后端 `deleteMedia` 会检查作品封面/缩略图、作品组图子表（`GalleryWorkImage.url`）、研学封面、简介肖像引用，有引用返回 409，前端删除确认弹窗内展示原因。
- **作品组图规则**：`GalleryWork.images`（`GalleryWorkImage` 子表，按 `sortOrder` 排序，`url` 组内去重）非空时为组图；封面取组内指定图（`coverImage`），未指定或不在组内自动回退第 1 张；旧作品无子表记录时按单图封面兼容。作品级 `isFeatured` 是首页精选总开关，组内逐张 `isFeatured` 控制上首页精选横滚（接口 `GET /gallery/works/featured-images`），`inGallery` 控制上 `/gallery` 展墙且封面必在（接口 `GET /gallery/works/wall-items`，分页按作品口径）。后台编辑走 `GET /admin/gallery/works/:id` 拉取完整组图，批量上传跳过逐张裁剪保留原画幅，媒体库 `MediaBrowser` 通过 `multiple` 开启多选。详情页灯箱翻整组用的是 `detail` 变体，勿回退预加载 `original`。
- **后台 watch 陷阱**：本机 `nest start --watch` 曾出现只编译 `dist` 却不重启子进程的情况（改后端代码后接口仍是旧逻辑）。验证后端改动前若发现接口行为没变，检查 `dist/main` 子进程启动时间或重启后端，不要用真实数据破坏性接口在未确认新代码已生效时做验证。

### 后端

- **上传目录必须统一走 `uploadsDir`**：静态服务（`main.ts`）、Multer 落盘（`media.module.ts`）、变体生成/删除/补偿（`media.service.ts`）都必须引用 `src/common/utils/uploads.ts`。禁止混用 `process.cwd()` 或深跳 `__dirname`（曾因此导致变体写到 `apps/api/uploads` 而静态目录读 `apps/uploads`，全部 404 回退原图）。
- **SQLite 限制**：不支持 `mode: "insensitive"`，模糊查询用 `contains`；不要删除或改写已有迁移历史。切 PostgreSQL 需改 `schema.prisma` 的 `provider`、配置 `DATABASE_URL` 并验证迁移，仓库里的 `docker-compose.yml`（PostgreSQL 16，端口绑 `127.0.0.1:5432`、密码强制 `POSTGRES_PASSWORD` 注入）只是容器准备，不会自动切换 Prisma。
- **全局组件走 DI**：`ValidationPipe`、`ResponseTransformer`、`ApiExceptionFilter`、`ThrottlerGuard` 在 `app.module.ts` 用 `APP_*` token 注册，不要在 `main.ts` 里 `app.useGlobal*` new 实例。
- **Admin 接口必须用 DTO**：`class-validator` + 全局 `whitelist: true, forbidNonWhitelisted: true`，不要用 `@Body('field')` 裸取绕过校验，不要回退 `any`。
- **Prisma 错误映射**：P2025 -> 404、P2002 / P2003 -> 409，统一在 `ApiExceptionFilter` 或 service 中处理，新模块照此模式。
- **业务保护不可回退**：
  - 公开列表接口不透传 `includeUnpublished` / `visibleOnly` 等可见性开关（防匿名枚举草稿/隐藏分类）；分页参数必须经 `clampPagination`、字符串查询参数经 `asString` 防御（防 `?keyword[a]=x` 对象注入）。
  - workshops 子资源 CRUD 校验 `workshopId` 归属（IDOR 防护）。
  - 报名容量用条件原子 `updateMany` 防超卖；同 `workshopId + phone` 去重排除 `cancelled`；改为 `cancelled` 回退名额，取消后可重报。
  - 线索状态 `new/read/replied/archived`；报名状态 `new/contacted/confirmed/cancelled`。
  - `JWT_SECRET` 无代码默认回退；`main.ts` 在非 `NODE_ENV=development` 下若 `JWT_SECRET` 缺失或等于公开默认值会 `process.exit(1)`（`main.ts` 首行 `import 'dotenv/config'` 保证先读 `.env`）。seed/reset-admin 在 production 禁止默认弱口令。
  - 文本入库经 `sanitize.ts`（`sanitize-html` 白名单剥离，注意 CommonJS 下需用 `import * as sanitizeHtml from 'sanitize-html'` 命名空间导入，否则默认导入运行时 undefined）；外链 URL 协议用 `safeExternalUrl` / DTO 正则限制 `http(s)`。
  - Multer 限制 10MB、校验 magic bytes、sharp 解码失败转 400；`UploadCleanupInterceptor` 负责 DTO 校验失败时清理已落盘文件（必须在拦截器错误通道上抛，不要放进 filter 里 rethrow）。

## 接口与后端约定

- 统一前缀 `/api/v1`（`/health` 除外）
- 成功响应 `{ code: 0, message: "ok", data }`，错误响应 `{ code, message, data: null }`
- JWT 策略每次查库校验用户存在且 `status === 'active'`；注意当前改密/改邮箱后旧 JWT 仍可继续使用至过期（`问题.md` O29 已知未决项）
- 作品保存 DTO（`CreateWorkDto`/`UpdateWorkDto`）目前不含 `tags`（标签仅在查询与返回中读取），前端作品表单也不要传未声明字段（会被 `forbidNonWhitelisted` 拒为 400）；支持 `images` 组图数组（元素仅含 `url`/`sortOrder`/`isFeatured`/`inGallery`，最多 100 张），PATCH 不传 `sortOrder` 时不触发排序顺延

## 文档职责与协作规则

| 文档 | 定位 | 何时更新 |
|------|------|----------|
| `AGENTS.md` | 面向 AI 的工程规则、陷阱、协作规范 | 架构、约束、工作流变化时 |
| `README.md` | 面向使用者/站长的功能介绍、快速启动、后台使用指南 | 功能或启动方式变化时 |
| `工作.md` | 统一工作日志（按时间倒序，最新在最上方；含原 Linux 环境日志） | **每次完成实质工作后必须追加到顶部日志区** |
| `问题.md` | 代码审查与问题追踪清单（顶部有未决事项速览） | 发现问题追加；修复后同步更新表格状态与速览 |
| `docs/01-项目规划.md` | 当前定位、业务域、路线图 | 规划或范围实质变化时 |
| `docs/02-前端文档.md` | 前端目录、模块、数据流、约束 | 前端结构或机制变化时 |
| `docs/03-后端文档.md` | 后端架构、模块、模型、配置、限制 | 后端结构、模型或配置变化时 |
| `docs/04-API接口文档.md` | 公开/后台接口契约、参数、错误码 | 接口路径、字段、鉴权变化时（先于或随代码同步） |
| `云服务.md` | 云服务器部署操作手册（备用） | 部署架构、环境变量、nginx 配置变化时 |

规范：
- **只维护上述文档**，不要新建按日期拆分的独立文档（如 `工作(linux环境).md` 已于 2026-12-23 并入 `工作.md`，不要再按操作系统拆日志）。
- 临时调试脚本、截图、测试产物不要提交，跑完清理；不要修改 `.env` 或泄露 `JWT_SECRET`。
- 代码有未提交改动时先 `git status` 预检，不要覆盖或回退用户/其他会话未提交的修改。

### 状态标记规范

- 已完成的问题/检查项**只用 `✅`** 打勾表示（表格状态列、勾选清单、说明文字都一样），不要使用 `[x]`、❌ 或 ⚠️ 标记已完成项。
- 明确未做或暂缓的事项才保留 `[ ]`（可在旁边文字注明原因）。

### `工作.md` 追加格式

在文件顶部说明区之后、最新一条记录之前插入，标题层级统一用 `###`（日期用 YYYY-MM-DD）：

```markdown
### YYYY-MM-DD - 标题

**完成内容：**
- ...

**文件变更：**
- 新建：...
- 修改：...

**验证结果：**
- ✅ ...
```

## 接手顺序

1. 读本文件（约束）与 `README.md`（项目全貌）。
2. 看 `工作.md` 顶部最近 2~3 条日志，以及 `问题.md` 顶部未决速览。
3. 看 `src/App.tsx`、`src/api/client.ts`、`apps/api/src/main.ts`、`apps/api/src/app.module.ts`。
4. 按任务钻取对应模块；纯问答可跳过文件修改类检查。

## 红线

- 以当前代码为准，不以旧规划或旧文档描述为准。
- 以可运行性为准，不以理想结构为准。
- 不破坏现有视觉体验、Lenis 平滑滚动和银河动效。
- 接口、前端类型（`src/types/api.ts`）、文档必须同步。
