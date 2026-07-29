const router = require("express").Router();
const Task = require("../models/Task");
const DayLog = require("../models/DayLog");
const {
  getPlanningInsight,
  getDayReview,
  getWeeklyInsight,
} = require("../services/insight");

// --- Helpers ---
function today() {
  return new Date().toISOString().slice(0, 10);
}

// ========================
// TASKS
// ========================

// Get tasks for a date (defaults to today)
router.get("/tasks", async (req, res) => {
  try {
    const date = req.query.date || today();
    const tasks = await Task.find({ date }).sort({ createdAt: 1 });
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a task
router.post("/tasks", async (req, res) => {
  try {
    const { title, category, hours, date } = req.body;
    const task = await Task.create({
      title,
      category: category || "code",
      hours: hours || 1,
      date: date || today(),
    });
    res.status(201).json(task);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Toggle task completion
router.patch("/tasks/:id/toggle", async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    task.done = !task.done;
    task.completedAt = task.done ? new Date() : null;
    await task.save();
    res.json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a task
router.delete("/tasks/:id", async (req, res) => {
  try {
    await Task.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================
// DAY LOGS
// ========================

// Archive today (end of day)
router.post("/days/archive", async (req, res) => {
  try {
    const { date, capacity } = req.body;
    const targetDate = date || today();
    const tasks = await Task.find({ date: targetDate });

    if (!tasks.length)
      return res.status(400).json({ error: "No tasks to archive" });

    const completed = tasks.filter((t) => t.done);
    const categories = {};
    tasks.forEach((t) => {
      if (!categories[t.category]) {
        categories[t.category] = { planned: 0, completed: 0, hours: 0 };
      }
      categories[t.category].planned++;
      categories[t.category].hours += t.hours;
      if (t.done) categories[t.category].completed++;
    });

    const dayLog = await DayLog.findOneAndUpdate(
      { date: targetDate },
      {
        date: targetDate,
        tasksPlanned: tasks.length,
        tasksCompleted: completed.length,
        hoursPlanned: tasks.reduce((s, t) => s + t.hours, 0),
        hoursCompleted: completed.reduce((s, t) => s + t.hours, 0),
        capacity: capacity || 6,
        categories,
        tasks: tasks.map((t) => ({
          title: t.title,
          category: t.category,
          hours: t.hours,
          done: t.done,
        })),
      },
      { upsert: true, new: true }
    );

    // Generate AI review
    const recentLogs = await DayLog.find({
      date: { $lt: targetDate },
    })
      .sort({ date: -1 })
      .limit(7);

    const insight = await getDayReview(dayLog, recentLogs.reverse());
    dayLog.insight = insight;
    await dayLog.save();

    res.json(dayLog);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get day logs (history)
router.get("/days", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 30;
    const logs = await DayLog.find().sort({ date: -1 }).limit(limit);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get a specific day log
router.get("/days/:date", async (req, res) => {
  try {
    const log = await DayLog.findOne({ date: req.params.date });
    if (!log) return res.status(404).json({ error: "No log for this date" });
    res.json(log);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================
// AI INSIGHTS
// ========================

// Planning check — call when loading today's tasks
router.post("/insight/plan", async (req, res) => {
  try {
    const { tasks, capacity } = req.body;
    if (!tasks?.length)
      return res.json({ insight: "No tasks to analyze." });
    const insight = await getPlanningInsight(tasks, capacity || 6);
    res.json({ insight });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Weekly review
router.get("/insight/weekly", async (req, res) => {
  try {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekStr = weekAgo.toISOString().slice(0, 10);

    const logs = await DayLog.find({ date: { $gte: weekStr } }).sort({
      date: 1,
    });
    const insight = await getWeeklyInsight(logs);
    res.json({ insight, days: logs.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================
// SETTINGS
// ========================

// Simple settings store (capacity, etc) — uses a DayLog-less approach
const Settings = require("mongoose").model(
  "Settings",
  new require("mongoose").Schema({
    key: { type: String, unique: true },
    value: require("mongoose").Schema.Types.Mixed,
  })
);

router.get("/settings/:key", async (req, res) => {
  try {
    const s = await Settings.findOne({ key: req.params.key });
    res.json({ value: s ? s.value : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/settings/:key", async (req, res) => {
  try {
    const s = await Settings.findOneAndUpdate(
      { key: req.params.key },
      { value: req.body.value },
      { upsert: true, new: true }
    );
    res.json({ value: s.value });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
