import { Server } from "socket.io";
import { verifyJwt } from "../auth/jwt.js";
import { Board } from "../models/Board.js";

export function createIo(httpServer, { clientOrigin }) {
  const io = new Server(httpServer, {
    cors: {
      origin: clientOrigin,
      credentials: false
    }
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Missing token"));
      const decoded = verifyJwt(token);
      socket.data.userId = decoded.sub;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("board:join", async ({ boardId }) => {
      const board = await Board.findById(boardId).lean();
      if (!board) return;
      const uid = socket.data.userId;
      const isOwner = board.ownerId.toString() === uid;
      const isCollaborator = (board.collaboratorIds ?? []).some((c) => c.toString() === uid);
      if (!isOwner && !isCollaborator) return;
      socket.join(boardRoom(boardId));
    });

    socket.on("board:leave", async ({ boardId }) => {
      socket.leave(boardRoom(boardId));
    });
  });

  return io;
}

export function boardRoom(boardId) {
  return `board:${boardId}`;
}

export function emitToBoard(io, boardId, event, payload) {
  io.to(boardRoom(boardId)).emit(event, payload);
}

