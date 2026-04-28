import mongoose from "mongoose";

const cardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    color: { type: String, default: "gray" },
    dueDate: { type: Date, default: null },
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Board",
      required: true,
      index: true
    },
    columnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Column",
      required: true,
      index: true
    },
    order: { type: Number, required: true, index: true },
    assignedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
  },
  { timestamps: true }
);

cardSchema.index({ boardId: 1, columnId: 1, order: 1 });

export const Card = mongoose.model("Card", cardSchema);

