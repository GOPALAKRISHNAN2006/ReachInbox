import { prisma } from '../services/db.service';
import { User } from '@prisma/client';

export class UserRepository {
  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { googleId } });
  }

  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async upsertGoogleUser(
    googleId: string,
    name: string,
    email: string,
    avatarUrl?: string
  ): Promise<User> {
    const existingByGoogle = await prisma.user.findUnique({ where: { googleId } });
    if (existingByGoogle) {
      return prisma.user.update({
        where: { googleId },
        data: { name, email, avatarUrl }
      });
    }

    const existingByEmail = await prisma.user.findUnique({ where: { email } });
    if (existingByEmail) {
      return prisma.user.update({
        where: { email },
        data: { googleId, name, avatarUrl }
      });
    }

    return prisma.user.create({
      data: { googleId, name, email, avatarUrl }
    });
  }

  async createLocalUser(
    name: string,
    email: string,
    passwordHash: string
  ): Promise<User> {
    return prisma.user.create({
      data: {
        name,
        email,
        passwordHash
      }
    });
  }
}
