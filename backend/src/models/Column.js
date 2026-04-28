import mongoose from "mongoose";

const columnSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Board",
      required: true,
      index: true
    },
    order: { type: Number, required: true, index: true }
  },
  { timestamps: true }
);

columnSchema.index({ boardId: 1, order: 1 });

export const Column = mongoose.model("Column", columnSchema);

