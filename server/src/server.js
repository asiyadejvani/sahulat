/**
 * Entry point: connect to MongoDB, then start the HTTP server.
 * We create the HTTP server ourselves (instead of app.listen) because
 * Socket.IO (Phase 4) attaches to this same server and port.
 */
import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './sockets/index.js';
import './models/index.js'; // registers all models (and builds their indexes) at startup

async function start() {
  try {
    await connectDB();

    const server = http.createServer(app);
    initSocket(server); // Socket.IO shares the same HTTP server and port

    server.listen(env.port, () => {
      console.log(`[server] Sahulat API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[server] Failed to start:', err.message);
    process.exit(1);
  }
}

start();
