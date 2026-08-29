import { prisma } from '../services/db.service';
import { Campaign, CampaignStatus, Prisma } from '@prisma/client';

export class CampaignRepository {
  async findById(id: string): Promise<Campaign | null> {
    return prisma.campaign.findUnique({
      where: { id },
      include: { emails: true }
    });
  }

  async findByUserId(userId: string): Promise<Campaign[]> {
    return prisma.campaign.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async create(data: Prisma.CampaignUncheckedCreateInput): Promise<Campaign> {
    return prisma.campaign.create({ data });
  }

  async delete(id: string): Promise<Campaign> {
    return prisma.campaign.delete({ where: { id } });
  }

  async updateStatus(id: string, status: CampaignStatus): Promise<Campaign> {
    return prisma.campaign.update({
      where: { id },
      data: { status }
    });
  }
}
