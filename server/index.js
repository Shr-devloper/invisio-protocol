/**
 * INVISIO API entrypoint: Express app, CORS, JSON body, health check,
 * analyze + profile routes. Listens immediately; Mongo connects in the
 * background so /health and static config stay available during DB startup.
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDb } from './config/db.js';
import { analyzeRouter } from './routes/analyze.js';
import { profileRouter } from './routes/profile.js';

const app = express();
const PORT = Number(process.env.PORT) || 5050;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: CORS_ORIGIN
  })
);
app.use(express.json({ limit: '512kb' }));

app.get('/health', (_req, res) => {
  const dbOk = mongoose.connection.readyState === 1;
  res.json({
    ok: true,
    service: 'invisio-protocol',
    database: dbOk ? 'connected' : 'disconnected',
    mongoUriConfigured: Boolean(process.env.MONGO_URI)
  });
});

app.use(analyzeRouter);
app.use(profileRouter);

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Bind HTTP immediately; connect Mongo in the background so the API is never blocked from listening.
app.listen(PORT, '0.0.0.0', () => {
  // eslint-disable-next-line no-console
  console.log(`INVISIO API · http://127.0.0.1:${PORT} · health: /health`);
});

const mongoUri = process.env.MONGO_URI;
if (mongoUri) {
  connectDb(mongoUri).catch((e) => {
    // eslint-disable-next-line no-console
    console.error('MongoDB (will retry on demand):', e.message);
    // eslint-disable-next-line no-console
    console.error('Start Mongo (e.g. docker compose up) or set MONGO_URI. /config/countries still works; /analyze needs DB when connected.');
  });
} else {
  // eslint-disable-next-line no-console
  console.warn('MONGO_URI not set. /analyze and /profile return 503 until you add server/.env.');
}
