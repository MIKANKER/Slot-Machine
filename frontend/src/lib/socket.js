import { io } from "socket.io-client";
import { loadAuth } from "./storage.js";

const socketUrl = import.meta.env.VITE_SOCKET_URL || "http://localhost:4000";

export function createSocket() {
  const auth = loadAuth();
  return io(socketUrl, {
    autoConnect: true,
    auth: { token: auth?.token }
  });
}
