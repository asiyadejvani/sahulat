/**
 * File storage for provider verification documents.
 *
 * - If Cloudinary keys are set in .env -> upload to Cloudinary (required by the task).
 * - If they are still placeholders -> save to server/uploads/ and serve locally,
 *   with a clear warning, so development is not blocked. This fallback is
 *   documented in the README (no fake results: the file really is stored).
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

const { cloudName, apiKey, apiSecret, folder } = env.cloudinary;

// Placeholder values from .env.example count as "not configured"
export const isCloudinaryConfigured = Boolean(
  cloudName && apiKey && apiSecret && !cloudName.startsWith('your_') && !apiKey.startsWith('your_')
);

if (isCloudinaryConfigured) {
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
} else {
  console.warn('[storage] Cloudinary keys not set - documents will be saved locally in server/uploads/');
}

export const LOCAL_UPLOAD_DIR = path.resolve('uploads');

/**
 * Upload one file held in memory (from multer.memoryStorage).
 * @param {Express.Multer.File} file
 * @param {string} baseUrl  e.g. http://localhost:5000 (used only for local fallback URLs)
 * @returns {Promise<{url: string, publicId: string}>}
 */
export function uploadFile(file, baseUrl) {
  if (isCloudinaryConfigured) {
    // upload_stream lets us send the buffer directly, without writing a temp file
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'auto' }, // 'auto' accepts images and PDFs
        (error, result) => (error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id }))
      );
      stream.end(file.buffer);
    });
  }

  // Local fallback: random file name so users cannot guess other people's files
  fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  const ext = path.extname(file.originalname).toLowerCase();
  const name = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(LOCAL_UPLOAD_DIR, name), file.buffer);
  return Promise.resolve({ url: `${baseUrl}/uploads/${name}`, publicId: `local:${name}` });
}
