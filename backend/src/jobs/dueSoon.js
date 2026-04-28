import cron from "node-cron";
import { Card } from "../models/Card.js";
import { Notification } from "../models/Notification.js";

export function startDueSoonJob({ io }) {
  // Hourly
  cron.schedule("0 * * * *", async () => {
    const now = new Date();
    const until = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const cards = await Card.find({
      dueDate: { $ne: null, $gte: now, $lte: until },
      assignedUserIds: { $exists: true, $not: { $size: 0 } }
    })
      .select({ _id: 1, boardId: 1, title: 1, dueDate: 1, assignedUserIds: 1 })
      .lean();

    for (const card of cards) {
      for (const userId of card.assignedUserIds ?? []) {
        const uid = userId.toString();
        const recent = await Notification.findOne({
          userId: uid,
          cardId: card._id,
          type: "DUE_SOON",
          createdAt: { $gte: new Date(now.getTime() - 12 * 60 * 60 * 1000) }
        }).lean();
        if (recent) continue;

        const n = await Notification.create({
          userId: uid,
          type: "DUE_SOON",
          boardId: card.boardId,
          cardId: card._id,
          message: `Due soon: “${card.title}”.`,
          readAt: null
        });

        io.to(`board:${card.boardId.toString()}`).emit("notification:created", {
          boardId: card.boardId.toString(),
          actorId: "system",
          txId: null,
          data: {
            id: n._id.toString(),
            userId: n.userId.toString(),
            type: n.type,
            cardId: n.cardId.toString(),
            message: n.message,
            readAt: n.readAt,
            createdAt: n.createdAt
          }
        });
      }
    }
  });
}

