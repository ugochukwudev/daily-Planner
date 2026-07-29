const mongoose = require("mongoose");

const pushSubSchema = new mongoose.Schema({
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: String,
    auth: String,
  },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("PushSub", pushSubSchema);
