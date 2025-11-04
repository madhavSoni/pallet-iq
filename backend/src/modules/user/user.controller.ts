import { Request, Response, NextFunction } from 'express';
import UserService from './user.service';

const service = new UserService();

export default class UserController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { email } = req.body;

      if (!email || typeof email !== 'string') {
        return res.status(400).json({ message: 'Email is required' });
      }

      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ message: 'Invalid email format' });
      }

      const user = await service.registerEmail(email);

      res.status(201).json({ message: 'Email registered successfully', user: { email: user.email } });
    } catch (error) {
      next(error);
    }
  }

  async verify(req: Request, res: Response, next: NextFunction) {
    try {
      const { email } = req.params;

      if (!email) {
        return res.status(400).json({ message: 'Email is required' });
      }

      const exists = await service.verifyEmail(email);

      res.status(200).json({ exists });
    } catch (error) {
      next(error);
    }
  }
}

