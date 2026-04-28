import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { errorHandler, HttpError } from "./http/errors.js";
import { authRouter } from "./routes/auth.js";
import { createBoardsRouter } from "./routes/boards.js";
import { createColumnsRouter } from "./routes/columns.js";
import { createCardsRouter } from "./routes/cards.js";
import { notificationsRouter } from "./routes/notifications.js";
import { authRequired } from "./middleware/authRequired.js";
import { txId } from "./middleware/txId.js";

export function createApp({ io }) {
  const app = express();

  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: false
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(txId);

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.use("/api/auth", authRouter);

  // Protected
  app.use("/api", authRequired);
  app.use("/api/boards", createBoardsRouter({ io }));
  app.use("/api", createColumnsRouter({ io }));
  app.use("/api", createCardsRouter({ io }));
  app.use("/api/notifications", notificationsRouter);

  app.use((_req, _res, next) => next(new HttpError(404, "NOT_FOUND", "Route not found")));
  app.use(errorHandler);

  return app;
}

