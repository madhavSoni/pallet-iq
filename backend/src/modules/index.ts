import express from 'express';
import userRoutes from './user/user.route';
import analysisRoutes from './analysis/analysis.route';

const router = express.Router();

router.use('/user', userRoutes);
router.use('/analysis', analysisRoutes);

export default router;

