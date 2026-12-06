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
app.use(cors({ origin: allowedOrigins, credentials: true }));

// Parse JSON bodies; the limit stops very large payloads
app.use(express.json({ limit: '1mb' }));

// Log each request in the terminal: "GET /api/health 200 3ms"
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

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
