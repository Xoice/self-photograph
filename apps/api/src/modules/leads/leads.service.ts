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
        email: data.email,
        message: sanitizeHtml(data.message),
        sourcePage: data.sourcePage,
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

    // 容量检查 + 创建 + 计数自增放在同一交互式事务内，避免 TOCTOU 超卖
    const enrollment = await this.prisma.$transaction(async (tx) => {
      const fresh = await tx.workshop.findUnique({ where: { id: workshop.id } });
      if (fresh?.capacity && (fresh.enrolledCount >= fresh.capacity)) {
        throw new BadRequestException('该活动已满员');
      }
      const existingEnrollment = await tx.workshopEnrollment.findFirst({
        where: { workshopId: workshop.id, phone: data.phone },
      });
      if (existingEnrollment) {
        throw new ConflictException('您已报名该活动');
      }
      const created = await tx.workshopEnrollment.create({
        data: {
          workshopId: workshop.id,
          name: sanitizeHtml(data.name),
          phone: data.phone,
          wechat: data.wechat,
          email: data.email,
          message: data.message ? sanitizeHtml(data.message) : undefined,
        },
      });
      await tx.workshop.update({
        where: { id: workshop.id },
        data: { enrolledCount: { increment: 1 } },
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
    const keyword = asString(query.keyword);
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

  async getEnrollments(query: { page?: number; pageSize?: number }) {
    const { page, pageSize } = clampPagination(query, 20);
    const skip = (page - 1) * pageSize;

    const [items, total] = await Promise.all([
      this.prisma.workshopEnrollment.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.workshopEnrollment.count(),
    ]);

    return {
      items,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async updateEnrollmentStatus(id: string, status: string) {
    try {
      return await this.prisma.workshopEnrollment.update({
        where: { id },
        data: { status },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('报名记录不存在');
      }
      throw e;
    }
  }
}
