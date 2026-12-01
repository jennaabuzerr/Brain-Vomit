// ============================================================
// Database Setup — opens SQLite and makes sure the tasks table
// has every column the app needs
// ============================================================
const database = require("better-sqlite3");

// DB_PATH lets you point the database at a persistent disk
// (e.g. a Railway volume mounted at /data). Defaults to a local file.
const db = new database(process.env.DB_PATH || "brainvomit.db");

// ============================================================
// Create the table (only runs the first time)
// ============================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    raw_text TEXT,
    name TEXT,
    deadline TEXT,
    category TEXT,
    priority TEXT,
    created_at TEXT
  )
`);

// ============================================================
// Add newer columns if they don't exist yet
// (works for fresh deploys AND databases created by v1)
//   section  — manual section override from drag-and-drop
//   user_id  — the Clerk user who owns the task (v2 accounts)
//   position — saved display order (lower number = higher up)
// ============================================================
function addColumn(sql) {
  try {
    db.exec(sql);
  } catch (e) {
    // Column already exists — ignore
  }
}

addColumn("ALTER TABLE tasks ADD COLUMN section TEXT DEFAULT NULL;");
addColumn("ALTER TABLE tasks ADD COLUMN user_id TEXT DEFAULT NULL;");
addColumn("ALTER TABLE tasks ADD COLUMN position INTEGER DEFAULT 0;");

// Index so "all of this user's tasks" stays fast
db.exec("CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id)");

module.exports = db;
