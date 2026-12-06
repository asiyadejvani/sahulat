/**
 * Multer setup for provider verification documents.
 * memoryStorage keeps the file in RAM (req.files[...].buffer) so we can stream
 * it straight to Cloudinary; nothing is written to disk by multer itself.
 */
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export const uploadDocuments = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 2 }, // max 5 MB each, 2 files
  fileFilter(_req, file, cb) {
    // Reject anything that is not an image or PDF (e.g. .exe renamed)
    if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new AppError('Only JPG, PNG, WEBP or PDF files are allowed', 400));
  },
}).fields([
  { name: 'cnic', maxCount: 1 },
  { name: 'certificate', maxCount: 1 },
]);

/** Profile picture: one image (no PDF), max 2 MB, field name "avatar". */
export const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, cb) {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new AppError('Profile picture must be JPG, PNG or WEBP', 400));
  },
}).single('avatar');
