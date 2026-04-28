export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function errorHandler(err, _req, res, _next) {
  const status = err?.status ?? 500;
  const code = err?.code ?? "INTERNAL_ERROR";
  const message = err?.message ?? "Unexpected error";
  const details = err?.details;

  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}

