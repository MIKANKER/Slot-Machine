import test from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = process.env.MONGODB_URI ?? "mongodb://localhost:27017/trellolite_test";
process.env.JWT_SECRET = process.env.JWT_SECRET ?? "test_secret";
process.env.CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

const { connectDb } = await import("../src/db.js");
const { createApp } = await import("../src/app.js");
const { createIo } = await import("../src/socket/index.js");
const { startTestServer, resetDb, disconnectDb, apiFetch } = await import("./helpers.js");

test("permissions: non-member cannot access board", async (t) => {
  await connectDb();
  await resetDb();

  const srv = await startTestServer(createApp, createIo, { clientOrigin: process.env.CLIENT_ORIGIN });
  t.after(async () => {
    await srv.close();
    await resetDb();
    await disconnectDb();
  });

  const owner = await apiFetch(srv.baseUrl, "/api/auth/register", {
    method: "POST",
    body: { username: "Owner", email: "owner@example.com", password: "password123" }
  });
  const other = await apiFetch(srv.baseUrl, "/api/auth/register", {
    method: "POST",
    body: { username: "Other", email: "other@example.com", password: "password123" }
  });

  const createBoard = await apiFetch(srv.baseUrl, "/api/boards", {
    method: "POST",
    token: owner.data.token,
    body: { title: "My Board" }
  });
  assert.equal(createBoard.status, 201);

  const list = await apiFetch(srv.baseUrl, "/api/boards", { token: other.data.token });
  assert.equal(list.status, 200);
  assert.equal(list.data.boards.length, 0);

  const boardId = createBoard.data.board.id;
  const forbidden = await apiFetch(srv.baseUrl, `/api/boards/${boardId}`, { token: other.data.token });
  assert.equal(forbidden.status, 403);
});
