# API 接口文档

## 1. 说明

本文档描述当前代码已实现的接口，而不是早期设计稿。

### 基础约定

- Base URL：`/api/v1`
- 鉴权：后台接口使用 `Authorization: Bearer <token>`
- 健康检查接口除外：`/health`
- 分页参数统一经 `clampPagination` 钳制：`page >= 1`、`1 <= pageSize <= 100`（非法或超限参数回退默认值，不会导致全表拉取）
- 公开接口只返回已发布（`isPublished=true`）/ 可见（`isVisible=true`）的数据，忽略或不接收 `includeUnpublished`、`visibleOnly`、`publishedOnly` 等可见性参数
- 响应格式统一为：

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

### 分页结构

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "pageSize": 12,
      "total": 0,
      "totalPages": 0
    }
  }
}
```

## 2. 公开接口

### 健康检查

`GET /health`

说明：

- 用于服务存活检测
- 不走 `/api/v1` 前缀

### 获取站点配置

`GET /api/v1/site/config`

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "brandName": "XOICE",
    "heroTitle": "XOICE PHOTOGRAPH",
    "heroSubtitle": "Capturing the soul of the county & stars.",
    "bioTitle": "关于 Xoice",
    "bioContent": "我是一名摄影师，专注于捕捉城市与星空的交汇点。",
    "contact": {
      "phone": "18470532623",
      "email": "lionlyx@163.com",
      "wechat": "StephenLeeYee",
      "location": "中国"
    },
    "socialLinks": {
      "bilibili": "https://space.bilibili.com/xxxxxx"
    },
    "footerText": "Designed for XOICE"
  }
}
```

### 获取画廊分类

`GET /api/v1/gallery/categories`

查询参数：无（公开接口固定只返回 `isVisible=true` 的可见分类及其可见子分类；隐藏分类请用后台接口）

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "id": "uuid",
      "name": "人像",
      "slug": "portrait",
      "children": [
        {
          "id": "uuid",
          "name": "私房",
          "slug": "private"
        }
      ]
    }
  ]
}
```

### 获取作品列表

`GET /api/v1/gallery/works`

查询参数：

- `page`
- `pageSize`
- `category`
- `tag`
- `featured`
- `keyword`
- `sortBy`
- `sortOrder`

说明：

- 公开接口只返回 `isPublished=true` 的作品
- 返回结构不变（分页按作品），每项仍返回作品封面 `coverImage` / `coverImageVariants`（封面按最终封面规则解析）；首页 Hero 降级背景继续使用该接口

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [
      {
        "id": "uuid",
        "title": "寂静的山脊",
        "slug": "silent-ridge",
        "summary": "精选风景作品",
        "coverImage": "https://picsum.photos/seed/mountains/600/900.jpg",
        "category": {
          "name": "风景",
          "slug": "landscape"
        },
        "tags": [],
        "isFeatured": true,
        "publishedAt": "2026-06-14T00:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 12,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

### 获取首页精选展开图片

`GET /api/v1/gallery/works/featured-images`

公开接口，无需鉴权。返回已发布且作品级 `isFeatured=true`（整组精选总开关开启）作品中勾选了的精选图片展开卡。

查询参数：

| 参数 | 必填 | 默认 | 说明 |
|------|------|------|------|
| `limit` | 否 | `8` | 返回展开卡最大数量，范围 `1~50` |

说明：

- 同一组内被选中的多张精选图按组内顺序**相邻排在一起**，组之间按作品 `sortOrder` 排序；总返回卡片数不超过 `limit`。
- `displayImages` 每项固定含 1 个元素；`position` 为该图在组内 1-based 序号，`imageCount` 为组内图片总数。
- 旧单图作品（无组图子表记录）在 `isFeatured=true` 时直接以其封面作为唯一精选图返回。

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [
      {
        "key": "work-uuid-0",
        "slug": "silent-ridge",
        "title": "寂静的山脊",
        "category": {
          "name": "风景",
          "slug": "landscape"
        },
        "imageCount": 2,
        "displayImages": [
          {
            "url": "https://example.com/featured-1.jpg",
            "variants": {
              "original": "https://example.com/featured-1.jpg",
              "thumbnail": "https://example.com/featured-1--thumb.webp",
              "medium": "https://example.com/featured-1--medium.webp",
              "detail": "https://example.com/featured-1--detail.webp",
              "width": 1600,
              "height": 1067
            },
            "position": 1
          }
        ]
      }
    ]
  }
}
```

### 获取画廊展墙展开项

`GET /api/v1/gallery/works/wall-items`

公开接口，无需鉴权。返回 `/gallery` 展墙使用的作品展开图片卡。

查询参数：

| 参数 | 必填 | 默认 | 说明 |
|------|------|------|------|
| `page` | 否 | `1` | 页码 |
| `pageSize` | 否 | `12` | 每页**作品数**，最大 `50` |
| `category` | 否 | - | 分类 slug |
| `tag` | 否 | - | 标签 |

说明：

- **分页按作品数计算**：`pagination.total` / `pagination.totalPages` 是作品维度的值；`totalImages` 为当前筛选条件下展开后的总图片格数。
- `items` 展开为该页作品要展示的图片卡：封面必出且仅出现 1 次（封面那一格 `inGallery` 固定视为 `true`），加上组内 `inGallery=true` 的其他图片，按组内顺序相邻排列。
- 此处每项的 `coverImage` / `coverImageVariants` 装的是**这一格那张图**的 URL 与变体，不一定是作品最终封面。
- `position` 为该图在组内 1-based 序号，`imageCount` 为组内图片总数；`slug` 指向作品详情，同组所有卡片进入同一个详情 URL。

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [
      {
        "key": "work-uuid-0",
        "slug": "silent-ridge",
        "title": "寂静的山脊",
        "category": {
          "name": "风景",
          "slug": "landscape"
        },
        "isFeatured": true,
        "coverImage": "https://example.com/cover.jpg",
        "coverImageVariants": {
          "original": "https://example.com/cover.jpg",
          "thumbnail": "https://example.com/cover--thumb.webp",
          "medium": "https://example.com/cover--medium.webp",
          "detail": "https://example.com/cover--detail.webp",
          "width": 1600,
          "height": 1067
        },
        "imageCount": 2,
        "position": 1,
        "shootDate": "2026-06-01"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 12,
      "total": 1,
      "totalPages": 1
    },
    "totalImages": 2
  }
}
```

### 获取作品详情

`GET /api/v1/gallery/works/:slug`

字段与组图规则说明：

- `coverImage` / `coverImageVariants`：最终封面。组内封面取指定封面图，未指定或指定图已被移出组时自动回退为组内排序第 1 张。
- `images`：组内全部图片 URL（按组内 `sortOrder` 顺序）；无组图子表记录的旧单图作品返回 `[coverImage]`。
- `imageVariants`：与 `images` 按下标一一对应的变体数组（每项含 `original/thumbnail/medium/detail` 与 `width/height`）。
- `imageCount`：图片总数（无子表记录的旧单图作品为 `1`）。

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": "uuid",
    "title": "寂静的山脊",
    "slug": "silent-ridge",
    "summary": "精选风景作品",
    "description": null,
    "coverImage": "https://picsum.photos/seed/mountains/600/900.jpg",
    "coverImageVariants": {
      "original": "https://picsum.photos/seed/mountains/600/900.jpg",
      "thumbnail": null,
      "medium": null,
      "detail": null,
      "width": null,
      "height": null
    },
    "images": [
      "https://picsum.photos/seed/mountains/600/900.jpg",
      "https://picsum.photos/seed/mountains-2/600/900.jpg"
    ],
    "imageVariants": [
      {
        "original": "https://picsum.photos/seed/mountains/600/900.jpg",
        "thumbnail": null,
        "medium": null,
        "detail": null,
        "width": null,
        "height": null
      },
      {
        "original": "https://picsum.photos/seed/mountains-2/600/900.jpg",
        "thumbnail": null,
        "medium": null,
        "detail": null,
        "width": null,
        "height": null
      }
    ],
    "imageCount": 2,
    "category": {
      "name": "风景",
      "slug": "landscape"
    },
    "tags": [],
    "location": null,
    "shootDate": null,
    "cameraInfo": null
  }
}
```

### 获取视频列表

`GET /api/v1/videos`

查询参数：

- `page`
- `pageSize`
- `category`

说明：

- 公开接口只返回已发布（`isPublished=true`）视频；草稿请用后台接口 `GET /api/v1/admin/videos`

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [
      {
        "id": "uuid",
        "title": "摄影基础入门",
        "slug": "photo-basic",
        "description": "从零开始学习摄影基础知识",
        "platform": "bilibili",
        "videoUrl": "https://www.bilibili.com/video/BV1xx411c7mD",
        "coverImage": "https://via.placeholder.com/400x225/1a1a1a/ffffff?text=摄影基础入门",
        "durationSeconds": 930,
        "durationText": "15:30",
        "category": "教学视频",
        "publishedAt": "2026-06-14T00:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 12,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

### 获取研学列表

`GET /api/v1/workshops`

查询参数：

- `page`
- `pageSize`
- `featured`
- `status`
- `keyword`

说明：

- 公开接口只返回 `isPublished=true` 的活动
- 当前 `tags` 字段已返回，但默认是空数组

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [
      {
        "id": "uuid",
        "title": "肯尼亚\"野生动物行为\"摄影远征团",
        "slug": "kenya-wildlife-expedition",
        "subtitle": "Kenya Wildlife Expedition",
        "summary": "深入马赛马拉国家保护区",
        "coverImage": "https://picsum.photos/seed/kenya/600/900.jpg",
        "priceText": "¥36,800/人",
        "location": "马赛马拉国家保护区",
        "startDate": null,
        "endDate": null,
        "capacity": 8,
        "enrolledCount": 3,
        "level": "高级",
        "durationText": "11天",
        "status": "registration_open",
        "isFeatured": true,
        "tags": []
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 10,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

### 获取研学详情

`GET /api/v1/workshops/:slug`

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": "uuid",
    "title": "肯尼亚\"野生动物行为\"摄影远征团",
    "slug": "kenya-wildlife-expedition",
    "subtitle": "Kenya Wildlife Expedition",
    "summary": "深入马赛马拉国家保护区",
    "content": null,
    "coverImage": "https://picsum.photos/seed/kenya/600/900.jpg",
    "priceText": "¥36,800/人",
    "location": "马赛马拉国家保护区",
    "startDate": null,
    "endDate": null,
    "capacity": 8,
    "enrolledCount": 3,
    "level": "高级",
    "durationText": "11天",
    "status": "registration_open",
    "isFeatured": true,
    "tags": [],
    "highlights": [
      {
        "title": "独家拍摄角度",
        "content": "深入马赛马拉核心区域"
      }
    ],
    "itinerary": [
      {
        "dayIndex": 1,
        "title": "第1天：抵达内罗毕",
        "content": "抵达后入住酒店"
      }
    ],
    "feeIncludes": ["全程住宿"],
    "feeExcludes": ["国际机票"],
    "contact": {
      "phone": "18470532623",
      "email": "lionlyx@163.com",
      "wechat": "StephenLeeYee",
      "location": "马赛马拉国家保护区"
    }
  }
}
```

### 提交联系表单

`POST /api/v1/leads/contact`

请求体：

```json
{
  "name": "张三",
  "email": "zhangsan@example.com",
  "message": "我想咨询合作拍摄",
  "sourcePage": "/"
}
```

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": "lead_uuid"
  }
}
```

### 提交研学报名

`POST /api/v1/leads/workshop-enrollments`

请求体：

```json
{
  "workshopSlug": "kenya-wildlife-expedition",
  "name": "李四",
  "phone": "13800000000",
  "wechat": "lisi-photo",
  "email": "lisi@example.com",
  "message": "想咨询器材要求"
}
```

成功响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": "enrollment_uuid"
  }
}
```

满员时会返回错误。

## 3. 后台接口

以下接口除 `POST /admin/auth/login` 外均需请求头 `Authorization: Bearer <accessToken>`。

## 登录与账号

### 管理员登录

`POST /api/v1/admin/auth/login`

请求体：

```json
{
  "email": "admin@xoice.com",
  "password": "admin123"
}
```

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "accessToken": "jwt_token",
    "user": {
      "id": "uuid",
      "email": "admin@xoice.com",
      "name": "Xoice",
      "role": "admin"
    }
  }
}
```

### 获取当前用户

`GET /api/v1/admin/auth/me`

返回当前登录管理员的 `id`、`email`、`name`、`role`、`status` 等信息。

### 修改密码

`POST /api/v1/admin/auth/change-password`

限流：3 次/分钟。请求体：

```json
{
  "currentPassword": "admin123",
  "newPassword": "new-strong-password"
}
```

说明：`newPassword` 长度限制 6~72 位（bcrypt 限制）；当前密码错误返回 401 或 400（以 service 抛出异常为准）。**修改成功后旧 JWT 在过期前仍有效**（无吊销机制，见 `问题.md` O29）。

### 修改邮箱

`POST /api/v1/admin/auth/change-email`

限流：3 次/分钟。请求体：

```json
{
  "currentPassword": "admin123",
  "newEmail": "new-email@example.com"
}
```

说明：`newEmail` 必须为合法邮箱格式。

## 站点配置

### 获取站点配置

`GET /api/v1/admin/site/config`

### 更新站点配置

`PUT /api/v1/admin/site/config`

请求体字段支持：

- `brandName`
- `heroTitle`
- `heroSubtitle`
- `bioTitle`
- `bioContent`
- `bioImage`（简介配图 URL，建议使用本地上传返回的 `url` 以关联生成 `bioImageVariants`）
- `contactPhone`
- `contactEmail`
- `contactWechat`
- `locationText`
- `bilibiliUrl`（必须以 `http://` 或 `https://` 开头，否则返回 400）
- `footerText`

## 作品管理

### 获取作品列表

`GET /api/v1/admin/gallery/works`

查询参数：

- `page`（默认 1）
- `pageSize`（默认 100）
- `keyword`（可选，按标题/摘要模糊搜索）

返回项新增 `imageCount`（子表 `GalleryWorkImage` 图片数，`0` 表示未建组的单图作品）。

### 获取下一个默认排序序号

`GET /api/v1/admin/gallery/works/next-sort-order`

返回 `{ "nextSortOrder": number, "total": number }`（`nextSortOrder` 为当前最大排序号 + 1，无作品时为 `0`）。后台「新增作品」弹窗用它预填默认排序号。

> **作品排序自动顺延规则（`POST` / `PATCH` / `DELETE /admin/gallery/works` 在事务内执行）：**
> - **新建**：`sortOrder` 排到最后时按队尾追加；若指定中间位置（小于当前最大排序号），则将该位置及其后的作品 `sortOrder` 全部 +1 顺延，新作品插入该序号。
> - **更新 `sortOrder`**：若目标位置比原位置小（往前插），目标区间 `[新位置, 原位置)` 的其他作品 `sortOrder` +1；若目标位置比原位置大（往后挪），区间 `(原位置, 新位置]` 的其他作品 `sortOrder` -1 补位。超出末尾自动收敛到最后一位。
> - **删除**：删除指定作品后，所有排在它后面的作品 `sortOrder` 自动 -1 补位，保持序号连续无空洞。

### 检查 slug 是否可用

`GET /api/v1/admin/gallery/works/check-slug`

查询参数：

- `slug`：待检查的 slug
- `excludeId`：可选，编辑时排除当前作品自身的 ID

### 获取单个作品详情（后台）

`GET /api/v1/admin/gallery/works/:id`

需 JWT 鉴权。返回单条作品完整字段：

- `id, title, slug, summary, description, coverImage, categoryId, category, tags`（标签名字数组）、`isFeatured, isPublished, sortOrder, publishedAt, shootDate, location, cameraInfo, imageCount`
- `images: Array<{ id, url, sortOrder, isFeatured, inGallery }>`（按组内 `sortOrder` 排列；未建组时为 `[]`）

> 路由顺序说明：`:id` 详情路由注册在 `works/next-sort-order` 与 `works/check-slug` 之后，不会抢占这两个固定路径。

### 创建作品

`POST /api/v1/admin/gallery/works`

字段（`CreateWorkDto`）：

- `title`（必填）、`slug`（必填，唯一）、`summary`（必填）、`coverImage`（必填）
- `description`（可选）、`thumbnailImage`（可选）、`categoryId`（可选）
- `shootDate`（可选日期字符串）、`location`（可选）、`cameraInfo`（可选）
- `isFeatured`（可选布尔，整组精选总开关）、`isPublished`（可选布尔）、`sortOrder`（可选数字）
- `images`（可选数组，最多 **100** 项）：
  - `url`（必填字符串，须以 `/uploads/...` 或 `http(s)://` 开头）
  - `sortOrder`（可选数字）、`isFeatured`（可选布尔，是否上首页精选）、`inGallery`（可选布尔，是否上画廊展墙，默认 `true`）

组图写入与封面规则：

- 后端按 `images` 数组顺序规范化 `sortOrder = 0..N-1`，并对相同 `url` 去重。
- 传非空 `images` 时，若 `coverImage` 不在组内则自动改用 `images[0].url` 作为封面；若未显式指定封面或被移出组，封面回退为组内第 1 张。
- 封面图必定在 `/gallery` 展墙展示（封面对应项的 `inGallery` 固定为 `true`）。
- 传空数组 `images: []` 表示清空组图、回退为纯单图作品（展示 `coverImage`）。

注意：DTO 未声明 `tags` 字段，传入 `tags` 或任何未声明字段会被 `forbidNonWhitelisted` 拒绝返回 400。

### 更新作品

`PATCH /api/v1/admin/gallery/works/:id`

字段同 `CreateWorkDto`（全部可选），`images` 结构与校验规则同上（最多 100 项、URL 限 `/uploads/...` 或 `http(s)://`、空数组清空组图回退单图）。

> 排序顺延规则不变：PATCH 未传 `sortOrder` 时作品保持原位置不移动。

### 删除作品

`DELETE /api/v1/admin/gallery/works/:id`

## 分类管理

### 获取全部分类

`GET /api/v1/admin/gallery/categories`

说明：

- 返回全部分类，含 `isVisible=false` 的不可见分类
- 公开接口 `GET /api/v1/gallery/categories` 默认仅返回可见分类

### 创建分类

`POST /api/v1/admin/gallery/categories`

请求体：

```json
{
  "name": "人像",
  "slug": "portrait",
  "parentId": "uuid",
  "sortOrder": 0,
  "isVisible": true
}
```

字段说明：

- `name`：必填，分类名称
- `slug`：必填，URL 标识
- `parentId`：可选，父分类 ID，用于构建层级
- `sortOrder`：可选，排序权重，默认 0
- `isVisible`：可选，是否在公开站点可见，默认 `true`

### 更新分类

`PATCH /api/v1/admin/gallery/categories/:id`

请求体支持 `name`、`slug`、`parentId`、`sortOrder`、`isVisible` 等字段的部分更新。

### 删除分类

`DELETE /api/v1/admin/gallery/categories/:id`

说明：

- 当分类下存在关联作品或子分类时返回 `409 Conflict`，需先解除关联再删除

## 视频管理

### 获取视频列表

`GET /api/v1/admin/videos`

查询参数：`page`、`pageSize`（返回含未发布草稿，publishedAt 仅在首次发布时写入）

### 创建视频

`POST /api/v1/admin/videos`

常用字段：

- `title`
- `slug`
- `description`
- `videoUrl`
- `coverImage`
- `category`
- `platform`（必填）、`videoUrl`（必填，须以 `http://` 或 `https://` 开头）
- `coverImage`（可选）
- `durationSeconds`（可选数字，单位秒）
- `category`（可选字符串）
- `isPublished`（可选布尔）
- `sortOrder`（可选数字）

### 更新视频

`PATCH /api/v1/admin/videos/:id`

### 删除视频

`DELETE /api/v1/admin/videos/:id`

## 研学管理

### 获取活动列表

`GET /api/v1/admin/workshops`

查询参数：`page`、`pageSize`（默认 `pageSize=100`，包含未发布活动）。

### 获取单个活动详情（后台）

`GET /api/v1/admin/workshops/:id`

### 创建活动

`POST /api/v1/admin/workshops`

常用字段：

- `title`
- `slug`
- `subtitle`
- `summary`
- `coverImage`
- `priceText`
- `location`
- `level`
- `durationText`、`startDate`（可选日期）、`endDate`（可选日期）
- `status`（如 `draft` / `published` / `registration_open` / `full` / `closed`）
- `capacity`（名额）、`enrolledCount`（当前报名数）
- `isFeatured`、`isPublished`、`sortOrder`、`tags`（字符串数组）
- 创建必填：`title`、`slug`

### 更新活动

`PATCH /api/v1/admin/workshops/:id`

说明：

- `startDate`、`endDate`、`content`、`summary`、`subtitle`、`coverImage` 支持传 `null` 清空数据库字段；`capacity` 支持传 `0`（不限名额）
- 创建活动（`POST /admin/workshops`）支持直接传 `YYYY-MM-DD` 日期字符串，后端会转换为 ISO DateTime 存储

### 删除活动

`DELETE /api/v1/admin/workshops/:id`

说明：若该研学下已有报名记录（`WorkshopEnrollment` 外键 RESTRICT），返回 `409 Conflict`，需先处理报名记录。

### 研学子资源管理（亮点 / 行程 / 费用）

子资源接口前缀均为 `/api/v1/admin/workshops/:id`（`:id` 为研学 UUID，均校验子项归属该研学，防 IDOR）：

| 方法 | 路径 | 主要字段 |
|------|------|----------|
| `POST` | `/:id/highlights` | `title`、`content`、`sortOrder?` |
| `PATCH` | `/:id/highlights/:highlightId` | `title?`、`content?`、`sortOrder?` |
| `DELETE` | `/:id/highlights/:highlightId` | 无 |
| `POST` | `/:id/itinerary` | `dayIndex`、`title`、`content`、`sortOrder?` |
| `PATCH` | `/:id/itinerary/:itineraryId` | `dayIndex?`、`title?`、`content?`、`sortOrder?` |
| `DELETE` | `/:id/itinerary/:itineraryId` | 无 |
| `POST` | `/:id/fee-items` | `type`、`content`、`sortOrder` |
| `PATCH` | `/:id/fee-items/:feeItemId` | 对应可选部分字段（`type`、`content`、`sortOrder`） |
| `DELETE` | `/:id/fee-items/:feeItemId` | 无 |

## 线索管理

### 获取联系线索

`GET /api/v1/admin/leads/contact`

查询参数：

- `page`
- `pageSize`
- `status`
- `keyword`

### 更新联系线索状态

`PATCH /api/v1/admin/leads/contact/:id/status`

请求体（仅允许 `new`、`read`、`replied`、`archived`）：

```json
{
  "status": "read"
}
```

### 删除联系线索

`DELETE /api/v1/admin/leads/contact/:id`

### 获取报名记录

`GET /api/v1/admin/leads/workshop-enrollments`

查询参数：

- `page`
- `pageSize`

### 更新报名状态

`PATCH /api/v1/admin/leads/workshop-enrollments/:id/status`

请求体：

```json
{
  "status": "contacted"
}
```

说明：

- 仅允许：`new`、`contacted`、`confirmed`、`cancelled`
- 记录不存在返回 `404`，无效 UUID 返回 `400`
- 仅允许 JWT 管理员访问

## 媒体管理

### 上传媒体

`POST /api/v1/admin/media/upload`

请求类型：

- `multipart/form-data`
- 字段名：`file`

限制：

- 字段名：`file`（文件），可选表单字段 `customName`（自定义展示文件名）
- 仅支持图片（扩展名白名单 + magic bytes 实际内容校验，校验失败返回 400）
- 最大 10MB；`POST /api/v1/admin/media/upload` 限流 10 次/分钟
- 若后续 DTO 校验失败或处理异常，`UploadCleanupInterceptor` 会自动删除已落盘的临时文件，不留孤儿文件
- 上传成功自动通过 sharp 生成三种 WebP 变体（`thumbnail` 400px / `medium` 1200px / `detail` 2400px），文件写入 `apps/api/uploads/`（与静态访问目录一致）

响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": "media_uuid",
    "url": "/uploads/1781427729851-369158021.jpg",
    "thumbnailUrl": "/uploads/1781427729851-369158021--thumb.webp",
    "mediumUrl": "/uploads/1781427729851-369158021--medium.webp",
    "detailUrl": "/uploads/1781427729851-369158021--detail.webp",
    "fileName": "cover.jpg",
    "width": null,
    "height": null,
    "sizeBytes": 123456
  }
}
```

### 获取媒体列表

`GET /api/v1/admin/media`

列表数据包含 `thumbnailUrl`、`mediumUrl`、`detailUrl`。前端媒体库和内容列表应优先使用缩略图或中图，`url` 保留为原图地址。

公开画廊、视频和研学数据中的 `coverImageVariants` 结构如下：

```json
{
  "original": "/uploads/original.jpg",
  "thumbnail": "/uploads/original--thumb.webp",
  "medium": "/uploads/original--medium.webp",
  "detail": "/uploads/original--detail.webp"
}
```

作品详情还会为 `images` 对应返回 `imageVariants`，供详情图和 Lightbox 按需选择资源。

### 补生成历史媒体变体

`POST /api/v1/admin/media/generate-variants`

为本地媒体补齐缺失的 WebP 变体并修复媒体记录。该接口需要管理员 JWT，无请求体和查询参数。

处理逻辑（扫描 `uploadsDir` 即 `apps/api/uploads/`）：

1. 对磁盘上存在、但 `MediaAsset` 表中无记录的图片原文件（跳过 `--thumb.webp`、`--medium.webp`、`--detail.webp` 变体文件），补建 `MediaAsset` 记录（计数记入 `reconciled`）。
2. 对变体字段缺失，或字段有值但对应磁盘 WebP 文件已不存在的原图，重新生成缺失的 `thumbnail` / `medium` / `detail` 变体并更新宽高字段。

响应 `data` 示例：

```json
{
  "generated": 9,
  "skipped": 0,
  "failed": 0,
  "reconciled": 9,
  "total": 9
}
```

### 重命名媒体

`PATCH /api/v1/admin/media/:id/rename`

请求体：

```json
{
  "fileName": "new-name.jpg"
}
```

说明：

- 用于修改媒体文件的展示名称（`fileName`），不影响物理文件路径和 `url`

### 删除媒体

`DELETE /api/v1/admin/media/:id`

说明：

- **引用保护**：删除前会检查该图片 `url` 是否被以下位置引用——作品封面或缩略图（`GalleryWork.coverImage` / `thumbnailImage`）、作品组图图片（`gallery_work_images.url`，即使不是封面，只要被组图引用即拦截）、研学封面（`Workshop.coverImage`）、站点简介肖像（`SiteConfig.bioImage`）
- 若存在引用，返回 `409 Conflict`（`code: 40901`），`message` 列出具体引用位置（如“该图片正被引用（作品：xxx）…”），**不会删除数据库记录或磁盘文件**
- 仅当无任何引用时才删除记录，并同步清理磁盘原图与 `--thumb.webp` / `--medium.webp` / `--detail.webp` 变体文件

## 4. 常见错误

统一错误响应结构：`{ "code": <http_status或业务码>, "message": "<错误说明>", "data": null }`。

- `400`：DTO 字段校验失败（含未知字段触发 `forbidNonWhitelisted`）、非合法 UUID（`ParseUUIDPipe`）、非 `http(s)` 链接、图片内容损坏或伪造 MIME、分页查询对象注入参数被防御性处理
- `401`：未登录、token 无效/过期、用户不存在或 `status !== 'active'`、当前密码错误
- `404`：资源不存在（Prisma `P2025` 自动映射为 404）；公开接口访问未发布作品/活动也返回 404
- `409`：`slug` 或邮箱冲突（Prisma `P2002` 映射 409）、删除存在关联作品/子分类的分类、删除已有报名的研学、报名重复（同研学同手机号且非 cancelled）或名额已满
- `429`：触发 Throttler 限流（全局默认 100 次/分钟；登录 5 次/分、改密/改邮箱 3 次/分、媒体上传 10 次/分等按路由收紧）

## 5. 安全特性

后端在全局层面内置以下安全机制，所有后台接口默认受其保护：

- **JWT 策略校验用户存在且活跃**：解析 token 后会再次查询数据库，确认用户仍然存在且 `status === 'active'`，否则返回 `401`（注意：改密后旧 token 不主动吊销）
- **IDOR 防护**：workshops 子资源 CRUD 校验 `workshopId` 归属，防止越权访问他人资源
- **报名原子扣减与去重**：容量检查用条件 `updateMany` 原子扣减防超卖；同一 `workshopId + phone` 不可重复报名（`cancelled` 状态不计入重复，取消会释放名额），重复提交返回 `409`
- **P2025 错误自动转 404**：Prisma 的 `P2025`（记录不存在）错误在 gallery / videos / workshops / leads 模块自动转换为 `404 NotFoundException`
- **Throttler 限流**：全局限流 100 req/min，超过返回 `429 Too Many Requests`
- **Helmet 安全头**：通过 Helmet 中间件自动设置 `X-Content-Type-Options`、`X-Frame-Options`、`Strict-Transport-Security` 等安全响应头
- **ValidationPipe forbidNonWhitelisted**：全局 `ValidationPipe` 开启 `forbidNonWhitelisted`，请求体中出现未声明的字段直接返回 `400`
- **输入净化与协议白名单**：入库文本经 `sanitize-html` 剥离 HTML 标签；视频链接、B 站链接等要求 `http(s)` 协议，防 `javascript:` 注入
- **JWT_SECRET 防呆**：非 `NODE_ENV=development` 下 `JWT_SECRET` 缺失或使用公开默认值时进程拒绝启动
- **公开接口可见性硬编码**：公开接口不透传 `includeUnpublished` / `visibleOnly` 等开关，防止匿名枚举草稿与隐藏分类

## 6. 当前前端重点依赖接口

前端当前核心依赖这些接口：

### 公开页面

1. `GET /api/v1/site/config`
2. `GET /api/v1/gallery/categories`
3. `GET /api/v1/gallery/works`（Hero 降级背景等作品级列表）
4. `GET /api/v1/gallery/works/featured-images`（首页精选画廊横滚）
5. `GET /api/v1/gallery/works/wall-items`（`/gallery` 展墙）
6. `GET /api/v1/gallery/works/:slug`
7. `GET /api/v1/videos`
8. `GET /api/v1/workshops`
9. `GET /api/v1/workshops/:slug`
10. `POST /api/v1/leads/contact`
11. `POST /api/v1/leads/workshop-enrollments`

### 后台

12. `POST /api/v1/admin/auth/login`
13. `GET /api/v1/admin/auth/me`
14. `GET /api/v1/admin/gallery/works`
15. `GET /api/v1/admin/gallery/works/:id`
16. `POST /api/v1/admin/gallery/works`
17. `PATCH /api/v1/admin/gallery/works/:id`
18. `DELETE /api/v1/admin/gallery/works/:id`
19. `GET /api/v1/admin/gallery/categories`
20. `POST /api/v1/admin/gallery/categories`
21. `PATCH /api/v1/admin/gallery/categories/:id`
22. `DELETE /api/v1/admin/gallery/categories/:id`
23. `GET /api/v1/admin/videos`
24. `POST /api/v1/admin/videos`
25. `PATCH /api/v1/admin/videos/:id`
26. `DELETE /api/v1/admin/videos/:id`
27. `GET /api/v1/admin/workshops`
28. `POST /api/v1/admin/workshops`
29. `PATCH /api/v1/admin/workshops/:id`
30. `DELETE /api/v1/admin/workshops/:id`
31. `GET /api/v1/admin/leads/contact`
32. `PATCH /api/v1/admin/leads/contact/:id/status`
33. `GET /api/v1/admin/leads/workshop-enrollments`
34. `PATCH /api/v1/admin/leads/workshop-enrollments/:id/status`
35. `GET /api/v1/admin/media`
36. `POST /api/v1/admin/media/upload`
37. `PATCH /api/v1/admin/media/:id`
38. `DELETE /api/v1/admin/media/:id`
39. `POST /api/v1/admin/media/generate-variants`
