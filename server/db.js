// ============================================================
// Database Setup — connects to Postgres (Neon in production)
// and makes sure the tasks table has every column the app needs
// ============================================================
require('dotenv').config();
const { Pool } = require('pg');

// DATABASE_URL is the connection string from your Postgres host
// (Neon gives you one that looks like postgresql://user:pass@host/db)
if (!process.env.DATABASE_URL) {
  throw new Error('Missing DATABASE_URL in your environment');
}

// A "pool" keeps a few connections open and reuses them
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ============================================================
// Create the table + index (safe to run on every start)
//   section  — manual section override from drag-and-drop
//   user_id  — the Clerk user who owns the task
//   position — saved display order (lower number = higher up)
// ============================================================
const ready = pool.query(`
  CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    raw_text TEXT,
    name TEXT,
    deadline TEXT,
    category TEXT,
    priority TEXT,
    created_at TEXT,
    section TEXT,
    user_id TEXT,
    position INTEGER DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);
`);

// query() waits for the table to exist before running anything
async function query(text, params) {
  await ready;
  return pool.query(text, params);
}

module.exports = { query };
