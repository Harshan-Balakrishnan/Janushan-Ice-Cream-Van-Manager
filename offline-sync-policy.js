/**
 * Offline sales sync retry classification.
 *
 * Only connectivity failures should remain in the automatic retry queue.
 * Authentication and authorization failures are business/security outcomes,
 * not network outages; they must be surfaced for re-authentication or review.
 */
export function isRetryableNetworkError(error, isOnline = true) {
  const status = Number(error?.status ?? error?.statusCode ?? 0);
  if (status === 401 || status === 403) return false;

  const message = String(error?.message ?? error ?? '').toLowerCase();
  return !isOnline ||
    status === 0 ||
    /fetch|network|timeout|connection|failed to load|load failed/.test(message);
}
