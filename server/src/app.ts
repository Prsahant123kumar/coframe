import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFound } from './middleware/errorHandler';
import assetRoutes from './routes/assets';
import authRoutes from './routes/auth';
import documentRoutes from './routes/documents';
import { UPLOAD_DIR } from './services/storage';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Uploaded images. Names are random and never change, so browsers can cache them.
app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    index: false,
    immutable: true,
    maxAge: '30d',
    // helmet's default blocks other origins from loading these images.
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }),
);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api', assetRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);

app.use(notFound);
app.use(errorHandler);