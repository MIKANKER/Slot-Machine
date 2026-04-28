import http from "http";
import { once } from "events";
import mongoose from "mongoose";

export async function startTestServer(createAppFn, createIoFn, { clientOrigin }) {
  const server = http.createServer();
  const io = createIoFn(server, { clientOrigin });
  const app = createAppFn({ io });
  server.on("request", app);

  server.listen(0);
  await once(server, "listening");
  const port = server.address().port;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: async () => {
      io.close();
      await new Promise((resolve) => server.close(resolve));
    }
  };
}

export async function resetDb() {
  const collections = Object.values(mongoose.connection.collections);
  for (const c of collections) {
    await c.deleteMany({});
  }
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function apiFetch(baseUrl, path, { token, method = "GET", body, txId } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(txId ? { "x-tx-id": txId } : {}),
      ...(body ? { "content-type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
}
