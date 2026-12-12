import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

// Where uploaded images are stored in development: server/uploads
// This file is the ONLY place that knows how files are stored. For
// deployment we replace saveImage and deleteImage with S3 or Cloudinary.
export const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

const KEY_PATTERN = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;

export async function saveImage(buffer: Buffer, ext: string) {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  // A random name we choose ourselves. The person's file name is never used.
  const key = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, key), buffer, { flag: 'wx' });
  return { key, url: `/uploads/${key}` };
}

export async function deleteImage(key: string) {
  if (!KEY_PATTERN.test(key)) return; // never build a path from an unexpected value
  await fs.rm(path.join(UPLOAD_DIR, key), { force: true });
}