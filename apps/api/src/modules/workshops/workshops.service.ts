import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { sanitizeHtml } from '../../common/utils/sanitize';
import { imageVariantsFor } from '../../common/utils/image-variants';
import { asString, clampPagination } from '../../common/utils/pagination';

@Injectable()
export class WorkshopsService {
  constructor(private prisma: PrismaService) {}

  // tags 以 JSON 字符串存储（SQLite 不支持原生 String[]），对外返回数组
  private parseTags(raw: string | null | undefined): string[] {
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch {
      return [];
    }
  }

  async getWorkshops(query: {
    page?: number;
    pageSize?: number;
    featured?: string;
    status?: string;
    keyword?: string;
  }, options?: { includeUnpublished?: boolean }) {
    const { page, pageSize } = clampPagination(query);
    const skip = (page - 1) * pageSize;

    const where: Prisma.WorkshopWhereInput = {};
    // 发布过滤硬编码为默认：includeUnpublished 开关只允许 admin 控制器经 options 传入
    if (!options?.includeUnpublished) {
      where.isPublished = true;
      where.status = { not: 'draft' };
    }
    if (asString(query.featured) === 'true') where.isFeatured = true;
    const status = asString(query.status);
    const PUBLIC_STATUS_WHITELIST = ['published', 'registration_open', 'full', 'closed'];
    if (status) {
      if (options?.includeUnpublished || PUBLIC_STATUS_WHITELIST.includes(status)) {
        where.status = status;
      }
      // 公开路径忽略 draft/未知 status 参数，保留上方 where.status = { not: 'draft' } 防枚举草稿
    }
    const keyword = asString(query.keyword);
    if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { summary: { contains: keyword } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.workshop.findMany({
        where,
        orderBy: { sortOrder: 'asc' },
        skip,
        take: pageSize,
      }),
      this.prisma.workshop.count({ where }),
    ]);
    const media = await this.prisma.mediaAsset.findMany({
      where: { url: { in: items.map((w) => w.coverImage).filter((url): url is string => Boolean(url)) } },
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
        subtitle: w.subtitle,
        summary: w.summary,
        content: w.content,
        coverImage: w.coverImage,
        coverImageVariants: imageVariantsFor(w.coverImage, variantsByOriginal),
        priceText: w.priceText,
        location: w.location,
        startDate: w.startDate?.toISOString(),
        endDate: w.endDate?.toISOString(),
        capacity: w.capacity,
        enrolledCount: w.enrolledCount,
        level: w.level,
        durationText: w.durationText,
        status: w.status,
        isFeatured: w.isFeatured,
        isPublished: w.isPublished,
        sortOrder: w.sortOrder,
        tags: this.parseTags(w.tags),
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getWorkshopBySlug(slug: string, includeUnpublished = false) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { slug },
      include: {
        highlights: { orderBy: { sortOrder: 'asc' } },
        itinerary: { orderBy: { dayIndex: 'asc' } },
        feeItems: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!workshop) throw new NotFoundException('活动不存在');
    if (!includeUnpublished && (!workshop.isPublished || workshop.status === 'draft')) throw new NotFoundException('活动不存在');

    const media = workshop.coverImage ? await this.prisma.mediaAsset.findFirst({
      where: { url: workshop.coverImage },
      select: { url: true, thumbnailUrl: true, mediumUrl: true, detailUrl: true, width: true, height: true },
    }) : null;
    const variantsByOriginal = new Map(media ? [[media.url, {
      thumbnail: media.thumbnailUrl,
      medium: media.mediumUrl,
      detail: media.detailUrl,
      width: media.width,
      height: media.height,
    }]] : []);

    const siteConfig = await this.prisma.siteConfig.findFirst();

    const feeIncludes = workshop.feeItems.filter((f) => f.type === 'included').map((f) => f.content);
    const feeExcludes = workshop.feeItems.filter((f) => f.type === 'excluded').map((f) => f.content);

    return {
      id: workshop.id,
      title: workshop.title,
      slug: workshop.slug,
      subtitle: workshop.subtitle,
      summary: workshop.summary,
      content: workshop.content,
      coverImage: workshop.coverImage,
      coverImageVariants: imageVariantsFor(workshop.coverImage, variantsByOriginal),
      priceText: workshop.priceText,
      location: workshop.location,
      startDate: workshop.startDate?.toISOString(),
      endDate: workshop.endDate?.toISOString(),
      capacity: workshop.capacity,
      enrolledCount: workshop.enrolledCount,
      level: workshop.level,
      durationText: workshop.durationText,
      status: workshop.status,
      isFeatured: workshop.isFeatured,
      tags: this.parseTags(workshop.tags),
      highlights: workshop.highlights.map((h) => ({
        title: h.title,
        content: h.content,
      })),
      itinerary: workshop.itinerary.map((d) => ({
        dayIndex: d.dayIndex,
        title: d.title,
        content: d.content,
      })),
      feeIncludes,
      feeExcludes,
      contact: {
        phone: siteConfig?.contactPhone || '',
        email: siteConfig?.contactEmail || '',
        wechat: siteConfig?.contactWechat || '',
        location: workshop.location || siteConfig?.locationText || '',
      },
    };
  }

  async createWorkshop(data: Omit<Prisma.WorkshopCreateInput, 'tags'> & { tags?: string[] }) {
    const existing = await this.prisma.workshop.findUnique({ where: { slug: data.slug } });
    if (existing) throw new ConflictException('slug 已存在');
    const { tags, ...rest } = data;
    const sanitized = {
      ...rest,
      title: rest.title ? sanitizeHtml(rest.title as string) : rest.title,
      subtitle: rest.subtitle ? sanitizeHtml(rest.subtitle as string) : rest.subtitle,
      summary: rest.summary ? sanitizeHtml(rest.summary as string) : rest.summary,
      content: rest.content ? sanitizeHtml(rest.content as string) : rest.content,
      location: rest.location ? sanitizeHtml(rest.location as string) : rest.location,
      priceText: rest.priceText ? sanitizeHtml(rest.priceText as string) : rest.priceText,
      durationText: rest.durationText ? sanitizeHtml(rest.durationText as string) : rest.durationText,
      level: rest.level ? sanitizeHtml(rest.level as string) : rest.level,
    };
    return this.prisma.workshop.create({
      data: {
        ...sanitized,
        startDate: rest.startDate ? new Date(rest.startDate as string | Date) : null,
        endDate: rest.endDate ? new Date(rest.endDate as string | Date) : null,
        tags: JSON.stringify((tags ?? []).map((t) => sanitizeHtml(String(t)))),
      },
    });
  }

  async updateWorkshop(id: string, data: Omit<Prisma.WorkshopUpdateInput, 'tags'> & { tags?: string[] }) {
    const { tags, ...rest } = data;
    const payload: Prisma.WorkshopUpdateInput = { ...rest };
    if (payload.title) payload.title = sanitizeHtml(payload.title as string);
    if (payload.subtitle) payload.subtitle = sanitizeHtml(payload.subtitle as string);
    if (payload.summary) payload.summary = sanitizeHtml(payload.summary as string);
    if (payload.content) payload.content = sanitizeHtml(payload.content as string);
    if (payload.location) payload.location = sanitizeHtml(payload.location as string);
    if (payload.priceText) payload.priceText = sanitizeHtml(payload.priceText as string);
    if (payload.durationText) payload.durationText = sanitizeHtml(payload.durationText as string);
    if (payload.level) payload.level = sanitizeHtml(payload.level as string);
    if (tags !== undefined) payload.tags = JSON.stringify(tags.map((t) => sanitizeHtml(String(t))));
    if ('startDate' in data) {
      payload.startDate = data.startDate ? new Date(data.startDate as string | Date) : null;
    }
    if ('endDate' in data) {
      payload.endDate = data.endDate ? new Date(data.endDate as string | Date) : null;
    }
    try {
      return await this.prisma.workshop.update({ where: { id }, data: payload });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('活动不存在');
      }
      throw e;
    }
  }

  async deleteWorkshop(id: string) {
    try {
      return await this.prisma.workshop.delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('活动不存在');
      }
      // 报名记录对 workshop 为 RESTRICT 外键，带报名的删除会触发 P2003
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
        throw new ConflictException('该活动已有报名记录，无法删除');
      }
      throw e;
    }
  }

  async getWorkshopById(id: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id },
      include: {
        highlights: { orderBy: { sortOrder: 'asc' } },
        itinerary: { orderBy: { dayIndex: 'asc' } },
        feeItems: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!workshop) throw new NotFoundException('活动不存在');

    return {
      id: workshop.id,
      title: workshop.title,
      slug: workshop.slug,
      subtitle: workshop.subtitle,
      summary: workshop.summary,
      content: workshop.content,
      coverImage: workshop.coverImage,
      priceText: workshop.priceText,
      priceCents: workshop.priceCents,
      location: workshop.location,
      startDate: workshop.startDate?.toISOString(),
      endDate: workshop.endDate?.toISOString(),
      capacity: workshop.capacity,
      enrolledCount: workshop.enrolledCount,
      level: workshop.level,
      durationText: workshop.durationText,
      status: workshop.status,
      isFeatured: workshop.isFeatured,
      isPublished: workshop.isPublished,
      sortOrder: workshop.sortOrder,
      highlights: workshop.highlights.map((h) => ({
        id: h.id,
        title: h.title,
        content: h.content,
        sortOrder: h.sortOrder,
      })),
      itinerary: workshop.itinerary.map((d) => ({
        id: d.id,
        dayIndex: d.dayIndex,
        title: d.title,
        content: d.content,
        sortOrder: d.sortOrder,
      })),
      feeItems: workshop.feeItems.map((f) => ({
        id: f.id,
        type: f.type,
        content: f.content,
        sortOrder: f.sortOrder,
      })),
      tags: this.parseTags(workshop.tags),
    };
  }

  async addHighlight(workshopId: string, data: { title: string; content: string; sortOrder?: number }) {
    const workshop = await this.prisma.workshop.findUnique({ where: { id: workshopId } });
    if (!workshop) throw new NotFoundException('活动不存在');
    return this.prisma.workshopHighlight.create({
      data: { workshopId, title: sanitizeHtml(data.title), content: sanitizeHtml(data.content), sortOrder: data.sortOrder ?? 0 },
    });
  }

  async updateHighlight(workshopId: string, id: string, data: { title?: string; content?: string; sortOrder?: number }) {
    const existing = await this.prisma.workshopHighlight.findFirst({ where: { id, workshopId } });
    if (!existing) throw new NotFoundException('亮点不存在');
    const sanitized: Record<string, unknown> = { ...data };
    if (sanitized.title) sanitized.title = sanitizeHtml(sanitized.title as string);
    if (sanitized.content) sanitized.content = sanitizeHtml(sanitized.content as string);
    try {
      return await this.prisma.workshopHighlight.update({ where: { id }, data: sanitized });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('亮点不存在');
      }
      throw e;
    }
  }

  async deleteHighlight(workshopId: string, id: string) {
    const existing = await this.prisma.workshopHighlight.findFirst({ where: { id, workshopId } });
    if (!existing) throw new NotFoundException('亮点不存在');
    try {
      return await this.prisma.workshopHighlight.delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('亮点不存在');
      }
      throw e;
    }
  }

  async addItinerary(workshopId: string, data: { dayIndex: number; title: string; content: string; sortOrder?: number }) {
    const workshop = await this.prisma.workshop.findUnique({ where: { id: workshopId } });
    if (!workshop) throw new NotFoundException('活动不存在');
    return this.prisma.workshopItinerary.create({
      data: { workshopId, dayIndex: data.dayIndex, title: sanitizeHtml(data.title), content: sanitizeHtml(data.content), sortOrder: data.sortOrder ?? 0 },
    });
  }

  async updateItinerary(workshopId: string, id: string, data: { dayIndex?: number; title?: string; content?: string; sortOrder?: number }) {
    const existing = await this.prisma.workshopItinerary.findFirst({ where: { id, workshopId } });
    if (!existing) throw new NotFoundException('行程不存在');
    const sanitized: Record<string, unknown> = { ...data };
    if (sanitized.title) sanitized.title = sanitizeHtml(sanitized.title as string);
    if (sanitized.content) sanitized.content = sanitizeHtml(sanitized.content as string);
    try {
      return await this.prisma.workshopItinerary.update({ where: { id }, data: sanitized });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('行程不存在');
      }
      throw e;
    }
  }

  async deleteItinerary(workshopId: string, id: string) {
    const existing = await this.prisma.workshopItinerary.findFirst({ where: { id, workshopId } });
    if (!existing) throw new NotFoundException('行程不存在');
    try {
      return await this.prisma.workshopItinerary.delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('行程不存在');
      }
      throw e;
    }
  }

  async addFeeItem(workshopId: string, data: { type: string; content: string; sortOrder?: number }) {
    const workshop = await this.prisma.workshop.findUnique({ where: { id: workshopId } });
    if (!workshop) throw new NotFoundException('活动不存在');
    return this.prisma.workshopFeeItem.create({
      data: { workshopId, type: data.type, content: sanitizeHtml(data.content), sortOrder: data.sortOrder ?? 0 },
    });
  }

  async updateFeeItem(workshopId: string, id: string, data: { type?: string; content?: string; sortOrder?: number }) {
    const existing = await this.prisma.workshopFeeItem.findFirst({ where: { id, workshopId } });
    if (!existing) throw new NotFoundException('费用项不存在');
    const sanitized: Record<string, unknown> = { ...data };
    if (sanitized.content) sanitized.content = sanitizeHtml(sanitized.content as string);
    try {
      return await this.prisma.workshopFeeItem.update({ where: { id }, data: sanitized });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('费用项不存在');
      }
      throw e;
    }
  }

  async deleteFeeItem(workshopId: string, id: string) {
    const existing = await this.prisma.workshopFeeItem.findFirst({ where: { id, workshopId } });
    if (!existing) throw new NotFoundException('费用项不存在');
    try {
      return await this.prisma.workshopFeeItem.delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('费用项不存在');
      }
      throw e;
    }
  }
}
