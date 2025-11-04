import { Router } from 'express';
import UserController from './user.controller';

const router = Router();
const controller = new UserController();

router.post('/register', controller.register.bind(controller));
router.get('/verify/:email', controller.verify.bind(controller));

export default router;

