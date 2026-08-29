import { prisma } from '../services/db.service';
import { SlackConnection, Prisma } from '@prisma/client';

export class SlackConnectionRepository {
  async findByUserId(userId: string): Promise<SlackConnection | null> {
    return prisma.slackConnection.findFirst({ where: { userId } });
  }

  async upsertConnection(
    userId: string,
    teamId: string,
    teamName: string,
    accessToken: string
  ): Promise<SlackConnection> {
    const existing = await this.findByUserId(userId);

    if (existing) {
      return prisma.slackConnection.update({
        where: { id: existing.id },
        data: { teamId, teamName, accessToken }
      });
    }

    return prisma.slackConnection.create({
      data: {
        userId,
        teamId,
        teamName,
        accessToken
      }
    });
  }

  async deleteConnection(userId: string): Promise<number> {
    const result = await prisma.slackConnection.deleteMany({
      where: { userId }
    });
    return result.count;
  }
}
