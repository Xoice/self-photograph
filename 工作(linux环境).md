# 工作（Linux 环境）

> 本文件记录 Linux 开发环境下的会话工作日志，与根目录 `工作.md` 并行维护。
> 记录格式沿用 `AGENTS.md` 约定的格式。

---

## 2026-09-26（六）- 安全专项审查与修复（SEC-1~18）

**审查方式（三路并行，均与 S1-S14/O1-O32 排重）：**
- 后端安全深审（认证/净化矩阵/限流矩阵/授权矩阵/上传/信息泄漏）
- 前端安全审查（XSS 注入点/token/环境变量/外链/构建）
- 依赖与仓库卫生（npm audit 实测/git 历史秘密扫描/部署文档核对）
- 17 项发现以 SEC-1~17 编号追加至 `问题.md`；multer 升级（原 O28 暂缓项）纳入为 SEC-18
- 附确认干净的面：git 历史无 .env/dev.db/私钥、云服务.md 脱敏属实、限流/授权/helmet/nosniff 均在位

**修复：16 项修复 + 1 项已知接受（SEC-17），14 个本地提交（未推送 gitee）**

- HIGH：SEC-1 公开接口透传 includeUnpublished/visibleOnly 匿名枚举草稿与隐藏分类（B1 回归）——开关改 options 参数，公开方法硬编码过滤，草稿实测不可见
- MEDIUM：SEC-2 JWT_SECRET 回退清除 + main.ts 防呆覆盖 NODE_ENV 漏配 + dotenv 预加载（连带修掉 B19 残留：原检查读不到 .env，生产配了密钥也会被误杀）；SEC-3 净化器迁移 sanitize-html（实体编码绕过实测封堵）；SEC-5 B站链接 javascript: 三层校验（DTO/zod/safeExternalUrl）；SEC-6 ShareButton noopener；SEC-7 SPA CSP meta（dev 由 vite 插件剥离，preview 实测无误伤）；SEC-11 删除 debug-jwt.ts（明文打印 JWT_SECRET 的 O25 盲区）；SEC-12 docker-compose 回环绑定+密码强制注入；SEC-13~16 部署文档加固（TRUST_PROXY/HTTP 过渡期/nginx 安全头/VITE_ 勘误）
- LOW：SEC-4 净化覆盖补齐（分类名/tags/leads 匿名字段/media 文件名等）、SEC-8 mock 出生产 bundle、SEC-9 登录时序拉平、SEC-10 axios 1.20/react-router-dom 7.18.4（audit 17 项→1 moderate）
- SEC-18：multer 统一升级 2.4.0（根依赖 1.x 实际未被引用但被审计标记）
- SEC-17：seed 真实联系方式判定为有意公开的商务信息，记录为已知接受项

**坑（与既有经验互证）：**
- CommonJS + 未开 esModuleInterop 时 sanitize-html 默认导入运行时 undefined（与 sharp 同款），必须命名空间导入
- 手动 nest build 与 watcher 增量编译竞态会清空 dist；根因是缺 tsconfig.build.json（prisma/scripts 混入编译程序导致 rootDir 漂移），已补配置
- 后台任务的 shell 可能丢失 nvm PATH，启动服务用绝对路径 node dist/main.js 更稳

**验证：**
- [x] 后端每项修复真实 curl 实测（草稿不可见/四场景 JWT/实体 payload 纯文本/协议 400/multer 上传全链路）
- [x] 前端 lint + tsc + build 全绿；CSP 生产构建 preview 渲染正常；mock 模式回归正常
- [x] npm audit（前端）：17 项（11 high）→ 1 moderate（余为 dev 工具链不进产物）
- [x] 全部完成于本地，未推送 gitee

---

## 2026-09-26（五）- 流星动效升级：银河配色渐变拖尾

**完成内容：**
- 原 O1 修复让流星"活了"但只是 30 点白色直线。本次重构为 36 点轨迹历史缓冲（copyWithin 移位）拖尾，沿真实路径弯曲
- 颜色取自银河拱桥同侧分区：生成点在左侧 → 粉红 Hα 区为主，右侧 → 暖金区为主，另有蓝白/纯白概率；头部白热（lerp 白 72%）沿尾渐变至本色后渐隐
- 自定义 ShaderMaterial：头部增亮（exp(-aIndex*5)）+ 尺寸衰减（mix(0.55, 4.5, ...)）+ 尾部细微闪烁（uTime+aPhase）；轻微重力（vy -= 1.6dt）形成弧线下坠
- frustumCulled=false 必须设置：轨迹缓冲初始为零使包围球半径为 0，飞行后远离包围球会被错误剔除

**调试过程（值得记录）：**
- 初版着色器渲染极暗近乎不可见，通过 window 探针（spawn 计数/实时 state/场景对象）+ 二分法（换回声明式 pointsMaterial 对照）定位：几何/状态/材质附加全部正常，是着色器亮度与尺寸参数保守 + 包围球剔除双重问题
- 注：路由 filter 内 rethrow 会绕过全局 filter（O32），着色器问题排查用二分法比读 GLSL 更快——两条调试经验

**文件变更：**
- 修改：`src/components/three/HeroParticles.tsx`（几何/材质/帧逻辑/JSX）

**验证结果：**
- [x] lint + tsc + build 全绿；调试探针已全部移除
- [x] 浏览器连拍实测（真实节奏）：金色（meteor_v3_1）、蓝白（meteor_v3_4）、粉红（meteor_final_7，白热泪滴头部+粉红弧形拖尾）三种流星均正确渲染
- [x] 已提交并推送 gitee（852e7f0）

---

## 2026-09-26（四）- 全站优化审查：31+1 项问题发现与修复

**审查方式（三路并行）：**
- 前端代码审查（Explore 子代理，15 项）、后端代码审查（Explore 子代理，14 项），均先通读 问题.md 历史清单避免重复
- 浏览器实机走查（桌面 1280×720 + 移动端 390×844），发现 2 项视觉问题
- 全部问题以 O1-O32 编号追加至 `问题.md` 末尾（含严重度/证据/方案）

**修复结果：29 项修复，2 项暂缓，26 个本地提交（每个问题独立提交，未推送 gitee）**

- HIGH×5 全部修复：O1 Hero 流星动画从未生效（useFrame 内重复 getDelta）；O2 旧肯尼亚入口路由缺 slug 永远"加载失败"（改重定向）；O3 研学编辑器 debounce 静默丢字段（patch 合并+卸载落盘）；O16 生产 JWT_SECRET 漏配时回退公开默认密钥（启动即退出）；O17 有报名的研学删除 500（P2003→409，实测）
- MEDIUM×11 修复：O4 重试被覆盖、O5 错误态串用、O6 无效 border CSS、O7 og:image 缺文件（生成 1200×630 品牌图）、O8 裁剪触摸滚动、O9 Mock 参数失效、O10 Lightbox 黑屏转圈、O11 列表错误态、O12 编辑器未保存保护、O17/O18/O19/O20/O21/O22/O23/O30
- LOW 修复：O13/O14/O15/O24/O25/O26/O27/O31/O32
- 暂缓（已在清单中说明理由）：O28 multer 1.x EOL 升级（需上传链路回归批次）、O29 JWT 吊销机制（需 schema 迁移+前端配合）
- 修复过程中新发现 O32：DTO 校验失败后 multer 孤儿文件，用 UploadCleanupInterceptor 修复（注意：路由 filter 内 rethrow 会绕过全局 filter 致进程崩溃，必须用拦截器实现）

**验证：**
- [x] 前端 lint + tsc + vite build、后端 nest build 全绿
- [x] 后端关键修复全部真实接口实测：409/400 语义化响应、分页钳制（pageSize=1000000→100）、注入参数 200、满员拒绝、取消/重报计数正确、publishedAt 不变量、零孤儿文件
- [x] 浏览器视觉回归：研学列表封面+日期+精选边框正确（walk_workshops_fixed2.png）

**踩坑记录：**
- 手动 `nest build` 与 watcher 增量编译撞车清空 dist，watcher 启动失败 Module not found——watch 模式下避免并行手动 build
- sed 替换含 `&` 的字符串会被展开成"整个匹配"，代码修改一律用 Edit 工具

---

## 2026-09-26（三）- 移除全站噪点覆盖层 NoiseOverlay + SSH 推送通道打通

**完成内容：**
- 移除 `NoiseOverlay`（全屏 fixed 的 feTurbulence 噪点纹理层，zIndex 1 盖在照片等内容上，5% 透明度）：`App.tsx` 删引用，删除组件文件，全站无残留引用
- 决策依据：摄影站核心是照片画质，噪点在图片亮部形成暗斑污染；全屏覆盖层无法绕开图片；调淡仍可感知，故整体移除（git 历史可回滚）
- gitee 推送改走 SSH：生成专用密钥 `~/.ssh/id_ed25519_gitee` + `~/.ssh/config`（IdentitiesOnly），远程 URL 已切为 `git@gitee.com:xoice/self_photograph.git`，`ssh -T` 认证成功（Hi Xoice(@xoice)）

**文件变更：**
- 删除：`src/components/ui/NoiseOverlay.tsx`
- 修改：`src/App.tsx`（移除 import 与 `<NoiseOverlay />`）
- 修改：`工作(linux环境).md`

**验证结果：**
- [x] grep 全站无 NoiseOverlay 残留引用；`tsc -b`、`npm run build`、eslint 通过
- [x] 浏览器 HMR 实测同位置前后对照截图：图片亮部噪点消失，布局无变化（`gui-test-screenshots/noise_before.png` / `noise_after.png`）
- [x] 本次提交经 SSH 推送到 gitee 成功（首个 SSH 推送，通道验证完成）

---

## 2026-09-26（二）- 后台作品列表搜索框（GUI 实测）

**完成内容：**
- WorksManager 新增关键词搜索（标题/摘要），接通后端 `keyword`：400ms 防抖 + 搜索按钮/回车，模式与 LeadsPage 一致；搜索自动回第 1 页
- 实测发现并修复两个问题：桌面表格搜空无提示（补空态行）、"搜索"按钮文字竖排折行（nowrap）
- 同步更新 `docs/02-前端文档.md` WorksManager 一节

**文件变更：**
- 修改：`src/pages/Admin/WorksManager.tsx`、`docs/02-前端文档.md`、`工作(linux环境).md`

**验证结果：**
- [x] lint / tsc 通过；浏览器 GUI 实测 6 个测试点：初始 4 条、防抖过滤 1 条、空态提示、清空恢复、按钮立即搜索、空白等同未搜索，全部通过
- [x] 截图存档 `gui-test-screenshots/`（本地留档，不入库）
- [x] 工具备注：IAB 浏览器 `fill("")` 无操作、Ctrl+A 组合键不生效，为测试工具限制；用 End+Backspace 绕开

---

## 2026-09-26 - Linux 环境首次接手：代码通读 + 环境初始化 + 图片变体链路端到端验证

**环境信息：**

| 项 | 值 |
|----|-----|
| OS | Linux x64 |
| Node.js | v22.23.3 |
| npm | 10.9.9 |
| 仓库 | gitee.com/xoice/self_photograph，master @ `6eaa2f3`，与远端一致、工作区干净 |
| 前端 | http://localhost:5173 |
| 后端 | http://localhost:3000（健康检查 `/health` 正常） |
| 默认管理员 | admin@xoice.com / admin123 |

**完成内容：**

1. **代码通读（接手顺序按 AGENTS.md）**
   - 通读 `README.md`、`工作.md`（最新条目 2026-07-31 图片变体）、`问题.md`（56 项审查 + S1-S12 安全 + M1-M11 移动端 + F31-F54 前端审查，均已修复，仅 F42 待真实图片数据验证——本次已代为验证）
   - 核心文件：`src/App.tsx`（路由/懒加载/Footer/Lenis）、`src/api/client.ts`（拦截器解包 body.data + 401 自动登出）、`apps/api/src/main.ts`（CORS 函数式 origin + Helmet CSP + 静态资源 7d 缓存）、`app.module.ts`（DI 注册 Pipe/Interceptor/Filter/Guard）
   - `prisma/schema.prisma` 14 个模型；`src/types/api.ts` 类型与后端字段对齐
   - 环境状态：全新环境，前后端 node_modules、.env、dev.db、uploads 均缺失

2. **环境初始化（下载统一走 npmmirror 国内源）**
   - 前后端 `npm install --registry=https://registry.npmmirror.com`（后端 456 包）
   - sharp 平台二进制（sharp-libvips-linux-x64）安装正常
   - Prisma 命令带 `PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma`
   - `prisma generate` → `prisma migrate dev`（5 个迁移全部应用）→ `prisma:seed` 成功
   - 启动 `npm run start:dev`（3000）与 `npm run dev`（5173）

3. **图片多尺寸变体链路代码核查**
   - `media.service.ts`：上传 → magic bytes 校验 → partial read 解析宽高 → `generateVariants`（thumb 400/q76、medium 1200/q82、detail 2400/q86，WebP）→ 落库三个变体 URL；删除时原图+变体同步清理；`generateMissingVariants` 历史补偿接口 `POST /api/v1/admin/media/generate-variants` 存在
   - gallery / videos / workshops 三个 service 均通过 `imageVariantsFor()` 关联 MediaAsset 返回 `coverImageVariants` / `imageVariants`
   - 前端 `types/api.ts` 的 `ImageVariants` 类型齐备，`ResponsiveImage` 已接入 srcSet + 原图回退

**端到端验证结果（真实上传链路）：**
- [x] 登录 `POST /api/v1/admin/auth/login` 返回 accessToken
- [x] 上传 3000×2000 JPEG（10MB 内）：返回原图 + 三个变体 URL，宽高解析 3000×2000 正确
- [x] 变体实际尺寸：thumb 400×267 / medium 1200×800 / detail 2400×1600，Content-Type 均为 image/webp，HTTP 200
- [x] 公开接口 `GET /api/v1/gallery/works/:slug`（coverImage 指向本地上传文件）返回完整 `coverImageVariants`（original/thumbnail/medium/detail）
- [x] seed 数据用 picsum 外链，`coverImageVariants` 为 null——属预期（变体仅对本地 MediaAsset 生成）
- [x] 删除媒体：原图 + 三个变体文件同步清除，uploads 目录干净
- [x] Vite 代理 `/api`、`/uploads` 均通

**文件变更：**
- 新建：`工作(linux环境).md`（本文件，Linux 环境会话记录统一写在此处，不写 `工作.md`）
- 新建：`.env`、`apps/api/.env`（均已 gitignore）

**踩坑记录：**
- 后端用 `npm run start:dev 2>&1 | head -50` 方式后台启动，日志写满后管道破裂（SIGPIPE/EPIPE）把 Nest 应用子进程杀死，nest watcher 存活但端口不监听，`curl` exit code 7。**教训：后台启动服务不要接 `| head` 管道**
- `pkill -f "node .*vite"` 时模式串匹配到了自身 shell 命令行导致自杀，命令无输出即此因

**发现的问题：**
- ~~admin 作品列表 `GET /api/v1/admin/gallery/works` 控制器只透传 page/pageSize（默认 100），未转发 `keyword`（service 层 `getWorks` 已支持关键词搜索），后台作品列表关键词搜索实际不生效~~ **已于同日修复**：`admin-gallery.controller.ts` 补透传 `keyword`（trim 空串视为未传），验证通过（见本文件同日"（二）"记录）。admin 前端暂未发该参数，接口能力已就绪

**收尾：**
- npm 10.9.9 对 `apps/api/package-lock.json` 做了格式化（删除 sharp 平台包 libc 字段共 48 行，无依赖变化），已 `git checkout` 还原，工作区保持干净
- 测试产生的媒体与测试作品已全部删除，dev.db 只含 seed 数据
