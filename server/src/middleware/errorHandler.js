/**
 * Central error handling. Controllers just `throw` (or call next(err));
 * this file turns any error into a clean JSON response with the right HTTP code.
 */

/** 404 for any route that did not match. */
export function notFound(req, res, _next) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

/** Express recognises an error handler by its 4 arguments (err, req, res, next). */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Server error';

  // Mongoose schema validation failed -> 400 with every field message
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  }

  // Invalid ObjectId in a URL, e.g. /api/bookings/abc -> 400
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Unique index violated (e.g. email already registered) -> 409 Conflict
  if (err.code === 11000) {
    statusCode = 409;
    message = `Duplicate value for: ${Object.keys(err.keyValue || {}).join(', ')}`;
  }

  // Multer upload problems (file too large, too many files, wrong field name) -> 400
  if (err.name === 'MulterError') {
    statusCode = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File too large (max 5 MB)' : `Upload error: ${err.message}`;
  }

  // Two requests changed the same booking at once -> ask the client to retry
  if (err.name === 'VersionError') {
    statusCode = 409;
    message = 'This booking was just updated by someone else. Please refresh and try again.';
  }

  // Bad or expired JWT -> 401
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired token';
  }

  if (statusCode >= 500) console.error('[error]', err);

  res.status(statusCode).json({
    success: false,
    message,
    // Stack trace only in development, never leak internals in production
    ...(process.env.NODE_ENV === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
  });
}
