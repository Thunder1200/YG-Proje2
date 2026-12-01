import express from 'express';
import cors from 'cors';
import { checkConnection } from './db/pool.js';
import companiesRouter from './routes/companies.js';
import skillsRouter from './routes/skills.js';
import rolesRouter from './routes/roles.js';
import internshipsRouter from './routes/internships.js';
import reportsRouter from './routes/reports.js';
import exploreRouter from './routes/explore.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '100kb' }));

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
app.use('/api/roles', rolesRouter);
app.use('/api/internships', internshipsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/explore', exploreRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
