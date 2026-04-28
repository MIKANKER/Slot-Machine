import mongoose from "mongoose";

const boardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    collaboratorIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", index: true }]
  },
  { timestamps: true }
);

boardSchema.index({ ownerId: 1 });
boardSchema.index({ collaboratorIds: 1 });

export const Board = mongoose.model("Board", boardSchema);

