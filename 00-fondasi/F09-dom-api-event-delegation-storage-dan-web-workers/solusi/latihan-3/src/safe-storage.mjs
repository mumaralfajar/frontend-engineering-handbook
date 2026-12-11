// File: src/safe-storage.mjs
const BLOCKED_KEY_RE = /(token|jwt|password|secret|pin)/i;

export function createVersionedStorage(backend, { prefix = 'v1', version = 1, nowFn = Date.now } = {}) {
  function keyFor(key) {
    if (BLOCKED_KEY_RE.test(key)) {
      throw new Error(`Dilarang menyimpan kunci sensitif "${key}" di Web Storage.`);
    }
    return `${prefix}:${key}`;
  }

  return {
    save(key, value, { ttlMs = null } = {}) {
      const k = keyFor(key);
      const expiresAt = ttlMs === null ? null : nowFn() + ttlMs;
      try {
        backend.setItem(k, JSON.stringify({ version, value, expiresAt }));
        return { saved: true, error: null };
      } catch (err) {
        return { saved: false, error: err?.name ?? 'Error' };
      }
    },
    load(key, fallback = null) {
      const k = keyFor(key);
      try {
        const raw = backend.getItem(k);
        if (raw === null) return fallback;
        const envelope = JSON.parse(raw);
        if (!envelope || envelope.version !== version) {
          try {
            backend.removeItem(k);
          } catch {
            // Abaikan bila removeItem diblokir.
          }
          return fallback;
        }
        if (typeof envelope.expiresAt === 'number' && nowFn() >= envelope.expiresAt) {
          try {
            backend.removeItem(k);
          } catch {
            // Abaikan bila removeItem diblokir.
          }
          return fallback;
        }
        return envelope.value;
      } catch {
        try {
          backend.removeItem(k);
        } catch {
          // Abaikan bila removeItem diblokir.
        }
        return fallback;
      }
    },
  };
}
