// Client-side transaction IDs de-dupe socket echoes of our own REST writes.
const seen = new Map(); // txId -> expiresAt

export function newTxId() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function rememberTx(txId, ttlMs = 60_000) {
  if (!txId) return;
  const expiresAt = Date.now() + ttlMs;
  seen.set(txId, expiresAt);
}

export function isKnownTx(txId) {
  if (!txId) return false;
  const expiresAt = seen.get(txId);
  if (!expiresAt) return false;
  if (expiresAt < Date.now()) {
    seen.delete(txId);
    return false;
  }
  return true;
}

