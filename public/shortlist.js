import { toCsv } from './csv.js';

/**
 * Pure shortlist helpers.
 *
 * These functions intentionally contain no DOM or network access so they can
 * be imported directly by Node's test runner as well as used in the browser.
 *
 * This module never touches the network. API access lives in `api-url.js`,
 * which reads the configurable base URL from `config.js`.
 */

/**
 * Read a property as a trimmed string; missing values become ''.
 *
 * @param {*} item
 * @param {string} field
 * @returns {string}
 */
function text(item, field) {
  return item && item[field] != null ? String(item[field]).trim() : '';
}

/**
 * Build a stable deduplication key for a shortlist item.
 *
 * Items are expected to have `name` and `version` properties. Missing values
 * are normalised to empty strings so the key is always a string.
 *
 * @param {{ name?: string, version?: string }} item
 * @returns {string}
 */
function shortlistKey(item) {
  return `${text(item, 'name')}@${text(item, 'version')}`;
}

/**
 * Remove duplicate packages from a shortlist while preserving order.
 *
 * The first occurrence of each (name, version) pair is kept; later duplicates
 * are dropped. The input array is not mutated.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @returns {Array<{ name?: string, version?: string }>}
 */
function deduplicateShortlist(items) {
  if (!Array.isArray(items)) {
    return [];
  }

  const seen = new Set();
  const result = [];

  for (const item of items) {
    const key = shortlistKey(item);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
  }

  return result;
}

/**
 * Normalise, deduplicate and sort a shortlist for export.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @returns {Array<{ name: string, version: string }>}
 */
function normalizedRows(items) {
  return deduplicateShortlist(items)
    .map((item) => ({ name: text(item, 'name'), version: text(item, 'version') }))
    .sort((a, b) => {
      if (a.name < b.name) return -1;
      if (a.name > b.name) return 1;
      if (a.version < b.version) return -1;
      if (a.version > b.version) return 1;
      return 0;
    });
}

/**
 * Produce the export output for a shortlist.
 *
 * The items are deduplicated, then sorted by name and version (ascending) so
 * the output is deterministic. `json` (default) yields an array of
 * `{ name, version }` objects; `csv` yields a `name,version` table with
 * spreadsheet formula injection neutralised.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @param {{ format?: 'json' | 'csv' }} [options]
 * @returns {string}
 */
function exportShortlist(items, options = {}) {
  const rows = normalizedRows(items);

  if (options.format === 'csv') {
    return toCsv(rows, { columns: ['name', 'version'] });
  }
  return JSON.stringify(rows, null, 2);
}

/**
 * Add an item to a shortlist unless an item with the same key exists.
 * Returns a new array; the input is not mutated.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @param {{ name?: string, version?: string }} item
 * @returns {Array<{ name?: string, version?: string }>}
 */
function addToShortlist(items, item) {
  return deduplicateShortlist([...(Array.isArray(items) ? items : []), item]);
}

/**
 * Remove every item matching the given item's key. Returns a new array.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @param {{ name?: string, version?: string }} item
 * @returns {Array<{ name?: string, version?: string }>}
 */
function removeFromShortlist(items, item) {
  const key = shortlistKey(item);
  return (Array.isArray(items) ? items : []).filter((entry) => shortlistKey(entry) !== key);
}

/**
 * Add the item if absent, remove it if present.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @param {{ name?: string, version?: string }} item
 * @returns {Array<{ name?: string, version?: string }>}
 */
function toggleShortlistItem(items, item) {
  return isShortlisted(items, item)
    ? removeFromShortlist(items, item)
    : addToShortlist(items, item);
}

/**
 * Whether an item with the same key is already in the shortlist.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @param {{ name?: string, version?: string }} item
 * @returns {boolean}
 */
function isShortlisted(items, item) {
  const key = shortlistKey(item);
  return (Array.isArray(items) ? items : []).some((entry) => shortlistKey(entry) === key);
}

/**
 * Parse a shortlist JSON export (as produced by `exportShortlist`).
 *
 * Never throws: invalid input yields `{ ok: false, error }`. Entries without a
 * non-empty name are skipped and counted in `skipped`.
 *
 * @param {string} jsonText
 * @returns {{ ok: true, items: Array<{ name: string, version: string }>, skipped: number }
 *   | { ok: false, error: string }}
 */
function parseShortlist(jsonText) {
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch (err) {
    return { ok: false, error: 'The shortlist is not valid JSON.' };
  }

  if (!Array.isArray(data)) {
    return { ok: false, error: 'The shortlist must be a JSON array.' };
  }

  const items = [];
  let skipped = 0;
  for (const entry of data) {
    const name = text(entry, 'name');
    if (!entry || typeof entry !== 'object' || !name) {
      skipped += 1;
      continue;
    }
    items.push({ name, version: text(entry, 'version') });
  }

  return { ok: true, items: deduplicateShortlist(items), skipped };
}

/** Canonical label shown whenever the offline demo data is displayed. */
const DEMO_LABEL_TEXT = 'Demo: fictional sample data, not a real scan';

/**
 * Fictional demonstration packages. Names and repository URLs are invented
 * and use the reserved `.invalid` TLD so they can never resolve.
 */
const SAMPLE_PACKAGES = Object.freeze([
  { name: 'sample-http-client', version: '2.4.1', license: 'MIT', repository: 'https://example.invalid/sample-http-client' },
  { name: 'sample-date-utils', version: '1.9.0', license: 'Apache-2.0', repository: 'https://example.invalid/sample-date-utils' },
  { name: 'sample-logger', version: '0.8.3', license: 'ISC', repository: '' },
]);

/**
 * Load the offline demonstration data. Purely local: it performs no network
 * access and always reports a visible demo label.
 *
 * @returns {{ entries: Array<object>, demoLabel: { text: string, visible: boolean } }}
 */
function loadSampleData() {
  return {
    entries: SAMPLE_PACKAGES.map((pkg) => ({ ...pkg })),
    demoLabel: { text: DEMO_LABEL_TEXT, visible: true },
  };
}

export {
  DEMO_LABEL_TEXT,
  SAMPLE_PACKAGES,
  loadSampleData,
  parseShortlist,
  shortlistKey,
  deduplicateShortlist,
  exportShortlist,
  addToShortlist,
  removeFromShortlist,
  toggleShortlistItem,
  isShortlisted,
};