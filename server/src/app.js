/**
 * Express application (routes + middleware).
 * Kept separate from server.js so the HTTP server / Socket.IO setup
 * does not mix with request handling.
 */
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';
import providerRoutes from './routes/providerRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { LOCAL_UPLOAD_DIR } from './config/cloudinary.js';

const app = express();

// Allow only our frontend(s) to call this API from the browser.
// CLIENT_URL may list several origins: "http://localhost:5173,https://sahulat.vercel.app"
const allowedOrigins = env.clientUrl.split(',').map((o) => o.trim());
// Our Vercel frontend deployments: sahulat-eight.vercel.app, sahulat-git-main-....vercel.app, preview URLs
const VERCEL_FRONTEND = /^https:\/\/sahulat[a-z0-9-]*\.vercel\.app$/;
app.use(
  cors({
    origin(origin, cb) {
      // No Origin header = Postman / server-to-server: allowed (auth still required on protected routes)
      if (!origin || allowedOrigins.includes(origin) || VERCEL_FRONTEND.test(origin)) return cb(null, true);
      return cb(null, false); // other websites are not allowed to call the API from a browser
    },
    credentials: true,
  })
);

// Parse JSON bodies; the limit stops very large payloads
app.use(express.json({ limit: '1mb' }));

// Log each request in the terminal: "GET /api/health 200 3ms"
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

// Root: friendly message instead of "Route not found" when someone opens the API URL
app.get('/', (_req, res) => {
  res.json({ success: true, service: 'Sahulat API', health: '/api/health', docs: 'See README and docs/Sahulat.postman_collection.json' });
});

// Health check - quick way to confirm the API is up (useful in the live demo)
app.get('/api/health', (_req, res) => {
  res.json({ success: true, service: 'sahulat-api', time: new Date().toISOString() });
});

// Local fallback storage for documents when Cloudinary keys are not set
app.use('/uploads', express.static(LOCAL_UPLOAD_DIR));

// ---- Feature routes ----
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

// Must be last: unknown routes, then the error handler
app.use(notFound);
app.use(errorHandler);

export default app;
