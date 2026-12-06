/**
 * Vercel serverless entry point.
 * Vercel runs this file as a function for every request (see vercel.json).
 * Differences from src/server.js:
 *  - no app.listen() and no Socket.IO (serverless functions cannot keep
 *    WebSocket connections open) -> the frontend uses polling instead;
 *  - the MongoDB connection is cached and re-used between requests.
 */
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import '../src/models/index.js';

export default async function handler(req, res) {
  await connectDB();
  return app(req, res);
}
