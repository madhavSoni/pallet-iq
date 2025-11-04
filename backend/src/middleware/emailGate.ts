import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prismaClient';

export async function requireEmail(req: Request, res: Response, next: NextFunction) {
  const email = req.headers['x-user-email'] as string;

  if (!email) {
    return res.status(401).json({ message: 'Email is required. Please provide email in X-User-Email header.' });
  }

  // Check if email exists in database
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return res.status(401).json({ message: 'Email not registered. Please register your email first.' });
  }

  next();
}

