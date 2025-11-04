import { Router } from 'express';
import AnalysisController, { uploadMiddleware } from './analysis.controller';
import { requireEmail } from '../../middleware/emailGate';

const router = Router();
const controller = new AnalysisController();

router.post('/process', requireEmail, uploadMiddleware, controller.process.bind(controller));

export default router;

