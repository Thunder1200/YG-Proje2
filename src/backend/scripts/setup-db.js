// Kullanım: npm run db:setup   (şema + örnek veri)   |   npm run db:setup -- --schema-only
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../db/pool.js';

const dbDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db');
const schemaOnly = process.argv.includes('--schema-only');

try {
  await pool.query(await readFile(path.join(dbDir, 'schema.sql'), 'utf8'));
  console.log('✔ schema.sql uygulandı.');
  if (!schemaOnly) {
    await pool.query(await readFile(path.join(dbDir, 'seed.sql'), 'utf8'));
    console.log('✔ seed.sql uygulandı.');
  }
} catch (err) {
  console.error('Veritabanı kurulumu başarısız:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}

