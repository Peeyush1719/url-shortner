import mongoose from "mongoose";

const urlSchema = new mongoose.Schema(
  {
    originalUrl: { type: String, required: true },
    shortId: { type: String, required: true, unique: true },
    clicks: { type: Number, default: 0 },
    qrClicks: { type: Number, default: 0 },
    daily: { type: Map, of: Number, default: {} }, // "YYYY-MM-DD" -> clicks
    expiresAt: { type: Date, default: null }, // null = never
    statsKey: { type: String }, // secret needed to view analytics
  },
  { timestamps: true }
);

// Delete links 30 days after they expire
urlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export default mongoose.model("Url", urlSchema);
