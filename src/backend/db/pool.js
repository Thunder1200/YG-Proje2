import pg from 'pg';

const { Pool } = pg;

function buildPoolConfig() {
  const baseLimits = {
    max: Number(process.env.PGPOOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };

  if (process.env.DATABASE_URL) {
    return {
      ...baseLimits,
      connectionString: process.env.DATABASE_URL,
    };
  }

  return {
    ...baseLimits,
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT) || 5432,
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD,
    database: process.env.PGDATABASE || 'yg_proje2',
  };
}

export const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
  console.error('Beklenmeyen PostgreSQL bağlantı havuzu hatası:', err.message);
});

/**
 * Tüm veritabanı sorgularını yalnızca parametreli şekilde ($1, $2, ...) çalıştırır.
 * @param {string} text - Parametreli SQL metni
 * @param {unknown[]} [params=[]] - Bağlanacak parametre listesi
 */
export function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Veritabanı erişilebilirliğini doğrular.
 */
export async function checkConnection() {
  const result = await pool.query('SELECT NOW() AS server_time');
  return result.rows[0];
}
