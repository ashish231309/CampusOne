import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { Pool } from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.join(__dirname, 'migrations', '0001_init', 'migration.sql');
const databaseUrl =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@127.0.0.1:5432/campusone?schema=public';

const run = async () => {
  const sql = await fs.readFile(sqlPath, 'utf8');
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    await pool.query(sql);
    console.log('CampusOne PostgreSQL schema applied cleanly.');
  } finally {
    await pool.end();
  }
};

run().catch((error) => {
  console.error('Failed to apply CampusOne SQL schema:', error);
  process.exit(1);
});
