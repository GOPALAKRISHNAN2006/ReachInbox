import { prisma } from '../services/db.service';
import { Sender, Prisma } from '@prisma/client';

export class SenderRepository {
  async findById(id: string): Promise<Sender | null> {
    return prisma.sender.findUnique({ where: { id } });
  }

  async findByEmail(email: string): Promise<Sender | null> {
    return prisma.sender.findUnique({ where: { email } });
  }

  async findByUserId(userId: string): Promise<Sender[]> {
    return prisma.sender.findMany({ where: { userId } });
  }

  async create(data: Prisma.SenderUncheckedCreateInput): Promise<Sender> {
    return prisma.sender.create({ data });
  }

  async delete(id: string): Promise<Sender> {
    return prisma.sender.delete({ where: { id } });
  }
}
