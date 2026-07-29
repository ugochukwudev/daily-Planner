require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cron = require("node-cron");
const webpush = require("web-push");
const path = require("path");
const apiRoutes = require("./routes/api");
const PushSub = require("./models/PushSub");

const app = express();
const PORT = process.env.PORT || 3456;

// --- Middleware ---
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- VAPID setup ---
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_MAILTO || "mailto:dev@dailyload.app",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

// --- Routes ---
app.use("/api", apiRoutes);

// VAPID public key endpoint
app.get("/api/vapid-key", (req, res) => {
  res.json({ key: process.env.VAPID_PUBLIC_KEY || "" });
});

// Push subscription
app.post("/api/push/subscribe", async (req, res) => {
  try {
    const { subscription } = req.body;
    await PushSub.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      { ...subscription, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Send push to all subscribers ---
async function sendPushToAll(title, body, tag) {
  const subs = await PushSub.find();
  const payload = JSON.stringify({ title, body, tag });
  const dead = [];

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        payload
      );
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        dead.push(sub._id);
      }
    }
  }

  if (dead.length) await PushSub.deleteMany({ _id: { $in: dead } });
}

// --- Cron: Morning planning reminder (8:00 AM) ---
cron.schedule("0 8 * * 1-6", () => {
  sendPushToAll(
    "Plan your day",
    "What's the mission today? Load up your tasks before you start.",
    "morning"
  );
});

// --- Cron: Midday check-in (1:00 PM) ---
cron.schedule("0 13 * * 1-6", () => {
  sendPushToAll(
    "Midday check",
    "How's the progress? Check off what you've done.",
    "midday"
  );
});

// --- Cron: End of day wrap (6:00 PM) ---
cron.schedule("0 18 * * 1-6", () => {
  sendPushToAll(
    "Wrap it up",
    "Time to review your day. Archive and get your AI debrief.",
    "evening"
  );
});

// --- SPA fallback ---
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// --- Connect DB & Start ---
mongoose
  .connect(process.env.MONGO_URI || "mongodb://localhost:27017/daily-load")
  .then(() => {
    console.log("✓ MongoDB connected");
    app.listen(PORT, () => {
      console.log(`✓ Daily Load running → http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("✗ MongoDB connection failed:", err.message);
    process.exit(1);
  });
