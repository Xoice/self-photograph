import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dirname } from 'path';
import { existsSync, readdirSync, statSync, unlinkSync, openSync, readSync, closeSync } from 'fs';
import { basename, extname, join } from 'path';
import * as sharp from 'sharp';
import { PrismaService } from '../../prisma/prisma.service';
import { sanitizeHtml } from '../../common/utils/sanitize';
import { asString, clampPagination } from '../../common/utils/pagination';
import { uploadsDir, uploadPathFromUrl } from '../../common/utils/uploads';

const VARIANT_FILE_PATTERN = /--(thumb|medium|detail)\.webp$/i;

const MAGIC_BYTES: Record<string, number[]> = {
  'image/jpeg': [0xFF, 0xD8, 0xFF],
  'image/png': [0x89, 0x50, 0x4E, 0x47],
  'image/gif': [0x47, 0x49, 0x46, 0x38],
  'image/webp': [0x52, 0x49, 0x46, 0x46],
};

function detectMimeType(buf: Buffer): string | null {
  for (const [mime, bytes] of Object.entries(MAGIC_BYTES)) {
    if (buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b)) {
      if (mime === 'image/webp' && buf.length >= 12) {
        const sig = buf.toString('ascii', 8, 12);
        if (sig === 'WEBP') return mime;
        continue;
      }
      return mime;
    }
  }
  return null;
}

@Injectable()
export class MediaService {
  constructor(private prisma: PrismaService) {}

  async upload(file: Express.Multer.File, userId?: string, customName?: string) {
    if (!file) {
      throw new BadRequestException('请选择要上传的文件');
    }

    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('仅支持图片文件');
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('文件大小不能超过 10MB');
    }

    const detected = readAndDetectMime(file.path);
    if (!detected || detected !== file.mimetype) {
      if (file.path && existsSync(file.path)) {
        try { unlinkSync(file.path); } catch { /* best effort cleanup */ }
      }
      throw new BadRequestException('文件内容与声明的类型不匹配');
    }

    const dimensions = readImageDimensions(file.path);
    let variants: { thumbnailUrl: string; mediumUrl: string; detailUrl: string };
    try {
      variants = await this.generateVariants(file.path);
    } catch (error) {
      this.removeFile(file.path);
      // magic bytes 通过但 sharp 解码失败（截断图/超像素图）属于用户输入问题，返回 400 而非 500
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException('图片文件无法解析或已损坏');
    }

    try {
      const media = await this.prisma.mediaAsset.create({
        data: {
        fileName: sanitizeHtml(customName || file.originalname),
        fileType: file.mimetype.split('/')[1] || 'unknown',
        mimeType: file.mimetype,
        url: `/uploads/${file.filename}`,
        thumbnailUrl: variants.thumbnailUrl,
        mediumUrl: variants.mediumUrl,
        detailUrl: variants.detailUrl,
        width: dimensions?.width ?? null,
        height: dimensions?.height ?? null,
        sizeBytes: file.size,
        provider: 'local',
        createdBy: userId,
        },
      });

      return this.toMediaResponse(media);
    } catch (error) {
      this.removeVariantFiles(variants);
      this.removeFile(file.path);
      throw error;
    }
  }

  async getMediaList(query: { page?: number; pageSize?: number; type?: string; q?: string }) {
    const { page, pageSize } = clampPagination(query, 20);
    const skip = (page - 1) * pageSize;

    const where: Prisma.MediaAssetWhereInput = {};
    const type = asString(query.type);
    if (type) {
      where.fileType = type;
    }
    const q = asString(query.q);
    if (q) {
      where.fileName = { contains: q };
    }

    const [items, total] = await Promise.all([
      this.prisma.mediaAsset.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.mediaAsset.count({ where }),
    ]);

    return {
      items: items.map((m) => ({
        id: m.id,
        url: m.url,
        fileName: m.fileName,
        fileType: m.fileType,
        mimeType: m.mimeType,
        thumbnailUrl: m.thumbnailUrl,
        mediumUrl: m.mediumUrl,
        detailUrl: m.detailUrl,
        width: m.width,
        height: m.height,
        sizeBytes: m.sizeBytes,
        createdAt: m.createdAt.toISOString(),
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async renameMedia(id: string, fileName: string) {
    const media = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!media) {
      throw new NotFoundException('文件不存在');
    }
    return this.prisma.mediaAsset.update({
      where: { id },
      data: { fileName: sanitizeHtml(fileName) },
    });
  }

  async deleteMedia(id: string) {
    const media = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!media) {
      throw new NotFoundException('文件不存在');
    }

    const [works, workCount, groupImages, workshops, siteConfig] = await Promise.all([
      this.prisma.galleryWork.findMany({
        where: { OR: [{ coverImage: media.url }, { thumbnailImage: media.url }] },
        select: { id: true, title: true },
        take: 20,
      }),
      this.prisma.galleryWork.count({
        where: { OR: [{ coverImage: media.url }, { thumbnailImage: media.url }] },
      }),
      this.prisma.galleryWorkImage.findMany({
        where: { url: media.url },
        select: { work: { select: { id: true, title: true } } },
        take: 20,
      }),
      this.prisma.workshop.findMany({
        where: { coverImage: media.url },
        select: { id: true, title: true },
        take: 20,
      }),
      this.prisma.siteConfig.findFirst({
        where: { bioImage: media.url },
        select: { id: true },
      }),
    ]);

    const groupTitles = Array.from(new Set(groupImages.map((g) => g.work.title)));
    const workshopCount = workshops.length;
    if (workCount > 0 || groupTitles.length > 0 || workshopCount > 0 || siteConfig) {
      const parts: string[] = [];
      const workTitles = Array.from(new Set([...works.map((w) => w.title), ...groupTitles]));
      if (workTitles.length > 0) {
        parts.push(`作品（含组图）：${workTitles.join('、')}`);
      }
      if (workshopCount > 0) {
        parts.push(`研学：${workshops.map((w) => w.title).join('、')}`);
      }
      if (siteConfig) {
        parts.push('个人简介肖像照');
      }
      throw new ConflictException(
        `该图片正被引用（${parts.join('；')}），无法直接删除。请先更换相关封面/图片后再删除。`,
      );
    }

    const filePath = uploadPathFromUrl(media.url);
    if (filePath) {
      try {
        if (existsSync(filePath)) unlinkSync(filePath);
      } catch {
        // 删盘失败不阻断数据库删除流程
      }
    }
    this.removeVariantFiles({
      thumbnailUrl: media.thumbnailUrl,
      mediumUrl: media.mediumUrl,
      detailUrl: media.detailUrl,
    });
    return this.prisma.mediaAsset.delete({ where: { id } });
  }

  async generateMissingVariants() {
    // 历史数据可能出现磁盘有原图但 media_assets 无记录（或记录 URL 不在库中）的情况，先按磁盘原图补齐记录
    const knownUrls = new Set(
      (await this.prisma.mediaAsset.findMany({ select: { url: true } })).map((m) => m.url),
    );
    let reconciled = 0;
    for (const fileName of readdirSync(uploadsDir)) {
      if (VARIANT_FILE_PATTERN.test(fileName)) continue;
      if (!['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(extname(fileName).toLowerCase())) continue;
      const url = `/uploads/${fileName}`;
      if (knownUrls.has(url)) continue;
      const filePath = join(uploadsDir, fileName);
      const stat = statSync(filePath);
      if (!stat.isFile()) continue;
      const fileType = extname(fileName).slice(1).toLowerCase().replace('jpeg', 'jpg');
      const mimeType = fileType === 'jpg' ? 'image/jpeg' : fileType === 'png' ? 'image/png' : fileType === 'gif' ? 'image/gif' : 'image/webp';
      await this.prisma.mediaAsset.create({
        data: {
          fileName,
          fileType,
          mimeType,
          url,
          sizeBytes: stat.size,
          provider: 'local',
        },
      });
      knownUrls.add(url);
      reconciled++;
    }

    const mediaItems = await this.prisma.mediaAsset.findMany({
      where: { provider: 'local' },
      orderBy: { createdAt: 'asc' },
    });
    let generated = 0;
    let skipped = 0;
    let failed = 0;

    for (const media of mediaItems) {
      const filePath = uploadPathFromUrl(media.url);
      if (!filePath || !existsSync(filePath)) {
        skipped++;
        continue;
      }
      const hasAllFields = Boolean(media.thumbnailUrl && media.mediumUrl && media.detailUrl);
      const variantUrls = [media.thumbnailUrl, media.mediumUrl, media.detailUrl].filter((u): u is string => Boolean(u));
      const hasAllFiles = variantUrls.length === 3 && variantUrls.every((u) => {
        const p = uploadPathFromUrl(u);
        return Boolean(p && existsSync(p));
      });
      if (hasAllFields && hasAllFiles) {
        skipped++;
        continue;
      }
      try {
        const dimensions = readImageDimensions(filePath);
        const variants = await this.generateVariants(filePath);
        await this.prisma.mediaAsset.update({
          where: { id: media.id },
          data: {
            ...variants,
            ...(media.width == null && dimensions ? { width: dimensions.width, height: dimensions.height } : {}),
          },
        });
        generated++;
      } catch {
        failed++;
      }
    }

    return { generated, skipped, failed, reconciled, total: mediaItems.length };
  }

  private async generateVariants(filePath: string) {
    const extension = extname(filePath);
    const stem = basename(filePath, extension);
    const directory = dirname(filePath);
    const createVariant = async (suffix: string, width: number, quality: number) => {
      const outputPath = join(directory, `${stem}--${suffix}.webp`);
      await sharp(filePath)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality })
        .toFile(outputPath);
      return `/uploads/${stem}--${suffix}.webp`;
    };

    const generated: string[] = [];
    try {
      const thumbnailUrl = await createVariant('thumb', 400, 76);
      generated.push(thumbnailUrl);
      const mediumUrl = await createVariant('medium', 1200, 82);
      generated.push(mediumUrl);
      const detailUrl = await createVariant('detail', 2400, 86);
      generated.push(detailUrl);
      return { thumbnailUrl, mediumUrl, detailUrl };
    } catch (error) {
      this.removeVariantFiles({
        thumbnailUrl: generated[0],
        mediumUrl: generated[1],
        detailUrl: generated[2],
      });
      throw error;
    }
  }

  private removeVariantFiles(variants: { thumbnailUrl?: string | null; mediumUrl?: string | null; detailUrl?: string | null }) {
    for (const url of [variants.thumbnailUrl, variants.mediumUrl, variants.detailUrl]) {
      const filePath = uploadPathFromUrl(url);
      if (!filePath) continue;
      try {
        if (existsSync(filePath)) unlinkSync(filePath);
      } catch {
        // Variant cleanup is best effort and must not mask the original operation.
      }
    }
  }

  private removeFile(filePath: string) {
    try {
      if (existsSync(filePath)) unlinkSync(filePath);
    } catch {
      // File cleanup is best effort and must not mask the original operation.
    }
  }

  private toMediaResponse(media: {
    id: string;
    url: string;
    fileName: string;
    thumbnailUrl: string | null;
    mediumUrl: string | null;
    detailUrl: string | null;
    width: number | null;
    height: number | null;
    sizeBytes: number | null;
  }) {
    return {
      id: media.id,
      url: media.url,
      thumbnailUrl: media.thumbnailUrl,
      mediumUrl: media.mediumUrl,
      detailUrl: media.detailUrl,
      fileName: media.fileName,
      width: media.width,
      height: media.height,
      sizeBytes: media.sizeBytes,
    };
  }
}

function readAndDetectMime(filePath: string): string | null {
  let fd: number | undefined;
  try {
    fd = openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    const bytesRead = readSync(fd, buf, 0, buf.length, 0);
    return detectMimeType(buf.subarray(0, bytesRead));
  } catch {
    return null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

function readImageDimensions(filePath: string): { width: number; height: number } | null {
  let fd: number | undefined;
  try {
    fd = openSync(filePath, 'r');
    const buf = Buffer.alloc(65536);
    const bytesRead = readSync(fd, buf, 0, buf.length, 0);
    return parseImageDimensions(buf.subarray(0, bytesRead));
  } catch {
    return null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

export function parseImageDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;

  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }

  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length - 1) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        if (height && width) return { width, height };
        return null;
      }
      const segLen = buf.readUInt16BE(offset + 2);
      offset += 2 + segLen;
    }
    return null;
  }

  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }

  if (
    buf.length > 30 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    const fourcc = buf.toString('ascii', 12, 16);
    if (fourcc === 'VP8X') {
      return { width: (buf.readUIntLE(24, 3) & 0xffffff) + 1, height: (buf.readUIntLE(27, 3) & 0xffffff) + 1 };
    }
    if (fourcc === 'VP8L') {
      const b0 = buf.readUInt8(21);
      const b1 = buf.readUInt8(22);
      const b2 = buf.readUInt8(23);
      const b3 = buf.readUInt8(24);
      return { width: 1 + ((b1 & 0x3f) << 8 | b0), height: 1 + ((b3 & 0x0f) << 10 | b2 << 2 | (b1 & 0xc0) >> 6) };
    }
    if (fourcc === 'VP8 ') {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
  }

  return null;
}
