import 'dotenv/config';
import app from './app.js';
import { checkConnection, pool } from './db/pool.js';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await checkConnection();
    const server = app.listen(PORT, () => {
      console.log(`API sunucusu http://localhost:${PORT} adresinde çalışıyor.`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Veritabanı bağlantısı kurulamadı, sunucu başlatılamadı:', err.message);
    process.exit(1);
  }
}

startServer();
