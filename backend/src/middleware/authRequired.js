import { HttpError } from "../http/errors.js";
import { verifyJwt } from "../auth/jwt.js";

export function authRequired(req, _res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new HttpError(401, "UNAUTHENTICATED", "Missing bearer token"));
  }
  const token = header.slice("Bearer ".length);
  try {
    const decoded = verifyJwt(token);
    req.user = { id: decoded.sub, email: decoded.email, username: decoded.username };
    next();
  } catch {
    next(new HttpError(401, "UNAUTHENTICATED", "Invalid token"));
  }
}

