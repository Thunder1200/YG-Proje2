import express from 'express';
import cors from 'cors';
import { checkConnection } from './db/pool.js';
import companiesRouter from './routes/companies.js';
import skillsRouter from './routes/skills.js';
import studentsRouter from './routes/students.js';
import positionsRouter from './routes/positions.js';
import analysisRouter from './routes/analysis.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res, next) => {
  try {
    const dbInfo = await checkConnection();
    res.json({
      status: 'ok',
      database: 'connected',
      server_time: dbInfo.server_time,
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/companies', companiesRouter);
app.use('/api/skills', skillsRouter);
app.use('/api/students', studentsRouter);
app.use('/api/positions', positionsRouter);
app.use('/api', analysisRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
