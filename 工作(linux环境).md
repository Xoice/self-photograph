# 工作（Linux 环境）

> 本文件记录 Linux 开发环境下的会话工作日志，与根目录 `工作.md` 并行维护。
> 记录格式沿用 `AGENTS.md` 约定的格式。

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
