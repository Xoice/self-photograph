import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { sanitizeHtml } from '../../common/utils/sanitize';
import { ImageVariants, imageVariantsFor } from '../../common/utils/image-variants';
import { asString, clampPagination } from '../../common/utils/pagination';
import { CreateWorkDto, UpdateWorkDto, WorkImageDto } from './dto/gallery.dto';

type WorkWithImages = {
  coverImage: string;
  images?: Array<{ url: string; sortOrder: number }>;
};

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

  private normalizeWorkImages(input?: WorkImageDto[]) {
    const seen = new Set<string>();
    const normalized: Array<{ url: string; sortOrder: number; isFeatured: boolean; inGallery: boolean }> = [];
    if (input) {
      for (const item of input) {
        if (seen.has(item.url)) continue;
        seen.add(item.url);
        normalized.push({
          url: item.url,
          sortOrder: normalized.length,
          isFeatured: item.isFeatured ?? false,
          inGallery: item.inGallery ?? true,
        });
      }
    }
    return normalized;
  }

  private resolveCoverImage(work: WorkWithImages): string {
    const rows = work.images ?? [];
    if (rows.length > 0) {
      const urls = rows.map((img) => img.url);
      return urls.includes(work.coverImage) ? work.coverImage : urls[0];
    }
    return work.coverImage;
  }

  private resolveGroupUrls(work: WorkWithImages): string[] {
    const rows = work.images ?? [];
    if (rows.length > 0) return rows.map((img) => img.url);
    return work.coverImage ? [work.coverImage] : [];
  }

  private async getVariantsByUrl(urls: string[]): Promise<Map<string, Omit<ImageVariants, 'original'>>> {
    const uniqueUrls = Array.from(new Set(urls.filter((url): url is string => Boolean(url))));
    const variantsByOriginal = new Map<string, Omit<ImageVariants, 'original'>>();
    if (uniqueUrls.length === 0) return variantsByOriginal;
    const media = await this.prisma.mediaAsset.findMany({
      where: { url: { in: uniqueUrls } },
      select: { url: true, thumbnailUrl: true, mediumUrl: true, detailUrl: true, width: true, height: true },
    });
    for (const m of media) {
      variantsByOriginal.set(m.url, {
        thumbnail: m.thumbnailUrl,
        medium: m.mediumUrl,
        detail: m.detailUrl,
        width: m.width,
        height: m.height,
      });
    }
    return variantsByOriginal;
  }

  private async replaceWorkImages(tx: Prisma.TransactionClient, workId: string, images: ReturnType<GalleryService['normalizeWorkImages']>) {
    await tx.galleryWorkImage.deleteMany({ where: { workId } });
    if (images.length > 0) {
      await tx.galleryWorkImage.createMany({
        data: images.map((img) => ({ ...img, workId })),
      });
    }
  }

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
          images: {
            orderBy: { sortOrder: 'asc' },
            select: { url: true, sortOrder: true },
          },
        },
        orderBy: sortBy === 'sortOrder' ? [{ sortOrder: 'asc' }, { createdAt: 'asc' }] : [{ [sortBy]: sortOrder }, { sortOrder: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.galleryWork.count({ where }),
    ]);
    const variantsByOriginal = await this.getVariantsByUrl(items.map((w) => this.resolveCoverImage(w)));

    return {
      items: items.map((w) => {
        const coverImage = this.resolveCoverImage(w);
        return {
          id: w.id,
          title: w.title,
          slug: w.slug,
          summary: w.summary,
          coverImage,
          coverImageVariants: imageVariantsFor(coverImage, variantsByOriginal),
          categoryId: w.categoryId,
          category: w.category,
          tags: w.tags.map((t) => t.name),
          isFeatured: w.isFeatured,
          isPublished: w.isPublished,
          sortOrder: w.sortOrder,
          shootDate: w.shootDate ? w.shootDate.toISOString() : null,
          // 没有 publishedAt 字段：仅在已发布时给一个有意义的日期（拍摄日期优先，否则用创建时间），未发布返回 null
          publishedAt: w.isPublished ? (w.shootDate ?? w.createdAt).toISOString() : null,
          imageCount: options?.includeUnpublished ? w.images.length : (w.images.length > 0 ? w.images.length : 1),
        };
      }),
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
        images: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!work) throw new NotFoundException('作品不存在');
    if (!includeUnpublished && !work.isPublished) throw new NotFoundException('作品不存在');
    const coverImage = this.resolveCoverImage(work);
    const imageUrls = this.resolveGroupUrls(work);
    const variantsByOriginal = await this.getVariantsByUrl([coverImage, ...imageUrls]);
    return {
      id: work.id,
      title: work.title,
      slug: work.slug,
      summary: work.summary,
      description: work.description,
      coverImage,
      coverImageVariants: imageVariantsFor(coverImage, variantsByOriginal),
      images: imageUrls,
      imageVariants: imageUrls.map((url) => imageVariantsFor(url, variantsByOriginal)),
      imageCount: imageUrls.length,
      categoryId: work.categoryId,
      category: work.category,
      tags: work.tags.map((t) => t.name),
      isFeatured: work.isFeatured,
      isPublished: work.isPublished,
      sortOrder: work.sortOrder,
      publishedAt: work.isPublished ? (work.shootDate ?? work.createdAt).toISOString() : null,
      location: work.location,
      shootDate: work.shootDate?.toISOString(),
      cameraInfo: work.cameraInfo,
    };
  }

  async getFeaturedImages(query: { limit?: unknown }) {
    const limitRaw = Number(asString(query.limit));
    const limit = Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(Math.floor(limitRaw), 50) : 8;

    const works = await this.prisma.galleryWork.findMany({
      where: { isPublished: true, isFeatured: true },
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const selected: Array<{
      work: (typeof works)[number];
      cards: Array<{ url: string; position: number }>;
    }> = [];
    let totalCards = 0;

    for (const work of works) {
      if (totalCards >= limit) break;
      let groupImages: Array<{ url: string; position: number }> = [];
      if (work.images.length === 0) {
        groupImages = [{ url: work.coverImage, position: 1 }];
      } else {
        groupImages = work.images
          .map((img, idx) => ({ url: img.url, position: idx + 1, isFeatured: img.isFeatured }))
          .filter((img) => img.isFeatured)
          .map(({ url, position }) => ({ url, position }));
      }
      for (const card of groupImages) {
        if (totalCards >= limit) break;
        if (!selected.length || selected[selected.length - 1].work.id !== work.id) {
          selected.push({ work, cards: [] });
        }
        selected[selected.length - 1].cards.push(card);
        totalCards++;
      }
    }

    const allUrls = selected.flatMap((s) => s.cards.map((c) => c.url));
    const variantsByOriginal = await this.getVariantsByUrl(allUrls);

    return {
      items: selected.flatMap((entry) =>
        entry.cards.map((card) => ({
          key: `${entry.work.id}-${card.position}`,
          slug: entry.work.slug,
          title: entry.work.title,
          category: entry.work.category,
          imageCount: entry.work.images.length > 0 ? entry.work.images.length : 1,
          displayImages: [{
            url: card.url,
            variants: imageVariantsFor(card.url, variantsByOriginal),
            position: card.position,
          }],
        })),
      ),
    };
  }

  async getWallItems(query: Record<string, unknown>) {
    const { page, pageSize } = clampPagination(query, 12, 50);
    const category = asString(query.category);
    const tag = asString(query.tag);

    const where: Prisma.GalleryWorkWhereInput = { isPublished: true };
    if (category) where.category = { slug: category };
    if (tag) where.tags = { some: { slug: tag } };

    const [works, total] = await Promise.all([
      this.prisma.galleryWork.findMany({
        where,
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: 'asc' } },
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.galleryWork.count({ where }),
    ]);

    const expanded: Array<{
      work: (typeof works)[number];
      cards: Array<{ url: string; position: number; imageCount: number }>;
      coverImage: string;
    }> = [];
    for (const work of works) {
      const coverImage = this.resolveCoverImage(work);
      const imageCount = work.images.length > 0 ? work.images.length : 1;
      const cards: Array<{ url: string; position: number; imageCount: number }> = [];
      if (work.images.length === 0) {
        cards.push({ url: coverImage, position: 1, imageCount });
      } else {
        const seen = new Set<string>();
        work.images.forEach((img, idx) => {
          if (!img.inGallery && img.url !== coverImage) return;
          if (seen.has(img.url)) return;
          seen.add(img.url);
          cards.push({ url: img.url, position: idx + 1, imageCount });
        });
      }
      expanded.push({ work, coverImage, cards });
    }

    const variantsByOriginal = await this.getVariantsByUrl(expanded.flatMap((e) => e.cards.map((c) => c.url)));

    const items = expanded.flatMap((entry) =>
      entry.cards.map((card) => ({
        key: `${entry.work.id}-${card.position}`,
        id: entry.work.id,
        slug: entry.work.slug,
        title: entry.work.title,
        category: entry.work.category,
        isFeatured: entry.work.isFeatured,
        shootDate: entry.work.shootDate ? entry.work.shootDate.toISOString() : null,
        coverImage: card.url,
        coverImageVariants: imageVariantsFor(card.url, variantsByOriginal),
        imageCount: card.imageCount,
        position: card.position,
      })),
    );

    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
      totalImages: items.length,
    };
  }

  async getAdminWorkById(id: string) {
    const work = await this.prisma.galleryWork.findUnique({
      where: { id },
      include: {
        category: { select: { name: true, slug: true } },
        tags: { select: { name: true } },
        images: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!work) throw new NotFoundException('作品不存在');
    const coverImage = this.resolveCoverImage(work);
    const variantsByOriginal = await this.getVariantsByUrl([coverImage]);
    return {
      id: work.id,
      title: work.title,
      slug: work.slug,
      summary: work.summary,
      description: work.description,
      coverImage,
      coverImageVariants: imageVariantsFor(coverImage, variantsByOriginal),
      categoryId: work.categoryId,
      category: work.category,
      tags: work.tags.map((t) => t.name),
      isFeatured: work.isFeatured,
      isPublished: work.isPublished,
      sortOrder: work.sortOrder,
      publishedAt: work.isPublished ? (work.shootDate ?? work.createdAt).toISOString() : null,
      shootDate: work.shootDate ? work.shootDate.toISOString() : null,
      location: work.location,
      cameraInfo: work.cameraInfo,
      imageCount: work.images.length > 0 ? work.images.length : 0,
      images: work.images.map((img) => ({
        id: img.id,
        url: img.url,
        sortOrder: img.sortOrder,
        isFeatured: img.isFeatured,
        inGallery: img.inGallery,
      })),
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

  async createWork(data: CreateWorkDto) {
    const existing = await this.prisma.galleryWork.findUnique({ where: { slug: data.slug } });
    if (existing) throw new ConflictException('slug 已存在');
    const { images, ...rest } = data;
    const groupImages = this.normalizeWorkImages(images);
    const coverImage = groupImages.length > 0
      ? (groupImages.some((img) => img.url === data.coverImage) ? data.coverImage : groupImages[0].url)
      : data.coverImage;
    const sanitized: Prisma.GalleryWorkCreateInput = {
      ...rest,
      coverImage,
      title: sanitizeHtml(data.title),
      summary: sanitizeHtml(data.summary),
      description: data.description ? sanitizeHtml(data.description) : undefined,
      location: data.location ? sanitizeHtml(data.location) : undefined,
      cameraInfo: data.cameraInfo ? sanitizeHtml(data.cameraInfo) : undefined,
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

      const created = await tx.galleryWork.create({
        data: { ...sanitized, sortOrder: targetSort },
      });
      if (groupImages.length > 0) {
        await tx.galleryWorkImage.createMany({
          data: groupImages.map((img) => ({ ...img, workId: created.id })),
        });
      }
      return created;
    });
  }

  async updateWork(id: string, data: UpdateWorkDto) {
    const { images, ...rest } = data;
    const sanitized: Prisma.GalleryWorkUpdateInput = { ...rest };
    if (sanitized.title) sanitized.title = sanitizeHtml(sanitized.title as string);
    if (sanitized.summary) sanitized.summary = sanitizeHtml(sanitized.summary as string);
    if (sanitized.description) sanitized.description = sanitizeHtml(sanitized.description as string);
    if (sanitized.location) sanitized.location = sanitizeHtml(sanitized.location as string);
    if (sanitized.cameraInfo) sanitized.cameraInfo = sanitizeHtml(sanitized.cameraInfo as string);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.galleryWork.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('作品不存在');

        const groupImages = images !== undefined ? this.normalizeWorkImages(images) : null;
        if (groupImages !== null) {
          if (groupImages.length > 0) {
            const desiredCover = data.coverImage ?? current.coverImage;
            sanitized.coverImage = groupImages.some((img) => img.url === desiredCover)
              ? desiredCover
              : groupImages[0].url;
          } else {
            sanitized.coverImage = data.coverImage || current.coverImage;
          }
        }

        const targetOrderInput = data.sortOrder;
        const hasOrderChange = targetOrderInput !== undefined && targetOrderInput !== null;

        let updated;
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

          updated = await tx.galleryWork.update({
            where: { id },
            data: { ...sanitized, sortOrder: desired },
          });
        } else {
          updated = await tx.galleryWork.update({
            where: { id },
            data: sanitized,
          });
        }

        if (groupImages !== null) {
          await this.replaceWorkImages(tx, id, groupImages);
        }

        return updated;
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
