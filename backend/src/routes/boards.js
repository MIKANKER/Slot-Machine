import express from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Board } from "../models/Board.js";
import { Column } from "../models/Column.js";
import { Card } from "../models/Card.js";
import { User } from "../models/User.js";
import { validate } from "../http/validate.js";
import { HttpError } from "../http/errors.js";
import { boardAccessRequired, ownerOnly } from "../middleware/permissions.js";

export function createBoardsRouter({ io }) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const uid = req.user.id;
    const boards = await Board.find({
      $or: [{ ownerId: uid }, { collaboratorIds: uid }]
    })
      .sort({ updatedAt: -1 })
      .lean();
    res.json({
      boards: boards.map((b) => ({
        id: b._id.toString(),
        title: b.title,
        ownerId: b.ownerId.toString(),
        collaboratorIds: (b.collaboratorIds ?? []).map((c) => c.toString())
      }))
    });
  });

  router.post(
    "/",
    validate(z.object({ title: z.string().min(1).max(80) })),
    async (req, res, next) => {
      try {
        const { title } = req.validated;
        const board = await Board.create({ title, ownerId: req.user.id, collaboratorIds: [] });

        // Create default columns
        const defaults = ["To Do", "In Progress", "Done"];
        await Column.insertMany(
          defaults.map((t, idx) => ({ title: t, boardId: board._id, order: idx }))
        );

        res.status(201).json({ board: { id: board._id.toString(), title: board.title } });
      } catch (e) {
        next(e);
      }
    }
  );

  router.get("/:boardId", boardAccessRequired, async (req, res) => {
    const boardId = req.params.boardId;
    const board = req.board;
    const [columns, cards] = await Promise.all([
      Column.find({ boardId }).sort({ order: 1 }).lean(),
      Card.find({ boardId }).sort({ order: 1 }).lean()
    ]);

    res.json({
      board: {
        id: board._id.toString(),
        title: board.title,
        ownerId: board.ownerId.toString(),
        collaboratorIds: (board.collaboratorIds ?? []).map((c) => c.toString()),
        role: req.boardRole
      },
      columns: columns.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        boardId: c.boardId.toString(),
        order: c.order
      })),
      cards: cards.map((cd) => ({
        id: cd._id.toString(),
        title: cd.title,
        description: cd.description,
        color: cd.color,
        dueDate: cd.dueDate,
        boardId: cd.boardId.toString(),
        columnId: cd.columnId.toString(),
        order: cd.order,
        assignedUserIds: (cd.assignedUserIds ?? []).map((u) => u.toString())
      }))
    });
  });

  router.get("/:boardId/members", boardAccessRequired, async (req, res) => {
    const board = req.board;
    const ids = [board.ownerId.toString(), ...(board.collaboratorIds ?? []).map((c) => c.toString())];
    const users = await User.find({ _id: { $in: ids } })
      .select({ username: 1, email: 1 })
      .lean();
    res.json({
      members: users.map((u) => ({ id: u._id.toString(), username: u.username, email: u.email })),
      ownerId: board.ownerId.toString()
    });
  });

  router.patch(
    "/:boardId",
    boardAccessRequired,
    ownerOnly,
    validate(z.object({ title: z.string().min(1).max(80) })),
    async (req, res, next) => {
      try {
        const { title } = req.validated;
        const board = await Board.findByIdAndUpdate(
          req.params.boardId,
          { title },
          { new: true }
        ).lean();

        res.json({ board: { id: board._id.toString(), title: board.title } });
      } catch (e) {
        next(e);
      }
    }
  );

  router.delete("/:boardId", boardAccessRequired, ownerOnly, async (req, res, next) => {
    try {
      const boardId = req.params.boardId;
      await Promise.all([
        Board.deleteOne({ _id: boardId }),
        Column.deleteMany({ boardId }),
        Card.deleteMany({ boardId })
      ]);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  router.post(
    "/:boardId/collaborators",
    boardAccessRequired,
    ownerOnly,
    validate(z.object({ email: z.string().email() })),
    async (req, res, next) => {
      try {
        const { email } = req.validated;
        const user = await User.findOne({ email: email.toLowerCase() }).lean();
        if (!user) throw new HttpError(404, "NOT_FOUND", "User not found");
        if (user._id.toString() === req.user.id) {
          throw new HttpError(400, "BAD_REQUEST", "Cannot invite yourself");
        }

        const updated = await Board.findOneAndUpdate(
          { _id: req.params.boardId },
          { $addToSet: { collaboratorIds: user._id } },
          { new: true }
        ).lean();

        res.json({
          board: {
            id: updated._id.toString(),
            collaboratorIds: (updated.collaboratorIds ?? []).map((c) => c.toString())
          }
        });

        // Broadcast membership change (clients can re-fetch if needed)
        io.to(`board:${req.params.boardId}`).emit("board:collaborators", {
          boardId: req.params.boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: { collaboratorIds: (updated.collaboratorIds ?? []).map((c) => c.toString()) }
        });
      } catch (e) {
        next(e);
      }
    }
  );

  router.delete(
    "/:boardId/collaborators/:userId",
    boardAccessRequired,
    ownerOnly,
    async (req, res, next) => {
      try {
        const { userId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(userId)) {
          throw new HttpError(400, "BAD_ID", "Invalid userId");
        }
        const updated = await Board.findOneAndUpdate(
          { _id: req.params.boardId },
          { $pull: { collaboratorIds: userId } },
          { new: true }
        ).lean();

        res.json({
          board: {
            id: updated._id.toString(),
            collaboratorIds: (updated.collaboratorIds ?? []).map((c) => c.toString())
          }
        });

        io.to(`board:${req.params.boardId}`).emit("board:collaborators", {
          boardId: req.params.boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: { collaboratorIds: (updated.collaboratorIds ?? []).map((c) => c.toString()) }
        });
      } catch (e) {
        next(e);
      }
    }
  );

  router.put(
    "/:boardId/columns/reorder",
    boardAccessRequired,
    validate(
      z.object({
        columnIdsInOrder: z.array(z.string().min(1)).min(1)
      })
    ),
    async (req, res, next) => {
      try {
        const { columnIdsInOrder } = req.validated;
        const boardId = req.params.boardId;

        const columns = await Column.find({ boardId }).lean();
        const existing = new Set(columns.map((c) => c._id.toString()));
        for (const id of columnIdsInOrder) {
          if (!existing.has(id)) throw new HttpError(400, "BAD_REQUEST", "Unknown column id");
        }

        await Column.bulkWrite(
          columnIdsInOrder.map((id, idx) => ({
            updateOne: { filter: { _id: id, boardId }, update: { $set: { order: idx } } }
          }))
        );

        res.json({ ok: true });
        io.to(`board:${boardId}`).emit("column:reordered", {
          boardId,
          actorId: req.user.id,
          txId: req.txId,
          data: { columnIdsInOrder }
        });
      } catch (e) {
        next(e);
      }
    }
  );

  return router;
}
