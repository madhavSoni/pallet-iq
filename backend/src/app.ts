import express, { Express } from 'express';
import cors from 'cors';
import router from './modules';
import errorHandler from './middleware/errorHandler';

const app: Express = express();

// CORS configuration
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  })
);

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// API routes
app.use('/api', router);

// Error handler (must be last)
app.use(errorHandler);

export default app;

