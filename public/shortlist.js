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
 * Produce the export output for a shortlist.
 *
 * The items are deduplicated, then sorted by name and version (ascending) so
 * the output is deterministic. The result is a JSON string containing an
 * array of `{ name, version }` objects.
 *
 * @param {Array<{ name?: string, version?: string }>} items
 * @returns {string}
 */
function exportShortlist(items) {
  const deduped = deduplicateShortlist(items);

  const sorted = deduped
    .map((item) => ({ name: text(item, 'name'), version: text(item, 'version') }))
    .sort((a, b) => {
      if (a.name < b.name) return -1;
      if (a.name > b.name) return 1;
      if (a.version < b.version) return -1;
      if (a.version > b.version) return 1;
      return 0;
    });

  return JSON.stringify(sorted, null, 2);
}

export { shortlistKey, deduplicateShortlist, exportShortlist };