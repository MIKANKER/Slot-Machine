export function txId(req, _res, next) {
  req.txId = (req.headers["x-tx-id"] ?? "").toString() || null;
  next();
}

