import 'dotenv/config';
import app from './app.js';
import { checkConnection, pool } from './db/pool.js';
import { assertAuthConfig } from './utils/auth.js';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    assertAuthConfig();
    await checkConnection();
    const server = app.listen(PORT, () => {
      console.log(`API sunucusu http://localhost:${PORT} adresinde çalışıyor.`);
    });

    server.on('error', (err) => {
      console.error(`Sunucu dinleme hatası (port ${PORT}):`, err.message);
      process.exit(1);
    });

    let shuttingDown = false;
    const shutdown = () => {
      if (shuttingDown) return;
      shuttingDown = true;

      const forceExitTimer = setTimeout(() => {
        console.error('Zorunlu kapanış zaman aşımı (5 sn) aşıldı.');
        process.exit(1);
      }, 5000);
      forceExitTimer.unref();

      server.close(async () => {
        try {
          await pool.end();
        } catch (err) {
          console.error('Havuz kapatma hatası:', err.message);
        }
        clearTimeout(forceExitTimer);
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
