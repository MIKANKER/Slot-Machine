import express from "express";
import { z } from "zod";
import { validate } from "../http/validate.js";
import { Column } from "../models/Column.js";
import { Card } from "../models/Card.js";
import { boardAccessRequired, columnAccessRequired } from "../middleware/permissions.js";

export function createColumnsRouter({ io }) {
  const router = express.Router();

  router.post(
    "/boards/:boardId/columns",
    boardAccessRequired,
    validate(z.object({ title: z.string().min(1).max(40) })),
    async (req, res, next) => {
      try {
        const boardId = req.params.boardId;
        const { title } = req.validated;
        const max = await Column.findOne({ boardId }).sort({ order: -1 }).lean();
        const order = max ? max.order + 1 : 0;
        const col = await Column.create({ title, boardId, order });

        res.status(201).json({
          column: { id: col._id.toString(), title: col.title, boardId, order: col.order }
        });

        io.to(`board:${boardId}`).emit("column:created", {
          boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: { id: col._id.toString(), title: col.title, boardId, order: col.order }
        });
      } catch (e) {
        next(e);
      }
    }
  );

  router.patch(
    "/columns/:columnId",
    columnAccessRequired,
    validate(z.object({ title: z.string().min(1).max(40) })),
    async (req, res, next) => {
      try {
        const { title } = req.validated;
        const updated = await Column.findByIdAndUpdate(req.params.columnId, { title }, { new: true }).lean();
        res.json({ column: { id: updated._id.toString(), title: updated.title } });

        io.to(`board:${req.params.boardId}`).emit("column:updated", {
          boardId: req.params.boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: { id: updated._id.toString(), title: updated.title }
        });
      } catch (e) {
        next(e);
      }
    }
  );

  router.delete("/columns/:columnId", columnAccessRequired, async (req, res, next) => {
    try {
      const columnId = req.params.columnId;
      const boardId = req.params.boardId;
      await Promise.all([Column.deleteOne({ _id: columnId }), Card.deleteMany({ columnId })]);
      res.status(204).end();

      io.to(`board:${boardId}`).emit("column:deleted", {
        boardId,
        actorId: req.user.id,
        txId: req.txId,
        data: { id: columnId }
      });
    } catch (e) {
      next(e);
    }
  });

  return router;
}

