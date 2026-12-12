import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/requireAuth';
import { requireDocRole } from '../middleware/requireDocRole';
import { Asset } from '../models/Asset';
import { saveImage } from '../services/storage';
import { asyncHandler } from '../utils/asyncHandler';
import { HttpError } from '../utils/httpError';
import { sniffImageType } from '../utils/imageType';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

// Files are held in memory just long enough to check and save them.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

const router = Router();

// Order matters: log-in and role checks run BEFORE multer reads the file,
// so people without access cannot make the server buffer large uploads.
router.post(
  '/documents/:id/assets',
  requireAuth,
  requireDocRole('owner', 'editor'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose an image to upload');

    const type = sniffImageType(req.file.buffer);
    if (!type) throw new HttpError(415, 'Use a PNG, JPG or WebP image');

    const { key, url } = await saveImage(req.file.buffer, type.ext);
    const asset = await Asset.create({
      docId: req.params.id,
      ownerId: req.userId,
      key,
      url,
      mimeType: type.mime,
      size: req.file.size,
    });
    res.status(201).json({ asset: { id: asset.id as string, url } });
  }),
);

export default router;