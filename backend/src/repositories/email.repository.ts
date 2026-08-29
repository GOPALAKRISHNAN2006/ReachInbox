import { prisma } from '../services/db.service';
import { Email, EmailStatus, Prisma } from '@prisma/client';

export class EmailRepository {
  async findById(id: string): Promise<Email | null> {
    return prisma.email.findUnique({ where: { id } });
  }

  async findScheduled(
    userId: string,
    skip: number,
    take: number,
    search?: string
  ): Promise<Email[]> {
    const where: Prisma.EmailWhereInput = {
      userId,
      status: EmailStatus.SCHEDULED,
      ...(search ? {
        OR: [
          { recipient: { contains: search } },
          { subject: { contains: search } }
        ]
      } : {})
    };

    return prisma.email.findMany({
      where,
      skip,
      take,
      orderBy: { scheduledAt: 'asc' },
      include: { campaign: true }
    });
  }

  async countScheduled(userId: string, search?: string): Promise<number> {
    const where: Prisma.EmailWhereInput = {
      userId,
      status: EmailStatus.SCHEDULED,
      ...(search ? {
        OR: [
          { recipient: { contains: search } },
          { subject: { contains: search } }
        ]
      } : {})
    };
    return prisma.email.count({ where });
  }

  async findSent(
    userId: string,
    skip: number,
    take: number,
    search?: string
  ): Promise<Email[]> {
    const where: Prisma.EmailWhereInput = {
      userId,
      status: { in: [EmailStatus.SENT, EmailStatus.FAILED] },
      ...(search ? {
        OR: [
          { recipient: { contains: search } },
          { subject: { contains: search } }
        ]
      } : {})
    };

    return prisma.email.findMany({
      where,
      skip,
      take,
      orderBy: { sentAt: 'desc' },
      include: { campaign: true }
    });
  }

  async countSent(userId: string, search?: string): Promise<number> {
    const where: Prisma.EmailWhereInput = {
      userId,
      status: { in: [EmailStatus.SENT, EmailStatus.FAILED] },
      ...(search ? {
        OR: [
          { recipient: { contains: search } },
          { subject: { contains: search } }
        ]
      } : {})
    };
    return prisma.email.count({ where });
  }

  async createMany(data: Prisma.EmailUncheckedCreateInput[]): Promise<Prisma.BatchPayload> {
    return prisma.email.createMany({ data });
  }

  async update(id: string, data: Prisma.EmailUncheckedUpdateInput): Promise<Email> {
    return prisma.email.update({ where: { id }, data });
  }

  async transitionToProcessing(id: string): Promise<boolean> {
    const result = await prisma.email.updateMany({
      where: {
        id,
        status: EmailStatus.SCHEDULED
      },
      data: {
        status: EmailStatus.PROCESSING,
        attempts: { increment: 1 }
      }
    });
    return result.count === 1;
  }

  async findByIdWithCampaign(id: string): Promise<any> {
    return prisma.email.findUnique({
      where: { id },
      include: {
        campaign: true,
        sender: true
      }
    });
  }

  async delete(id: string): Promise<Email> {
    return prisma.email.delete({ where: { id } });
  }
}
