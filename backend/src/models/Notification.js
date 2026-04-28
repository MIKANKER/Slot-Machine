import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["ASSIGNED", "DUE_SOON"], required: true },
    boardId: { type: mongoose.Schema.Types.ObjectId, ref: "Board", required: true, index: true },
    cardId: { type: mongoose.Schema.Types.ObjectId, ref: "Card", required: true, index: true },
    message: { type: String, required: true },
    readAt: { type: Date, default: null }
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification = mongoose.model("Notification", notificationSchema);

