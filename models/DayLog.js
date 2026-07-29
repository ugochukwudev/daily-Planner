const mongoose = require("mongoose");

const dayLogSchema = new mongoose.Schema({
  date: { type: String, required: true, unique: true }, // YYYY-MM-DD
  tasksPlanned: { type: Number, default: 0 },
  tasksCompleted: { type: Number, default: 0 },
  hoursPlanned: { type: Number, default: 0 },
  hoursCompleted: { type: Number, default: 0 },
  capacity: { type: Number, default: 6 },
  categories: {
    type: Map,
    of: { planned: Number, completed: Number, hours: Number },
    default: {},
  },
  tasks: [
    {
      title: String,
      category: String,
      hours: Number,
      done: Boolean,
    },
  ],
  insight: { type: String, default: "" }, // AI-generated insight
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("DayLog", dayLogSchema);
