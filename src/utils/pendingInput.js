// Lightweight per-user "what am I waiting for" state, used for the custom top-up
// amount flow. Ephemeral on purpose: if the process restarts the user simply
// re-taps the button. Suitable for a single-instance deployment.

const TTL_MS = 5 * 60 * 1000;
const store = new Map();

export const pendingInput = {
  set(userId, kind) {
    store.set(userId, { kind, expiresAt: Date.now() + TTL_MS });
  },
  get(userId) {
    const entry = store.get(userId);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      store.delete(userId);
      return null;
    }
    return entry.kind;
  },
  clear(userId) {
    store.delete(userId);
  },
};
