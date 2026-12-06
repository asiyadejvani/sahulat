/**
 * MongoDB connection using Mongoose.
 */
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  // strictQuery: ignore filter fields that are not in the schema (safer queries)
  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(env.mongoUri);
  console.log(`[db] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}
