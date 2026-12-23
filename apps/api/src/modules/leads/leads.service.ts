import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { asString, clampPagination } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { sanitizeHtml } from '../../common/utils/sanitize';

@Injectable()
export class LeadsService {
  constructor(private prisma: PrismaService) {}

  async submitContact(data: {
    name: string;
    email: string;
    message: string;
    sourcePage?: string;
  }) {
    const lead = await this.prisma.contactLead.create({
      data: {
        name: sanitizeHtml(data.name),
        email: sanitizeHtml(data.email),
        message: sanitizeHtml(data.message),
        sourcePage: data.sourcePage ? sanitizeHtml(data.sourcePage) : undefined,
      },
    });
    return { id: lead.id };
  }

  async submitEnrollment(data: {
    workshopSlug: string;
    name: string;
    phone: string;
    wechat: string;
    email: string;
    message?: string;
  }) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { slug: data.workshopSlug },
    });
    if (!workshop) {
      throw new NotFoundException('活动不存在');
    }

    // 容量占位用条件原子更新（受影响行数为 0 即满员），
    // READ COMMITTED 下无锁读检查仍会并发超卖，这里把"检查+自增"合并为单语句
    const enrollment = await this.prisma.$transaction(async (tx) => {
      const reserved = await tx.workshop.updateMany({
        where: {
          id: workshop.id,
          ...(workshop.capacity != null
            ? { enrolledCount: { lt: workshop.capacity } }
            : {}),
        },
        data: { enrolledCount: { increment: 1 } },
      });
      if (reserved.count === 0) {
        throw new BadRequestException('该活动已满员');
      }
      // 已被取消的报名不占用名额，允许同手机号重新报名
      const existingEnrollment = await tx.workshopEnrollment.findFirst({
        where: { workshopId: workshop.id, phone: data.phone, status: { not: 'cancelled' } },
      });
      if (existingEnrollment) {
        throw new ConflictException('您已报名该活动');
      }
      const created = await tx.workshopEnrollment.create({
        data: {
          workshopId: workshop.id,
          name: sanitizeHtml(data.name),
          phone: sanitizeHtml(data.phone),
          wechat: sanitizeHtml(data.wechat),
          email: sanitizeHtml(data.email),
          message: data.message ? sanitizeHtml(data.message) : undefined,
        },
      });
      return created;
    });

    return { id: enrollment.id };
  }

  async getContactLeads(query: { page?: number; pageSize?: number; status?: string; keyword?: string }) {
    const { page, pageSize } = clampPagination(query, 20);
    const skip = (page - 1) * pageSize;

    const where: Prisma.ContactLeadWhereInput = {};
    const status = asString(query.status);
    if (status) where.status = status;
    const keyword = asString(query.keyword)?.trim();
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { email: { contains: keyword } },
        { message: { contains: keyword } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.contactLead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.contactLead.count({ where }),
    ]);

    return {
      items,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async updateContactLeadStatus(id: string, status: string) {
    try {
      return await this.prisma.contactLead.update({ where: { id }, data: { status } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('线索不存在');
      }
      throw e;
    }
  }

  async deleteContactLead(id: string) {
    try {
      return await this.prisma.contactLead.delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('线索不存在');
      }
      throw e;
    }
  }

  async getEnrollments(query: { page?: unknown; pageSize?: unknown; keyword?: unknown; status?: unknown }) {
    const { page, pageSize } = clampPagination(query, 20);
    const skip = (page - 1) * pageSize;

    const where: Prisma.WorkshopEnrollmentWhereInput = {};
    const status = asString(query.status);
    if (status && ['new', 'contacted', 'confirmed', 'cancelled'].includes(status)) {
      where.status = status;
    }
    const keyword = asString(query.keyword)?.trim();
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { phone: { contains: keyword } },
        { wechat: { contains: keyword } },
        { email: { contains: keyword } },
        { workshop: { title: { contains: keyword } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.workshopEnrollment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.workshopEnrollment.count({ where }),
    ]);

    return {
      items,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async updateEnrollmentStatus(id: string, status: string) {
    try {
      // 取消要释放名额，从取消恢复要重新占位（满员时禁止恢复）
      return await this.prisma.$transaction(async (tx) => {
        const original = await tx.workshopEnrollment.findUnique({ where: { id } });
        if (!original) {
          throw new NotFoundException('报名记录不存在');
        }
        const updated = await tx.workshopEnrollment.update({
          where: { id },
          data: { status },
        });
        const wasCancelled = original.status === 'cancelled';
        const nowCancelled = status === 'cancelled';
        if (!wasCancelled && nowCancelled) {
          await tx.workshop.updateMany({
            where: { id: original.workshopId, enrolledCount: { gt: 0 } },
            data: { enrolledCount: { decrement: 1 } },
          });
        } else if (wasCancelled && !nowCancelled) {
          const capacity = await tx.workshop.findUnique({
            where: { id: original.workshopId },
            select: { capacity: true },
          });
          const reserved = await tx.workshop.updateMany({
            where: {
              id: original.workshopId,
              ...(capacity?.capacity != null
                ? { enrolledCount: { lt: capacity.capacity } }
                : {}),
            },
            data: { enrolledCount: { increment: 1 } },
          });
          if (reserved.count === 0) {
            throw new BadRequestException('该活动已满员，无法恢复该报名');
          }
        }
        return updated;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('报名记录不存在');
      }
      throw e;
    }
  }
}
