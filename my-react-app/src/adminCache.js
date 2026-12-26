const CACHE_PREFIX = "nx_admin_data_v1_";
const DEFAULT_TTL_MS = 60_000;

export function readAdminCache(uid, ttlMs = DEFAULT_TTL_MS) {
  if (!uid) return null;
  try {
    const raw = sessionStorage.getItem(`${CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data) return null;
    return {
      data: parsed.data,
      isStale: Date.now() - (parsed.savedAt || 0) > ttlMs
    };
  } catch {
    return null;
  }
}

export function writeAdminCache(uid, partialData) {
  if (!uid) return;
  try {
    const prev = readAdminCache(uid, Number.POSITIVE_INFINITY)?.data || {};
    sessionStorage.setItem(
      `${CACHE_PREFIX}${uid}`,
      JSON.stringify({ savedAt: Date.now(), data: { ...prev, ...partialData } })
    );
  } catch {
    // ignore quota errors
  }
}

export function clearAdminAuthCache(uid) {
  if (!uid) return;
  try {
    sessionStorage.removeItem(`nx_admin_auth_${uid}`);
  } catch {
    // ignore
  }
}
