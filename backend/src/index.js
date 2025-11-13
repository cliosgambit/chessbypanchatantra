import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import protectedRoutes from './routes/protected.js';
import { testSupabaseConnection } from './utils/testSupabaseConnection.js';
import { query } from './db/index.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;

// CORS configuration - Allow localhost, ngrok, and configured frontend URL
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) {
      return callback(null, true);
    }
    
    // List of allowed origins
    const allowedOrigins = [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:3000',
      process.env.FRONTEND_URL
    ].filter(Boolean); // Remove undefined values
    
    // Check if origin is in allowed list
    if (allowedOrigins.includes(origin)) {
      console.log(`[CORS] Allowing origin: ${origin}`);
      return callback(null, true);
    }
    
    // Allow ngrok domains (both free and paid versions)
    const isNgrokDomain = origin.includes('.ngrok.io') || 
                         origin.includes('.ngrok-free.app') ||
                         origin.includes('.ngrok.app') ||
                         origin.includes('ngrok-free.app') ||
                         origin.includes('ngrok.io');
    
    if (isNgrokDomain) {
      console.log(`[CORS] Allowing ngrok origin: ${origin}`);
      return callback(null, true);
    }
    
    // In development, allow all origins (more permissive)
    if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
      console.log(`[CORS] Development mode - Allowing origin: ${origin}`);
      return callback(null, true);
    }
    
    // Reject other origins in production
    console.warn(`[CORS] Blocked origin: ${origin}`);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  exposedHeaders: ['Authorization'],
  optionsSuccessStatus: 200 // Some legacy browsers (IE11, various SmartTVs) choke on 204
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  const start = process.hrtime();
  const { method, originalUrl } = req;
  const bodySnapshot =
    req.body && Object.keys(req.body).length > 0
      ? JSON.stringify(req.body)
      : null;
  const querySnapshot =
    req.query && Object.keys(req.query).length > 0
      ? JSON.stringify(req.query)
      : null;

  res.on('finish', () => {
    const [seconds, nanoseconds] = process.hrtime(start);
    const durationMs = (seconds * 1e3 + nanoseconds / 1e6).toFixed(1);
    const timeStamp = new Date().toISOString();
    const status = res.statusCode;
    let logLine = `[${timeStamp}] ${method} ${originalUrl} -> ${status} (${durationMs} ms)`;
    if (querySnapshot) {
      logLine += ` query=${querySnapshot}`;
    }
    if (bodySnapshot) {
      logLine += ` body=${bodySnapshot}`;
    }
    console.log(logLine);
  });

  next();
});

// Routes - API routes must come before static file serving
app.use('/api/auth', authRoutes);
app.use('/api/protected', protectedRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Serve static files from the React app build directory
const frontendDistPath = path.join(__dirname, '../../my-app/dist');
app.use(express.static(frontendDistPath));

// Catch-all handler: send back React's index.html file for client-side routing
// This must be after all API routes and static file serving
app.get('*', (req, res) => {
  // Don't serve index.html for API routes
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Route not found' });
  }
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Cleanup incomplete registrations every 5 minutes
function startCleanupJob() {
  const cleanupInterval = 5 * 60 * 1000; // 5 minutes

  const cleanup = async () => {
    try {
      const result = await query(
        `
          DELETE FROM register
          WHERE id IN (
            SELECT r.id
            FROM register r
            LEFT JOIN login l ON l.email_id = r.email_id
            WHERE l.id IS NULL
              AND r.updated_at < NOW() - INTERVAL '10 minutes'
          )
        `
      );
      if (result.rowCount > 0) {
        console.log(`[Cleanup] Deleted ${result.rowCount} incomplete registration(s).`);
      }
    } catch (error) {
      console.error('[Cleanup] Error:', error.message);
    }
  };

  // Run cleanup immediately on startup, then every 5 minutes
  cleanup();
  setInterval(cleanup, cleanupInterval);
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  testSupabaseConnection();
  startCleanupJob();
});

