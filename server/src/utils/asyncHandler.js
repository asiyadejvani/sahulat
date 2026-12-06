/**
 * Wraps an async route handler so any thrown error / rejected promise is
 * passed to next(err) -> errorHandler. Without this, every controller would
 * need its own try/catch.
 *
 *   router.get('/', asyncHandler(async (req, res) => { ... }));
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
