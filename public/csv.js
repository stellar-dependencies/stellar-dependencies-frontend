/**
 * CSV export utilities for shortlists.
 *
 * Serializes shortlist entries to RFC 4180-style CSV, with protection
 * against spreadsheet formula injection.
 */

// OWASP also lists tab and carriage return as formula-trigger characters.
const FORMULA_TRIGGER_CHARS = ['=', '+', '-', '@', '\t', '\r'];

/**
 * Neutralize spreadsheet formula injection by prefixing cells whose first
 * character is one of `=`, `+`, `-`, `@`, tab or carriage return with a single quote.
 *
 * @param {string} value
 * @returns {string}
 */
function neutralizeFormula(value) {
  if (value.length > 0 && FORMULA_TRIGGER_CHARS.includes(value[0])) {
    return `'${value}`;
  }
  return value;
}

/**
 * Convert a cell value to a string. Nested objects and arrays are written as
 * JSON instead of the unhelpful `[object Object]`.
 *
 * @param {*} value
 * @returns {string}
 */
function stringifyValue(value) {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * Quote a single CSV field per RFC 4180: wrap fields containing commas,
 * double quotes, or newlines in double quotes and double any internal quotes.
 *
 * @param {*} value
 * @returns {string}
 */
function quoteField(value) {
  let str = stringifyValue(value);
  str = neutralizeFormula(str);

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serialize a row of values to a CSV line.
 *
 * @param {Array<*>} row
 * @returns {string}
 */
function serializeRow(row) {
  return row.map(quoteField).join(',');
}

/**
 * Collect column keys from every object entry, in first-seen order, so that
 * entries with differing keys do not lose data.
 *
 * @param {Array<*>} list
 * @returns {string[]}
 */
function collectColumns(list) {
  const seen = new Set();
  for (const entry of list) {
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      for (const key of Object.keys(entry)) {
        seen.add(key);
      }
    }
  }
  return [...seen];
}

/**
 * Serialize shortlist entries to CSV.
 *
 * @param {Array<Object|Array<*>>} entries - Shortlist entries. Objects are
 *   serialized using `columns` (or their own keys if `columns` is omitted).
 * @param {Object} [options]
 * @param {string[]} [options.columns] - Column keys/order for object entries.
 * @param {string[]} [options.headers] - Header row labels. Defaults to `columns`.
 * @param {boolean} [options.includeHeader=true] - Whether to emit a header row.
 * @param {string} [options.lineEnding='\r\n'] - Line separator between rows.
 * @param {boolean} [options.bom=false] - Prefix a UTF-8 byte order mark so
 *   Excel detects the encoding of non-ASCII content.
 * @returns {string} CSV content with CRLF line endings.
 */
function toCsv(entries, options = {}) {
  const list = Array.isArray(entries) ? entries : [];
  const { includeHeader = true, lineEnding = '\r\n', bom = false } = options;

  const columns = options.columns || collectColumns(list);

  const headers = options.headers || columns;
  const rows = [];

  if (includeHeader && headers.length > 0) {
    rows.push(serializeRow(headers));
  }

  for (const entry of list) {
    if (Array.isArray(entry)) {
      rows.push(serializeRow(entry));
    } else if (entry && typeof entry === 'object') {
      rows.push(serializeRow(columns.map((key) => entry[key])));
    } else {
      rows.push(serializeRow([entry]));
    }
  }

  const body = rows.join(lineEnding);
  return bom ? `\uFEFF${body}` : body;
}

export { toCsv, quoteField, serializeRow, neutralizeFormula };
