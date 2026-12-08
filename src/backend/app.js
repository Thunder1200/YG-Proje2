import express from 'express';
import cors from 'cors';
import { checkConnection } from './db/pool.js';
import authRouter from './routes/auth.js';
import companiesRouter from './routes/companies.js';
import skillsRouter from './routes/skills.js';
import rolesRouter from './routes/roles.js';
import internshipsRouter from './routes/internships.js';
import reportsRouter from './routes/reports.js';
import exploreRouter from './routes/explore.js';
import studentsRouter from './routes/students.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : ['http://localhost:5173', 'http://127.0.0.1:5173'];

app.disable('x-powered-by');

// Reverse proxy arkasında gerçek istemci IP'sini almak için yalnızca açıkça tanımlandığında etkinleşir.
if (process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY.trim() !== '') {
  const rawTrust = process.env.TRUST_PROXY.trim().toLowerCase();
  if (rawTrust === 'true') {
    app.set('trust proxy', true);
  } else if (rawTrust === 'false') {
    app.set('trust proxy', false);
  } else if (/^\d+$/.test(rawTrust)) {
    app.set('trust proxy', Number(rawTrust));
  } else {
    app.set('trust proxy', process.env.TRUST_PROXY.trim());
  }
}

// Temel HTTP güvenlik başlıkları
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (req, res) => {
  try {
    const dbInfo = await checkConnection();
    res.json({
      status: 'ok',
      database: 'connected',
      server_time: dbInfo.server_time,
    });
  } catch (err) {
    console.error('Sağlık kontrolü veritabanı hatası:', err.message);
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      error: 'Veritabanı bağlantısı kurulamadı.',
    });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/companies', companiesRouter);
app.use('/api/skills', skillsRouter);
app.use('/api/roles', rolesRouter);
app.use('/api/internships', internshipsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/explore', exploreRouter);
app.use('/api/students', studentsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
