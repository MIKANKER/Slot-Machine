import express from "express";
import { z } from "zod";
import { validate } from "../http/validate.js";
import { HttpError } from "../http/errors.js";
import { Card } from "../models/Card.js";
import { Column } from "../models/Column.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { columnAccessRequired, cardAccessRequired } from "../middleware/permissions.js";

function uniq(arr) {
  return Array.from(new Set(arr.map((x) => x.toString())));
}

export function createCardsRouter({ io }) {
  const router = express.Router();

  router.post(
    "/columns/:columnId/cards",
    columnAccessRequired,
    validate(
      z.object({
        title: z.string().min(1).max(120)
      })
    ),
    async (req, res, next) => {
      try {
        const { title } = req.validated;
        const columnId = req.params.columnId;
        const boardId = req.params.boardId;

        const max = await Card.findOne({ columnId }).sort({ order: -1 }).lean();
        const order = max ? max.order + 1 : 0;
        const card = await Card.create({
          title,
          description: "",
          color: "gray",
          dueDate: null,
          boardId,
          columnId,
          order,
          assignedUserIds: []
        });

        const payload = {
          id: card._id.toString(),
          title: card.title,
          description: card.description,
          color: card.color,
          dueDate: card.dueDate,
          boardId,
          columnId,
          order: card.order,
          assignedUserIds: []
        };

        res.status(201).json({ card: payload });
        io.to(`board:${boardId}`).emit("card:created", {
          boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: payload
        });
      } catch (e) {
        next(e);
      }
    }
  );

  router.patch(
    "/cards/:cardId",
    cardAccessRequired,
    validate(
      z.object({
        title: z.string().min(1).max(120).optional(),
        description: z.string().max(5000).optional(),
        color: z.string().max(30).optional(),
        dueDate: z.string().datetime().nullable().optional(),
        assignedUserIds: z.array(z.string().min(1)).optional()
      })
    ),
    async (req, res, next) => {
      try {
        const boardId = req.params.boardId;
        const cardId = req.params.cardId;

        const update = {};
        const v = req.validated;
        if (v.title !== undefined) update.title = v.title;
        if (v.description !== undefined) update.description = v.description;
        if (v.color !== undefined) update.color = v.color;
        if (v.dueDate !== undefined) update.dueDate = v.dueDate ? new Date(v.dueDate) : null;
        if (v.assignedUserIds !== undefined) update.assignedUserIds = uniq(v.assignedUserIds);

        const before = await Card.findById(cardId).lean();
        const updated = await Card.findByIdAndUpdate(cardId, update, { new: true }).lean();

        const payload = {
          id: updated._id.toString(),
          title: updated.title,
          description: updated.description,
          color: updated.color,
          dueDate: updated.dueDate,
          boardId: updated.boardId.toString(),
          columnId: updated.columnId.toString(),
          order: updated.order,
          assignedUserIds: (updated.assignedUserIds ?? []).map((u) => u.toString())
        };

        res.json({ card: payload });

        io.to(`board:${boardId}`).emit("card:updated", {
          boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: payload
        });

        // Notifications for newly assigned users
        if (v.assignedUserIds !== undefined) {
          const prev = new Set((before.assignedUserIds ?? []).map((u) => u.toString()));
          const now = new Set((updated.assignedUserIds ?? []).map((u) => u.toString()));
          const newlyAssigned = Array.from(now).filter((u) => !prev.has(u) && u !== req.user.id);
          if (newlyAssigned.length) {
            const users = await User.find({ _id: { $in: newlyAssigned } }).lean();
            const byId = new Map(users.map((u) => [u._id.toString(), u]));
            const notifs = newlyAssigned
              .filter((uid) => byId.has(uid))
              .map((uid) => ({
                userId: uid,
                type: "ASSIGNED",
                boardId,
                cardId,
                message: `You were assigned to “${updated.title}”.`,
                readAt: null
              }));
            if (notifs.length) {
              const created = await Notification.insertMany(notifs);
              for (const n of created) {
                io.to(`board:${boardId}`).emit("notification:created", {
                  boardId,
                  actorId: req.user.id,
                  txId: req.txId,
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
          }
        }
      } catch (e) {
        next(e);
      }
    }
  );

  router.delete("/cards/:cardId", cardAccessRequired, async (req, res, next) => {
    try {
      const cardId = req.params.cardId;
      const boardId = req.params.boardId;
      await Promise.all([Card.deleteOne({ _id: cardId }), Notification.deleteMany({ cardId })]);
      res.status(204).end();

      io.to(`board:${boardId}`).emit("card:deleted", {
        boardId,
        actorId: req.user.id,
        txId: req.txId,
        data: { id: cardId }
      });
    } catch (e) {
      next(e);
    }
  });

  router.put(
    "/cards/:cardId/move",
    cardAccessRequired,
    validate(
      z.object({
        toColumnId: z.string().min(1),
        fromColumnId: z.string().min(1),
        toCardIdsInOrder: z.array(z.string().min(1)),
        fromCardIdsInOrder: z.array(z.string().min(1))
      })
    ),
    async (req, res, next) => {
      try {
        const { toColumnId, fromColumnId, toCardIdsInOrder, fromCardIdsInOrder } = req.validated;
        const boardId = req.params.boardId;
        const cardId = req.params.cardId;

        const [toCol, fromCol] = await Promise.all([
          Column.findById(toColumnId).lean(),
          Column.findById(fromColumnId).lean()
        ]);
        if (!toCol || !fromCol) throw new HttpError(404, "NOT_FOUND", "Column not found");
        if (toCol.boardId.toString() !== boardId || fromCol.boardId.toString() !== boardId) {
          throw new HttpError(400, "BAD_REQUEST", "Column not in board");
        }

        // Basic sanity: moved card must appear in destination list
        if (!toCardIdsInOrder.includes(cardId)) {
          throw new HttpError(400, "BAD_REQUEST", "Destination list must include moved card");
        }

        // Update moved card's columnId if needed
        await Card.updateOne({ _id: cardId }, { $set: { columnId: toColumnId, boardId } });

        // Reorder cards in both columns
        const ops = [];
        for (let i = 0; i < toCardIdsInOrder.length; i++) {
          ops.push({
            updateOne: {
              filter: { _id: toCardIdsInOrder[i], boardId },
              update: { $set: { order: i, columnId: toColumnId } }
            }
          });
        }
        if (fromColumnId !== toColumnId) {
          for (let i = 0; i < fromCardIdsInOrder.length; i++) {
            ops.push({
              updateOne: {
                filter: { _id: fromCardIdsInOrder[i], boardId },
                update: { $set: { order: i, columnId: fromColumnId } }
              }
            });
          }
        }

        if (ops.length) await Card.bulkWrite(ops);

        res.json({ ok: true });
        io.to(`board:${boardId}`).emit("card:moved", {
          boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: { cardId, toColumnId, fromColumnId, toCardIdsInOrder, fromCardIdsInOrder }
        });
      } catch (e) {
        next(e);
      }
    }
  );

  return router;
}

