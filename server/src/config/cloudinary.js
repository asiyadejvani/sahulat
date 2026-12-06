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
 * @param {string} _baseUrl  kept for backwards compatibility (local files now use relative URLs)
 * @param {string} [targetFolder]  Cloudinary folder (documents by default)
 * @returns {Promise<{url: string, publicId: string}>}
 */
export function uploadFile(file, _baseUrl, targetFolder = folder) {
  if (isCloudinaryConfigured) {
    // upload_stream lets us send the buffer directly, without writing a temp file
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: targetFolder, resource_type: 'auto' }, // 'auto' accepts images and PDFs
        (error, result) => (error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id }))
      );
      stream.end(file.buffer);
    });
  }

  // Serverless hosts (Vercel) have no permanent disk: Cloudinary is required there
  if (process.env.VERCEL) {
    return Promise.reject(Object.assign(new Error('File uploads need Cloudinary keys on Vercel'), { statusCode: 500 }));
  }
  // Local fallback: random file name so users cannot guess other people's files
  fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  const ext = path.extname(file.originalname).toLowerCase();
  const name = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(LOCAL_UPLOAD_DIR, name), file.buffer);
  // Relative URL: served by Express at /uploads and reached through the Vite proxy in development
  return Promise.resolve({ url: `/uploads/${name}`, publicId: `local:${name}` });
}

/** Delete an old file (e.g. a replaced profile picture). Errors are logged, not thrown. */
export async function deleteFile(publicId) {
  if (!publicId) return;
  try {
    if (publicId.startsWith('local:')) {
      fs.rmSync(path.join(LOCAL_UPLOAD_DIR, publicId.slice(6)), { force: true });
    } else if (isCloudinaryConfigured) {
      await cloudinary.uploader.destroy(publicId);
    }
  } catch (err) {
    console.warn('[storage] could not delete old file:', err.message);
  }
}
