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
// Helper — the next free position number at the bottom of a
// user's list, so new tasks land at the end
// ============================================================
function nextPosition(userId) {
  const row = db
    .prepare('SELECT COALESCE(MAX(position), 0) + 1 AS next FROM tasks WHERE user_id = ?')
    .get(userId);
  return row.next;
}

// ============================================================
// Create Task — saves a task with already-known fields
// ============================================================
app.post('/api/tasks', (req, res) => {
  const { raw_text, name, deadline, category, priority } = req.body;

  db.prepare(
    'INSERT INTO tasks (raw_text, name, deadline, category, priority, created_at, user_id, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(raw_text, name, deadline, category, priority, new Date().toISOString(), req.userId, nextPosition(req.userId));

  res.send('Task saved');
});

// ============================================================
// Read Tasks — returns only the logged-in user's tasks,
// in their saved order
// ============================================================
app.get('/api/tasks', (req, res) => {
  const tasks = db
    .prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY position ASC, id ASC')
    .all(req.userId);
  res.json(tasks);
});

// ============================================================
// Categorize + Create — sends raw text to the AI, saves the
// structured result it returns
// ============================================================
app.post('/api/categorize', async (req, res) => {
  try {
    const { raw_text } = req.body;
    if (!raw_text || !raw_text.trim()) {
      return res.status(400).json({ error: 'Type something first' });
    }

    const structuredTask = await categorizeTask(raw_text);

    db.prepare(
      'INSERT INTO tasks (raw_text, name, deadline, category, priority, created_at, user_id, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      raw_text,
      structuredTask.name,
      structuredTask.deadline,
      structuredTask.category,
      structuredTask.priority,
      new Date().toISOString(),
      req.userId,
      nextPosition(req.userId)
    );

    res.json(structuredTask);
  } catch (err) {
    console.error('Categorize failed:', err);
    res.status(500).json({ error: 'Could not categorize that thought' });
  }
});

// ============================================================
// Save Order — receives the full list of task ids in their new
// order and stores each one's position. The WHERE user_id check
// means you can never reorder someone else's tasks.
// ============================================================
app.put('/api/tasks/order', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) {
    return res.status(400).json({ error: 'ids must be an array' });
  }

  const update = db.prepare('UPDATE tasks SET position = ? WHERE id = ? AND user_id = ?');
  const saveAll = db.transaction((list) => {
    list.forEach((id, index) => update.run(index + 1, id, req.userId));
  });
  saveAll(ids);

  res.send('Order saved');
});

// ============================================================
// Clear Brain — deletes every task belonging to this user
// ============================================================
app.delete('/api/tasks', (req, res) => {
  db.prepare('DELETE FROM tasks WHERE user_id = ?').run(req.userId);
  res.send('Brain cleared');
});

// ============================================================
// Delete Task — removes one of this user's tasks by id
// ============================================================
app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;

  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, req.userId);

  res.send('Task deleted');
});

// ============================================================
// Update Task — edits an existing task's fields including
// optional section override from drag-and-drop
// ============================================================
app.put('/api/tasks/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, deadline, category, priority, section } = req.body;

    db.prepare(
      'UPDATE tasks SET name = ?, category = ?, priority = ?, deadline = ?, section = ? WHERE id = ? AND user_id = ?'
    ).run(name, category, priority, deadline, section ?? null, id, req.userId);

    res.send('Task Updated');
  } catch (err) {
    console.error('Update failed:', err);
    res.status(500).json({ error: 'Could not update task' });
  }
});

// ============================================================
// Update Section Only — called by drag-and-drop to move a task
// between sections without touching any other fields
// ============================================================
app.patch('/api/tasks/:id/section', (req, res) => {
  const { id } = req.params;
  const { section } = req.body;

  db.prepare('UPDATE tasks SET section = ? WHERE id = ? AND user_id = ?').run(section, id, req.userId);

  res.send('Section updated');
});

// ============================================================
// Start Server
// ============================================================
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
