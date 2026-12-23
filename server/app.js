import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { config } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import orderRoutes from './routes/orderRoutes.js';

/**
 * Express application factory. Exported so server.js and smoke tests can
 * create isolated app instances without side effects.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const allowed = config.clientUrl
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean);
        if (config.nodeEnv !== 'production' || allowed.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  /* ----------------------------- Health ----------------------------- */
  app.get('/api/health', (req, res) => {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    res.json({
      status: 'ok',
      service: 'thanima-ecom-api',
      db: states[mongoose.connection.readyState] || 'unknown',
      time: new Date().toISOString(),
    });
  });

  /* ------------------------------ Routes ----------------------------- */
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderRoutes);

  /* --------------------------- API 404 handler ----------------------- */
  app.use('/api', (req, res) => {
    res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
  });

  /* ------------------- Optional production frontend ------------------ */
  const clientDist = path.resolve(config.serverRoot, '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  /* ----------------------- Generic 404 handler ----------------------- */
  app.use((req, res) => {
    res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
  });

  /* -------------------------- Error handler -------------------------- */
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err.name === 'ValidationError') {
      const message = Object.values(err.errors || {})
        .map((e) => e.message)
        .join(', ');
      return res.status(400).json({ message: message || 'Validation failed.' });
    }
    if (err.name === 'CastError') {
      return res.status(400).json({ message: `Invalid ${err.path || 'identifier'}.` });
    }
    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern || {})[0] || Object.keys(err.keyValue || {})[0] || 'field';
      return res.status(409).json({ message: `A record with this ${field} already exists.` });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Request body contains invalid JSON.' });
    }
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Invalid or expired session. Please sign in again.' });
    }
    if (err.name === 'MongooseServerSelectionError' || err.name === 'MongoServerSelectionError') {
      return res.status(503).json({ message: 'Database is unavailable. Please try again shortly.' });
    }

    const status = err.statusCode || err.status || 500;
    if (status >= 500 && config.nodeEnv !== 'test') {
      console.error('[api-error]', err);
    }
    return res.status(status).json({
      message: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message,
    });
  });

  return app;
}

export default createApp;
