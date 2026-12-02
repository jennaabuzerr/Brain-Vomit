import { useState, useEffect, useRef } from "react";
import { useAuth } from "@clerk/react";
import { apiFetch } from "../api";
import BrainIcon from "../components/BrainIcon";
import "../components/BrainDump.css";
import ThoughtBubble from "../components/ThoughtBubble";
import Legend from "../components/Legend";
import categories from "../data/categories";

// ============================================================
// Scatter Layout — decides where each task tag floats around the
// brain. Think of placing sticky notes on a wall: each note is
// measured first, then put in the first free spot so it never
// covers another note.
// Positions are offsets (x, y) from the center of the brain area.
// ============================================================

// Rough size of a tag in pixels, based on its text length and
// priority (higher priority = bigger text)
// Tags wrap onto extra lines if the name is wider than maxW.
function estimateTagSize(task, maxW) {
  const fontPx =
    task.priority === "High" ? 20.8 : task.priority === "Medium" ? 16 : 13.6;
  const textW = task.name.length * fontPx * 0.6; // text only
  const padding = 30; // left/right padding + border
  if (textW + padding <= maxW) {
    return { w: textW + padding, h: fontPx * 1.4 + 16 };
  }
  const lines = Math.ceil(textW / (maxW - padding));
  return { w: maxW, h: lines * fontPx * 1.3 + 16 };
}

// How far left/right tags may go (narrower on phones)
function getScatterHalfWidth() {
  return Math.min(window.innerWidth - 40, 560) / 2;
}

// Widest a single tag may be before its text wraps to a second line
function getMaxTagWidth() {
  return getScatterHalfWidth() * 2 - 8;
}

// existing = positions already chosen (kept as-is so tags don't jump
// around when you add a new thought)
function layoutScatter(taskList, existing, halfWidth) {
  const result = {};
  const placed = []; // rectangles already taken: { x, y, w, h }
  const gap = 8; // breathing room between tags

  // Step 1: keep the tags that already have a spot
  taskList.forEach((task) => {
    if (existing[task.id]) {
      result[task.id] = existing[task.id];
      placed.push({ ...existing[task.id], ...estimateTagSize(task, getMaxTagWidth()) });
    }
  });

  // Step 2: give every new tag the first free spot, searching
  // outward from the brain in growing rings
  taskList.forEach((task) => {
    if (result[task.id]) return;
    const { w, h } = estimateTagSize(task, getMaxTagWidth());

    // A spot is free if it stays on screen and doesn't overlap any placed tag
    const isFree = (x, y) =>
      Math.abs(x) + w / 2 <= halfWidth &&
      placed.every(
        (p) =>
          Math.abs(x - p.x) >= (w + p.w) / 2 + gap ||
          Math.abs(y - p.y) >= (h + p.h) / 2 + gap,
      );

    // Try many candidate spots across the whole area and take the one
    // closest to the brain (with some randomness so it looks scattered).
    // Tags on the emptier side (above vs below) get a small bonus so they
    // spread evenly instead of piling up on one side.
    const balance = placed.reduce((sum, p) => sum + p.y, 0);
    let spot = null;
    let bestScore = Infinity;
    const maxX = halfWidth - w / 2;
    for (let x = -maxX; x <= maxX; x += 20) {
      for (let y = -800; y <= 800; y += 12) {
        const distance = Math.hypot(x / 1.3, y); // x counts less: area is wider than tall
        if (distance < 90) continue; // leave the middle of the brain clear
        const score =
          distance + Math.random() * 60 + (balance > 0 ? y : -y) * 0.15;
        if (score < bestScore && isFree(x, y)) {
          bestScore = score;
          spot = { x, y };
        }
      }
    }

    // Safety net (should never be needed): stack below everything
    if (!spot) spot = { x: 0, y: placed.length * 50 };

    result[task.id] = spot;
    placed.push({ ...spot, w, h });
  });

  return result;
}

function BrainDump() {
  // ============================================================
  // Auth — getToken proves to the server who is logged in
  // ============================================================
  const { getToken } = useAuth();

  // ============================================================
  // State — data this component tracks and re-renders on
  // ============================================================
  const [tasks, setTasks] = useState([]);
  const [showList, setShowList] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [rawText, setRawText] = useState("");
  const [error, setError] = useState(null);
  const textareaRef = useRef(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    category: "",
    priority: "",
    deadline: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPulsing, setIsPulsing] = useState(false);
  const [scatterPositions, setScatterPositions] = useState({});

  // ============================================================
  // Toast — a small message that pops up after a thought is saved
  // and disappears on its own after a few seconds
  // ============================================================
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  function showToast(message) {
    setToast(message);
    clearTimeout(toastTimer.current); // restart the countdown if one is already showing
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  // Stop the timer if the screen closes while a toast is showing
  useEffect(() => {
    return () => clearTimeout(toastTimer.current);
  }, []);

  // ============================================================
  // Brain Theme — color presets for the brain, saved to
  // localStorage so the choice persists between sessions
  // ============================================================
  const [brainTheme, setBrainTheme] = useState(() => {
    const saved = localStorage.getItem("brainTheme");
    return saved
      ? JSON.parse(saved)
      : { name: "Pink", stroke: "#ff6090", fill: "#ffe0ec" };
  });

  const brainThemes = [
    { name: "Pink", stroke: "#ff6090", fill: "#ffe0ec" },
    { name: "Blue", stroke: "#71c6ed", fill: "#dff0fa" },
    { name: "Green", stroke: "#3fa34d", fill: "#d4f5dc" },
    { name: "Purple", stroke: "#9b59b6", fill: "#ead5f7" },
    { name: "Orange", stroke: "#e8890c", fill: "#fde8c8" },
    { name: "Black", stroke: "#222222", fill: "#eeeeee" },
    { name: "Red", stroke: "#c33b3bff", fill: "#f8bebeff" },
    { name: "Yellow", stroke: "#e1bc04ff", fill: "#f5f5b8ff" },
    { name: "White", stroke: "#b3b0b0ff", fill: "#ffffff" },
  ];

  function handleThemeChange(theme) {
    setBrainTheme(theme);
    localStorage.setItem("brainTheme", JSON.stringify(theme));
  }

  // ============================================================
  // Fetch Tasks — loads all saved tasks from the server on mount
  // ============================================================
  useEffect(() => {
    async function fetchTasks() {
      try {
        const response = await apiFetch(getToken, "/api/tasks");
        const data = await response.json();
        setTasks(data);
        // Choose a non-overlapping scatter position for each task
        setScatterPositions(layoutScatter(data, {}, getScatterHalfWidth()));
      } catch (error) {
        console.error("Could not load tasks", error);
        setError("Could not load your brain, please refresh");
      }
    }
    fetchTasks();
  }, [getToken]);

  // ============================================================
  // Auto-Grow Textarea — expands the thought bubble as you type,
  // capped at 90px with internal scroll past that
  // ============================================================
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      const newHeight = Math.min(textareaRef.current.scrollHeight, 90);
      textareaRef.current.style.height = `${newHeight}px`;
    }
  }, [rawText]);

  // ============================================================
  // Send to Brain — categorizes and saves a new task via AI
  // ============================================================
  async function handleSubmit() {
    if (!rawText.trim()) return; // nothing typed, nothing to send
    setError(null);
    setIsSubmitting(true);
    try {
      const response = await apiFetch(getToken, "/api/categorize", {
        method: "POST",
        body: JSON.stringify({ raw_text: rawText }),
      });
      const created = await response.json(); // the task the AI just made

      const refreshed = await apiFetch(getToken, "/api/tasks");
      const updatedTasks = await refreshed.json();
      setTasks(updatedTasks);
      // Old tags keep their spots; only the new one gets placed
      setScatterPositions(
        layoutScatter(updatedTasks, scatterPositions, getScatterHalfWidth()),
      );
      setIsPulsing(true);
      setTimeout(() => setIsPulsing(false), 400);
      setRawText("");
      showToast(`Added: ${created.name} 🧠`);
    } catch (error) {
      console.error("Something went wrong, please try again", error);
      setError("Something went wrong, please try again");
    } finally {
      setIsSubmitting(false);
    }
  }

  // ============================================================
  // Delete One Task — removes a single task by id
  // ============================================================
  async function handleDelete(id) {
    setError(null);
    try {
      await apiFetch(getToken, `/api/tasks/${id}`, { method: "DELETE" });
      setTasks(tasks.filter((t) => t.id !== id));
    } catch (error) {
      console.error("Something went wrong, please try again", error);
      setError("Something went wrong, please try again");
    }
  }

  // ============================================================
  // Clear Brain — deletes every task at once
  // ============================================================
  async function handleClearBrain() {
    setError(null);
    try {
      // One request clears this user's whole brain
      await apiFetch(getToken, "/api/tasks", { method: "DELETE" });
      setTasks([]);
    } catch (error) {
      console.error("Something went wrong, please try again", error);
      setError("Something went wrong, please try again");
    }
  }

  // ============================================================
  // Start Editing — opens the edit form pre-filled with a task's
  // current values
  // ============================================================
  function handleEditClick(task) {
    setEditingId(task.id);
    setEditForm({
      name: task.name,
      category: task.category,
      priority: task.priority,
      deadline: task.deadline,
    });
  }

  // ============================================================
  // Save Edit — sends updated task fields to the server, then
  // reflects the change in local state
  // ============================================================
  async function handleSaveEdit(id) {
    setError(null);
    try {
      const currentTask = tasks.find((t) => t.id === id);
      await apiFetch(getToken, `/api/tasks/${id}`, {
        method: "PUT",
        body: JSON.stringify({ ...editForm, section: currentTask?.section }),
      });
      // Keep every existing field (position, user_id, etc.), overwrite only what was edited
      setTasks(tasks.map((t) => (t.id === id ? { ...t, ...editForm } : t)));
      setEditingId(null);
    } catch (error) {
      console.error("Something went wrong, please try again", error);
      setError("Something went wrong, please try again");
    }
  }

  // ============================================================
  // Helpers — brain size scales with task count; priority maps
  // to a font size
  // ============================================================
  // (capped so it never grows wider than a phone screen)
  const brainSize = Math.min(340 + tasks.length * 20, 600, window.innerWidth - 30);

  function getPrioritySize(priority) {
    if (priority === "High") {
      return "1.3rem";
    } else if (priority === "Medium") {
      return "1rem";
    } else {
      return "0.85rem";
    }
  }

  // ============================================================
  // Scatter Area Height — grows if tags had to be placed far from
  // the center, so nothing spills over the content below
  // ============================================================
  const scatterExtent = Math.max(
    0,
    ...tasks.map((t) => Math.abs((scatterPositions[t.id] || { y: 0 }).y) + 40),
  );
  const scatterHeight = Math.max(brainSize, scatterExtent * 2 + 20);

  // ============================================================
  // Render
  // ============================================================
  return (
    <div className="brain-dump-page">
      <Legend />
      <div className="legend-actions">
        <button onClick={() => setShowList(!showList)}>
          {showList ? "Hide List" : "Show List"}
        </button>
        <button onClick={handleClearBrain}>Clear Brain</button>
        <div className="theme-picker">
          {brainThemes.map((theme) => (
            <button
              key={theme.name}
              onClick={() => handleThemeChange(theme)}
              title={theme.name}
              style={{
                background: theme.fill,
                border: `3px solid ${theme.stroke}`,
                width: "28px",
                height: "28px",
                borderRadius: "50%",
                padding: 0,
                boxShadow:
                  brainTheme.name === theme.name
                    ? `0 0 0 3px ${theme.stroke}`
                    : "1px 2px 0 #aaa",
              }}
            />
          ))}
        </div>
      </div>
      <div className="brain-scene">
        <p className="brain-label">My Brain</p>
        {showList ? (
          <div
            className="brain-scatter"
            style={{ width: brainSize, height: scatterHeight }}
          >
            {/* Brain stays visible underneath as the center */}
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
              }}
            >
              <div className={`${isPulsing ? "brain-pulse" : ""} brain-fade`}>
                <BrainIcon
                  width={brainSize}
                  color={brainTheme.stroke}
                  fill={brainTheme.fill}
                />
              </div>
            </div>
            {/* Tasks scatter around the brain */}
            {tasks.map((task) => {
              const pos = scatterPositions[task.id] || { x: 0, y: 0 };
              const categoryMatch = categories.find(
                (cat) => cat.name === task.category,
              );
              return (
                <div
                  key={task.id}
                  className="scatter-tag"
                  style={{
                    position: "absolute",
                    left: `calc(50% + ${pos.x}px)`,
                    top: `calc(50% + ${pos.y}px)`,
                    color: categoryMatch?.color || "var(--brain-pink)",
                    fontSize: getPrioritySize(task.priority),
                    transform: "translate(-50%, -50%)",
                    width: "max-content",
                    maxWidth: getMaxTagWidth(), // long names wrap instead of running off screen
                    whiteSpace: "normal",
                    textAlign: "center",
                  }}
                  onClick={() => setSelectedId(task.id)}
                >
                  {task.name}
                  {selectedId === task.id && (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(task.id);
                        }}
                      >
                        ✕
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditClick(task);
                        }}
                      >
                        ✎
                      </button>
                    </>
                  )}
                  {editingId === task.id && (
                    <div className="edit-form">
                      <input
                        value={editForm.name}
                        onChange={(e) =>
                          setEditForm({ ...editForm, name: e.target.value })
                        }
                      />
                      <select
                        value={editForm.category}
                        onChange={(e) =>
                          setEditForm({ ...editForm, category: e.target.value })
                        }
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editForm.priority}
                        onChange={(e) =>
                          setEditForm({ ...editForm, priority: e.target.value })
                        }
                      >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                      <input
                        type="date"
                        value={editForm.deadline}
                        onChange={(e) =>
                          setEditForm({ ...editForm, deadline: e.target.value })
                        }
                      />
                      <button onClick={() => handleSaveEdit(task.id)}>
                        Save
                      </button>
                      <button onClick={() => setEditingId(null)}>Cancel</button>
                    </div>
                  )}
                </div>
              );
            })}
            {tasks.length === 0 && (
              <p
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                }}
              >
                Your brain is empty!
              </p>
            )}
          </div>
        ) : (
          <div
            className={isPulsing ? "brain-pulse" : ""}
            style={{ display: "inline-block" }}
          >
            <BrainIcon
              width={brainSize}
              color={brainTheme.stroke}
              fill={brainTheme.fill}
            />
          </div>
        )}
        <div
          className="bubble-container"
          // sits just right of the brain (the brain is centered in a 400px scene)
          style={{ top: 15, left: (400 + brainSize) / 2 + 20 }}
        >
          <ThoughtBubble />
          <textarea
            className="thought-bubble"
            placeholder="Type Here..."
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            ref={textareaRef}
          />
          <button
            className="send-to-brain-btn"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Thinking..." : "Send to Brain"}
          </button>
        </div>

        {/* ============================================================
            Mobile Input — phones hide the thought bubble (no room for
            it), so this full-width box takes over at 600px and below.
            It shares rawText + handleSubmit with the bubble.
            ============================================================ */}
        <form
          className="mobile-dump"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <textarea
            className="mobile-dump-input"
            placeholder="Dump your thoughts here..."
            rows={3}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Thinking..." : "Send to Brain"}
          </button>
        </form>

        <br />
        {error && <p>{error}</p>}
      </div>

      {/* Pop-up confirmation after a thought is saved */}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

export default BrainDump;
