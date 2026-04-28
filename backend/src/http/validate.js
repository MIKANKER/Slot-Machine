import { HttpError } from "./errors.js";

export function validate(schema, pick = (req) => req.body) {
  return (req, _res, next) => {
    const result = schema.safeParse(pick(req));
    if (!result.success) {
      return next(
        new HttpError(400, "VALIDATION_ERROR", "Invalid request", result.error.flatten())
      );
    }
    req.validated = result.data;
    next();
  };
}

