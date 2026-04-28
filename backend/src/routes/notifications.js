import express from "express";
import { Notification } from "../models/Notification.js";
import { HttpError } from "../http/errors.js";

export const notificationsRouter = express.Router();

notificationsRouter.get("/", async (req, res) => {
  const notifs = await Notification.find({ userId: req.user.id })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json({
    notifications: notifs.map((n) => ({
      id: n._id.toString(),
      userId: n.userId.toString(),
      type: n.type,
      boardId: n.boardId.toString(),
      cardId: n.cardId.toString(),
      message: n.message,
      readAt: n.readAt,
      createdAt: n.createdAt
    }))
  });
});

notificationsRouter.put("/:notificationId/read", async (req, res, next) => {
  try {
    const { notificationId } = req.params;
    const updated = await Notification.findOneAndUpdate(
      { _id: notificationId, userId: req.user.id },
      { $set: { readAt: new Date() } },
      { new: true }
    ).lean();
    if (!updated) throw new HttpError(404, "NOT_FOUND", "Notification not found");
    res.json({ notification: { id: updated._id.toString(), readAt: updated.readAt } });
  } catch (e) {
    next(e);
  }
});

