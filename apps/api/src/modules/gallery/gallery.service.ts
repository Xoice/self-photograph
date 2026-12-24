import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { sanitizeHtml } from '../../common/utils/sanitize';
import { imageVariantsFor } from '../../common/utils/image-variants';
import { asString, clampPagination } from '../../common/utils/pagination';

interface CategoryInput {
  name?: string;
  slug?: string;
  parentId?: string | null;
  sortOrder?: number;
  isVisible?: boolean;
}
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class GalleryService {
  constructor(private prisma: PrismaService) {}

  async getCategories(visibleOnly = true, includeAll = false) {
    const where: Prisma.GalleryCategoryWhereInput = { parentId: null };
    if (visibleOnly && !includeAll) where.isVisible = true;

    const categories = await this.prisma.galleryCategory.findMany({
      where,
      include: {
        children: {
          where: visibleOnly && !includeAll ? { isVisible: true } : undefined,
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
    return categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      parentId: cat.parentId,
      sortOrder: cat.sortOrder,
      isVisible: cat.isVisible,
      children: cat.children.map((child) => ({
        id: child.id,
        name: child.name,
        slug: child.slug,
        parentId: child.parentId,
        sortOrder: child.sortOrder,
        isVisible: child.isVisible,
      })),
    }));
  }

  async createCategory(data: CategoryInput) {
    const existing = await this.prisma.galleryCategory.findUnique({ where: { slug: data.slug } });
    if (existing) throw new ConflictException('slug 已存在');
    if (data.parentId) {
      const parent = await this.prisma.galleryCategory.findUnique({ where: { id: data.parentId } });
      if (!parent) throw new NotFoundException('父分类不存在');
      if (parent.parentId !== null) throw new ConflictException('最多支持两级分类');
    }
    const { parentId, ...rest } = data;
    return this.prisma.galleryCategory.create({
      data: {
        name: sanitizeHtml(rest.name!),
        slug: rest.slug!,
        sortOrder: rest.sortOrder,
        isVisible: rest.isVisible,
        ...(parentId ? { parent: { connect: { id: parentId } } } : {}),
      } as Prisma.GalleryCategoryCreateInput,
    });
  }

  async updateCategory(id: string, data: CategoryInput) {
    if (data.slug) {
      const existing = await this.prisma.galleryCategory.findUnique({ where: { slug: data.slug } });
      if (existing && existing.id !== id) throw new ConflictException('slug 已存在');
    }
    if (data.parentId !== undefined) {
      if (data.parentId === null) {
        // Clear parent — move to top-level
      } else if (data.parentId === id) {
        throw new ConflictException('不能将分类设为自己的父分类');
      } else {
        const parent = await this.prisma.galleryCategory.findUnique({ where: { id: data.parentId } });
        if (!parent) throw new NotFoundException('父分类不存在');
        if (parent.parentId === id) throw new ConflictException('不能创建循环引用');
        if (parent.parentId !== null) throw new ConflictException('不能将分类设为子分类的子分类');
        const childCount = await this.prisma.galleryCategory.count({ where: { parentId: id } });
        if (childCount > 0) throw new ConflictException('该分类下已有子分类，不能再设为子分类（最多支持两级分类）');
      }
    }
    const { parentId, ...rest } = data;
    const payload: Prisma.GalleryCategoryUpdateInput = (rest as Prisma.GalleryCategoryUpdateInput);
    if (payload.name) payload.name = sanitizeHtml(payload.name as string);
    if (parentId !== undefined) {
      if (parentId === null) payload.parent = { disconnect: true };
      else payload.parent = { connect: { id: parentId } };
    }
    return this.prisma.galleryCategory.update({ where: { id }, data: payload });
  }

  async deleteCategory(id: string) {
    const [workCount, childCount] = await this.prisma.$transaction([
      this.prisma.galleryWork.count({ where: { categoryId: id } }),
      this.prisma.galleryCategory.count({ where: { parentId: id } }),
    ]);
    if (workCount > 0) throw new ConflictException('该分类下仍有作品，无法删除');
    if (childCount > 0) throw new ConflictException('该分类下仍有子分类，无法删除');
    return this.prisma.galleryCategory.delete({ where: { id } });
  }

  async getWorks(query: {
    page?: number;
    pageSize?: number;
    category?: string;
    tag?: string;
    keyword?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    featured?: string;
  }, options?: { includeUnpublished?: boolean }) {
    const { page, pageSize } = clampPagination(query);
    const skip = (page - 1) * pageSize;

    const allowedSortBy = ['sortOrder', 'createdAt', 'title'];
    const sortBy = allowedSortBy.includes(asString(query.sortBy) || '') ? asString(query.sortBy)! : 'sortOrder';
    const sortOrder = asString(query.sortOrder) === 'desc' ? 'desc' : 'asc';

    const category = asString(query.category);
    const tag = asString(query.tag);
    const keyword = asString(query.keyword);

    const where: Prisma.GalleryWorkWhereInput = {};
    // 发布过滤硬编码为默认：includeUnpublished 开关只允许 admin 控制器经 options 传入
    if (!options?.includeUnpublished) where.isPublished = true;
    if (asString(query.featured) === 'true') where.isFeatured = true;
    if (category) where.category = { slug: category };
    if (tag) where.tags = { some: { slug: tag } };
    if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { summary: { contains: keyword } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.galleryWork.findMany({
        where,
        include: {
          category: { select: { name: true, slug: true } },
          tags: { select: { name: true } },
        },
        orderBy: sortBy === 'sortOrder' ? [{ sortOrder: 'asc' }, { createdAt: 'asc' }] : [{ [sortBy]: sortOrder }, { sortOrder: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.galleryWork.count({ where }),
    ]);
    const media = await this.prisma.mediaAsset.findMany({
      where: { url: { in: items.map((w) => w.coverImage) } },
      select: { url: true, thumbnailUrl: true, mediumUrl: true, detailUrl: true, width: true, height: true },
    });
    const variantsByOriginal = new Map(media.map((m) => [m.url, {
      thumbnail: m.thumbnailUrl,
      medium: m.mediumUrl,
      detail: m.detailUrl,
      width: m.width,
      height: m.height,
    }]));

    return {
      items: items.map((w) => ({
        id: w.id,
        title: w.title,
        slug: w.slug,
        summary: w.summary,
        coverImage: w.coverImage,
        coverImageVariants: imageVariantsFor(w.coverImage, variantsByOriginal),
        categoryId: w.categoryId,
        category: w.category,
        tags: w.tags.map((t) => t.name),
        isFeatured: w.isFeatured,
        isPublished: w.isPublished,
        sortOrder: w.sortOrder,
        // 没有 publishedAt 字段：仅在已发布时给一个有意义的日期（拍摄日期优先，否则用创建时间），未发布返回 null
        publishedAt: w.isPublished ? (w.shootDate ?? w.createdAt).toISOString() : null,
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getWorkBySlug(slug: string, includeUnpublished = false) {
    const work = await this.prisma.galleryWork.findUnique({
      where: { slug },
      include: {
        category: { select: { name: true, slug: true } },
        tags: { select: { name: true } },
      },
    });
    if (!work) throw new NotFoundException('作品不存在');
    if (!includeUnpublished && !work.isPublished) throw new NotFoundException('作品不存在');
    const imageUrls = [work.coverImage].filter((url): url is string => Boolean(url));
    const media = await this.prisma.mediaAsset.findMany({
      where: { url: { in: imageUrls } },
      select: { url: true, thumbnailUrl: true, mediumUrl: true, detailUrl: true, width: true, height: true },
    });
    const variantsByOriginal = new Map(media.map((m) => [m.url, {
      thumbnail: m.thumbnailUrl,
      medium: m.mediumUrl,
      detail: m.detailUrl,
      width: m.width,
      height: m.height,
    }]));
    return {
      id: work.id,
      title: work.title,
      slug: work.slug,
      summary: work.summary,
      description: work.description,
      coverImage: work.coverImage,
      coverImageVariants: imageVariantsFor(work.coverImage, variantsByOriginal),
      images: [work.coverImage].filter((url): url is string => Boolean(url)),
      imageVariants: imageUrls.map((url) => imageVariantsFor(url, variantsByOriginal)),
      category: work.category,
      tags: work.tags.map((t) => t.name),
      location: work.location,
      shootDate: work.shootDate?.toISOString(),
      cameraInfo: work.cameraInfo,
    };
  }

  // 检查 slug 可用性，冲突时自动给出 -2/-3... 建议（最多到 -100 防死循环）
  async checkSlug(slug: string, excludeId?: string) {
    const baseWhere: Prisma.GalleryWorkWhereInput = {};
    if (excludeId) baseWhere.id = { not: excludeId };

    const exists = await this.prisma.galleryWork.findFirst({
      where: { ...baseWhere, slug },
    });
    if (!exists) {
      return { available: true, suggestion: slug };
    }

    let suffix = 2;
    while (suffix <= 100) {
      const candidate = `${slug}-${suffix}`;
      const candidateExists = await this.prisma.galleryWork.findFirst({
        where: { ...baseWhere, slug: candidate },
      });
      if (!candidateExists) {
        return { available: false, suggestion: candidate };
      }
      suffix++;
    }
    return { available: false, suggestion: `${slug}-${Date.now()}` };
  }

  async getNextWorkSortOrder(): Promise<{ nextSortOrder: number; total: number }> {
    const agg = await this.prisma.galleryWork.aggregate({
      _max: { sortOrder: true },
      _count: { _all: true },
    });
    const maxOrder = agg._max.sortOrder ?? -1;
    return {
      nextSortOrder: Math.max(0, maxOrder + 1),
      total: agg._count._all,
    };
  }

  async createWork(data: Prisma.GalleryWorkCreateInput) {
    const existing = await this.prisma.galleryWork.findUnique({ where: { slug: data.slug } });
    if (existing) throw new ConflictException('slug 已存在');
    const sanitized = {
      ...data,
      title: sanitizeHtml(data.title as string),
      summary: sanitizeHtml(data.summary as string),
      description: data.description ? sanitizeHtml(data.description as string) : undefined,
      location: data.location ? sanitizeHtml(data.location as string) : undefined,
      cameraInfo: data.cameraInfo ? sanitizeHtml(data.cameraInfo as string) : undefined,
    };

    return this.prisma.$transaction(async (tx) => {
      const agg = await tx.galleryWork.aggregate({
        _max: { sortOrder: true },
        _count: { _all: true },
      });
      const total = agg._count._all;
      const maxOrder = agg._max.sortOrder ?? -1;
      const requested = typeof data.sortOrder === 'number' && Number.isFinite(data.sortOrder)
        ? Math.max(0, Math.floor(data.sortOrder))
        : null;
      // 未指定排序或指定值超过末尾时排到队尾；否则按指定位置插入并让后面的作品顺延
      const targetSort = requested !== null && total > 0 && requested <= maxOrder
        ? Math.min(requested, total)
        : total > 0 ? maxOrder + 1 : 0;

      if (total > 0 && targetSort <= maxOrder) {
        await tx.galleryWork.updateMany({
          where: { sortOrder: { gte: targetSort } },
          data: { sortOrder: { increment: 1 } },
        });
      }

      return tx.galleryWork.create({
        data: { ...sanitized, sortOrder: targetSort },
      });
    });
  }

  async updateWork(id: string, data: Prisma.GalleryWorkUpdateInput) {
    const sanitized = { ...data };
    if (sanitized.title) sanitized.title = sanitizeHtml(sanitized.title as string);
    if (sanitized.summary) sanitized.summary = sanitizeHtml(sanitized.summary as string);
    if (sanitized.description) sanitized.description = sanitizeHtml(sanitized.description as string);
    if (sanitized.location) sanitized.location = sanitizeHtml(sanitized.location as string);
    if (sanitized.cameraInfo) sanitized.cameraInfo = sanitizeHtml(sanitized.cameraInfo as string);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.galleryWork.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('作品不存在');

        const targetOrderInput = data.sortOrder;
        const hasOrderChange = targetOrderInput !== undefined && targetOrderInput !== null;

        if (hasOrderChange) {
          const count = await tx.galleryWork.count();
          const desired = Math.max(0, Math.min(Math.floor(Number(targetOrderInput)), Math.max(0, count - 1)));
          const oldOrder = current.sortOrder;

          if (desired !== oldOrder && count > 1) {
            if (desired > oldOrder) {
              // 往后挪：跳过区间 (oldOrder, desired] 的其他作品整体前移 1 位补空
              await tx.galleryWork.updateMany({
                where: {
                  id: { not: id },
                  sortOrder: { gt: oldOrder, lte: desired },
                },
                data: { sortOrder: { decrement: 1 } },
              });
            } else {
              // 往前插：目标区间 [desired, oldOrder) 的其他作品整体后移 1 位让位
              await tx.galleryWork.updateMany({
                where: {
                  id: { not: id },
                  sortOrder: { gte: desired, lt: oldOrder },
                },
                data: { sortOrder: { increment: 1 } },
              });
            }
          }

          return tx.galleryWork.update({
            where: { id },
            data: { ...sanitized, sortOrder: desired },
          });
        }

        return tx.galleryWork.update({
          where: { id },
          data: sanitized,
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('作品不存在');
      }
      throw e;
    }
  }

  async deleteWork(id: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.galleryWork.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('作品不存在');
        const deleted = await tx.galleryWork.delete({ where: { id } });
        // 删除后，排在后面的作品序号自动前移 1 位补位
        await tx.galleryWork.updateMany({
          where: { sortOrder: { gt: current.sortOrder } },
          data: { sortOrder: { decrement: 1 } },
        });
        return deleted;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('作品不存在');
      }
      throw e;
    }
  }
}
