/**
 * MongoDB connection using Mongoose.
 */
import mongoose from 'mongoose';
import { env } from './env.js';

// Re-used between requests: on Vercel each warm function keeps one connection
let connecting = null;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose; // already connected
  if (!connecting) {
    // strictQuery: ignore filter fields that are not in the schema (safer queries)
    mongoose.set('strictQuery', true);
    connecting = mongoose.connect(env.mongoUri).then((conn) => {
      console.log(`[db] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    });
    connecting.catch(() => {
      connecting = null; // allow a retry on the next request
    });
  }
  return connecting;
}
