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

test("auth: register -> login -> me", async (t) => {
  await connectDb();
  t.after(async () => {
    await resetDb();
    await disconnectDb();
  });

  const srv = await startTestServer(createApp, createIo, { clientOrigin: process.env.CLIENT_ORIGIN });
  t.after(async () => {
    await srv.close();
  });

  const reg = await apiFetch(srv.baseUrl, "/api/auth/register", {
    method: "POST",
    body: { username: "Alice", email: "alice@example.com", password: "password123" }
  });
  assert.equal(reg.status, 200);
  assert.ok(reg.data.token);

  const login = await apiFetch(srv.baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "alice@example.com", password: "password123" }
  });
  assert.equal(login.status, 200);
  assert.ok(login.data.token);

  const me = await apiFetch(srv.baseUrl, "/api/auth/me", { token: login.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, "alice@example.com");
});
