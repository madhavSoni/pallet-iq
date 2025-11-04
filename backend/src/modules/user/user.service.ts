import prisma from '../../lib/prismaClient';

export default class UserService {
  async registerEmail(email: string) {
    // Check if email already exists
    const existing = await prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      return existing;
    }

    // Create new user
    const user = await prisma.user.create({
      data: { email },
    });

    return user;
  }

  async verifyEmail(email: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    return !!user;
  }
}

