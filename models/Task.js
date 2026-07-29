const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  category: {
    type: String,
    enum: ["code", "meeting", "trading", "learning", "other"],
    default: "code",
  },
  hours: { type: Number, required: true, min: 0.25, max: 8 },
  done: { type: Boolean, default: false },
  date: { type: String, required: true, index: true }, // YYYY-MM-DD
  completedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Task", taskSchema);
