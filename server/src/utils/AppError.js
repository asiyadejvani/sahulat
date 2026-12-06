/**
 * An Error that carries an HTTP status code.
 * Usage: throw new AppError('Booking not found', 404);
 * The central errorHandler reads `statusCode` and sends it to the client.
 */
export class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}
