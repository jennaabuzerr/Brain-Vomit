/*
  This file handles the server's logic and functionality for Brain Vomit.
  It handles all API requests and deals with the database interactions.
  v2: every route is protected by Clerk, and every query is filtered
  by the logged-in user so each person only ever sees their own brain.
 */

// ============================================================
// Imports & Setup
// ============================================================
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { clerkMiddleware, getAuth } = require('@clerk/express');
const db = require('./db');
const categorizeTask = require('./ai');

const app = express();

// ============================================================
// CORS — which websites may call this server
// (the live site, plus localhost for development)
// ============================================================
app.use(cors({
  origin: [
    'https://brain-vomit.vercel.app',
    'http://localhost:5173',
  ],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

// ============================================================
// Health Check — public, no login needed
// ============================================================
app.get('/', (req, res) => {
  res.send('Brain Vomit server is running');
});

// ============================================================
// Auth — clerkMiddleware reads the login token on every request.
// requireUser blocks anyone who isn't logged in and stores their
// id on req.userId for the routes below to use.
// ============================================================
app.use(clerkMiddleware());

function requireUser(req, res, next) {
  const { userId } = getAuth(req);
  if (!userId) {
    return res.status(401).json({ error: 'Please sign in' });
  }
  req.userId = userId;
  next();
}

app.use('/api', requireUser);

// ============================================================
// Helpers
//   nextPosition — the next free position at the bottom of a
//   user's list, so new tasks land at the end
//   parseId — turns "12" into 12, or null if it isn't a whole number
// ============================================================
async function nextPosition(userId) {
  const { rows } = await db.query(
    'SELECT COALESCE(MAX(position), 0) + 1 AS next FROM tasks WHERE user_id = $1',
    [userId]
  );
  return rows[0].next;
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

// ============================================================
// Create Task — saves a task with already-known fields
// ============================================================
app.post('/api/tasks', async (req, res) => {
  const { raw_text, name, deadline, category, priority } = req.body;

  await db.query(
    'INSERT INTO tasks (raw_text, name, deadline, category, priority, created_at, user_id, position) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
    [raw_text, name, deadline, category, priority, new Date().toISOString(), req.userId, await nextPosition(req.userId)]
  );

  res.send('Task saved');
});

// ============================================================
// Read Tasks — returns only the logged-in user's tasks,
// in their saved order
// ============================================================
app.get('/api/tasks', async (req, res) => {
  const { rows } = await db.query(
    'SELECT * FROM tasks WHERE user_id = $1 ORDER BY position ASC, id ASC',
    [req.userId]
  );
  res.json(rows);
});

// ============================================================
// Categorize + Create — sends raw text to the AI, saves the
// structured result it returns
// ============================================================
app.post('/api/categorize', async (req, res) => {
  const { raw_text } = req.body;
  if (!raw_text || !raw_text.trim()) {
    return res.status(400).json({ error: 'Type something first' });
  }

  const structuredTask = await categorizeTask(raw_text);

  await db.query(
    'INSERT INTO tasks (raw_text, name, deadline, category, priority, created_at, user_id, position) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
    [
      raw_text,
      structuredTask.name,
      structuredTask.deadline,
      structuredTask.category,
      structuredTask.priority,
      new Date().toISOString(),
      req.userId,
      await nextPosition(req.userId),
    ]
  );

  res.json(structuredTask);
});

// ============================================================
// Save Order — receives the full list of task ids in their new
// order and stores each one's position in a single statement.
// The user_id check means you can never reorder someone else's tasks.
// ============================================================
app.put('/api/tasks/order', async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) {
    return res.status(400).json({ error: 'ids must be an array of numbers' });
  }

  await db.query(
    `UPDATE tasks SET position = v.pos
     FROM unnest($1::int[]) WITH ORDINALITY AS v(id, pos)
     WHERE tasks.id = v.id AND tasks.user_id = $2`,
    [ids, req.userId]
  );

  res.send('Order saved');
});

// ============================================================
// Clear Brain — deletes every task belonging to this user
// ============================================================
app.delete('/api/tasks', async (req, res) => {
  await db.query('DELETE FROM tasks WHERE user_id = $1', [req.userId]);
  res.send('Brain cleared');
});

// ============================================================
// Delete Task — removes one of this user's tasks by id
// ============================================================
app.delete('/api/tasks/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Bad task id' });

  await db.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [id, req.userId]);

  res.send('Task deleted');
});

// ============================================================
// Update Task — edits an existing task's fields including
// optional section override from drag-and-drop
// ============================================================
app.put('/api/tasks/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Bad task id' });

  const { name, deadline, category, priority, section } = req.body;

  await db.query(
    'UPDATE tasks SET name = $1, category = $2, priority = $3, deadline = $4, section = $5 WHERE id = $6 AND user_id = $7',
    [name, category, priority, deadline, section ?? null, id, req.userId]
  );

  res.send('Task Updated');
});

// ============================================================
// Update Section Only — called by drag-and-drop to move a task
// between sections without touching any other fields
// ============================================================
app.patch('/api/tasks/:id/section', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Bad task id' });

  await db.query(
    'UPDATE tasks SET section = $1 WHERE id = $2 AND user_id = $3',
    [req.body.section ?? null, id, req.userId]
  );

  res.send('Section updated');
});

// ============================================================
// Error Handler — any failure above (database down, AI error)
// ends up here and returns JSON instead of crashing the server
// ============================================================
app.use((err, req, res, next) => {
  console.error('Request failed:', err);
  res.status(500).json({ error: 'Something went wrong' });
});

// ============================================================
// Start Server
// ============================================================
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
