/**
 * API base URL resolution.
 *
 * The backend lives on a separate origin and is never hardcoded. The value is
 * read from the runtime config (`public/config.js`) and falls back to a meta
 * tag, then to the UI's own origin (an empty string).
 *
 * The functions take an explicit `env` so they can be unit-tested without a
 * browser; in the browser the defaults read `globalThis` and `document`.
 */

/**
 * Normalise a configured base URL: trim whitespace and drop trailing slashes.
 *
 * @param {*} value
 * @returns {string}
 */
export function normalizeBaseUrl(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().replace(/\/+$/, '');
}

/**
 * Resolve the API base URL.
 *
 * Order: `config.apiBaseUrl`, then `metaContent`, then same-origin (`''`).
 *
 * @param {{ config?: { apiBaseUrl?: string }, metaContent?: string }} [env]
 * @returns {string}
 */
export function resolveApiBaseUrl(env = {}) {
  const fromConfig = normalizeBaseUrl(env.config && env.config.apiBaseUrl);
  if (fromConfig) {
    return fromConfig;
  }
  return normalizeBaseUrl(env.metaContent);
}

/**
 * Build a full API URL from the resolved base and a path.
 *
 * @param {string} path
 * @param {Parameters<typeof resolveApiBaseUrl>[0]} [env]
 * @returns {string}
 */
export function buildApiUrl(path, env = {}) {
  const raw = String(path == null ? '' : path);
  const suffix = raw.startsWith('/') ? raw : `/${raw}`;
  return `${resolveApiBaseUrl(env)}${suffix}`;
}
