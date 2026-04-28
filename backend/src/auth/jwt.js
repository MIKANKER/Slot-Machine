import jwt from "jsonwebtoken";
import { config } from "../config.js";

export function signJwt(payload, opts = {}) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d", ...opts });
}

export function verifyJwt(token) {
  return jwt.verify(token, config.jwtSecret);
}

