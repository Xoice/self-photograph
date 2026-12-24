import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { sanitizeHtml } from '../../common/utils/sanitize';
import { imageVariantsFor } from '../../common/utils/image-variants';
import { asString, clampPagination } from '../../common/utils/pagination';

@Injectable()
export class VideosService {
  constructor(private prisma: PrismaService) {}

  async getVideos(query: {
    page?: number;
    pageSize?: number;
    category?: string;
    keyword?: string;
    publishedOnly?: boolean;
  }) {
    const { page, pageSize } = clampPagination(query);
    const skip = (page - 1) * pageSize;

    const where: Prisma.VideoWhereInput = {};
    if (query.publishedOnly !== false) where.isPublished = true;
    const category = asString(query.category);
    if (category) where.category = category;
    const keyword = asString(query.keyword)?.trim();
    if (keyword) {
      where.OR = [
        { title: { contains: keyword } },
        { description: { contains: keyword } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.video.findMany({
        where,
        orderBy: { sortOrder: 'asc' },
        skip,
        take: pageSize,
      }),
      this.prisma.video.count({ where }),
    ]);
    const media = await this.prisma.mediaAsset.findMany({
      where: { url: { in: items.map((v) => v.coverImage).filter((url): url is string => Boolean(url)) } },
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
      items: items.map((v) => ({
        id: v.id,
        title: v.title,
        slug: v.slug,
        description: v.description,
        platform: v.platform,
        videoUrl: v.videoUrl,
        coverImage: v.coverImage,
        coverImageVariants: imageVariantsFor(v.coverImage, variantsByOriginal),
        durationSeconds: v.durationSeconds,
        durationText: v.durationSeconds
          ? `${Math.floor(v.durationSeconds / 60)}:${String(v.durationSeconds % 60).padStart(2, '0')}`
          : null,
        category: v.category,
        isPublished: v.isPublished,
        publishedAt: v.publishedAt?.toISOString() || null,
        sortOrder: v.sortOrder,
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async createVideo(data: Prisma.VideoCreateInput) {
    const existing = await this.prisma.video.findUnique({ where: { slug: data.slug } });
    if (existing) throw new ConflictException('slug 已存在');
    const sanitized = {
      ...data,
      title: data.title ? sanitizeHtml(data.title as string) : data.title,
      description: data.description ? sanitizeHtml(data.description as string) : data.description,
      platform: data.platform ? sanitizeHtml(data.platform as string) : data.platform,
      category: data.category ? sanitizeHtml(data.category as string) : data.category,
    };
    if (sanitized.isPublished === true) {
      sanitized.publishedAt = new Date();
    }
    return this.prisma.video.create({ data: sanitized });
  }

  async updateVideo(id: string, data: Prisma.VideoUpdateInput) {
    const sanitized = { ...data };
    if (sanitized.title) sanitized.title = sanitizeHtml(sanitized.title as string);
    if (sanitized.description) sanitized.description = sanitizeHtml(sanitized.description as string);
    if (sanitized.platform) sanitized.platform = sanitizeHtml(sanitized.platform as string);
    if (sanitized.category) sanitized.category = sanitizeHtml(sanitized.category as string);
    // 仅在未发布 -> 已发布的跃迁时写入 publishedAt，
    // 否则已发布视频的任意字段编辑都会把首次发布时间刷掉
    if (sanitized.isPublished === true) {
      const origin = await this.prisma.video.findUnique({ where: { id }, select: { isPublished: true } });
      if (origin && !origin.isPublished) {
        sanitized.publishedAt = new Date();
      } else {
        delete sanitized.publishedAt;
      }
    }
    try {
      return await this.prisma.video.update({ where: { id }, data: sanitized });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('视频不存在');
      }
      throw e;
    }
  }

  async deleteVideo(id: string) {
    try {
      return await this.prisma.video.delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('视频不存在');
      }
      throw e;
    }
  }
}
