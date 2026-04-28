import mongoose from "mongoose";
import { HttpError } from "../http/errors.js";
import { Board } from "../models/Board.js";
import { Column } from "../models/Column.js";
import { Card } from "../models/Card.js";

function isObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export async function boardAccessRequired(req, _res, next) {
  const { boardId } = req.params;
  if (!isObjectId(boardId)) return next(new HttpError(400, "BAD_ID", "Invalid boardId"));

  const board = await Board.findById(boardId).lean();
  if (!board) return next(new HttpError(404, "NOT_FOUND", "Board not found"));

  const uid = req.user.id;
  const isOwner = board.ownerId.toString() === uid;
  const isCollaborator = (board.collaboratorIds ?? []).some((c) => c.toString() === uid);

  if (!isOwner && !isCollaborator) {
    return next(new HttpError(403, "FORBIDDEN", "No access to this board"));
  }

  req.board = board;
  req.boardRole = isOwner ? "OWNER" : "COLLABORATOR";
  next();
}

export async function ownerOnly(req, _res, next) {
  if (req.boardRole !== "OWNER") {
    return next(new HttpError(403, "FORBIDDEN", "Owner permission required"));
  }
  next();
}

export async function columnAccessRequired(req, _res, next) {
  const { columnId } = req.params;
  if (!isObjectId(columnId)) return next(new HttpError(400, "BAD_ID", "Invalid columnId"));

  const column = await Column.findById(columnId).lean();
  if (!column) return next(new HttpError(404, "NOT_FOUND", "Column not found"));

  req.params.boardId = column.boardId.toString();
  req.column = column;
  return boardAccessRequired(req, _res, next);
}

export async function cardAccessRequired(req, _res, next) {
  const { cardId } = req.params;
  if (!isObjectId(cardId)) return next(new HttpError(400, "BAD_ID", "Invalid cardId"));

  const card = await Card.findById(cardId).lean();
  if (!card) return next(new HttpError(404, "NOT_FOUND", "Card not found"));

  req.params.boardId = card.boardId.toString();
  req.card = card;
  return boardAccessRequired(req, _res, next);
}

