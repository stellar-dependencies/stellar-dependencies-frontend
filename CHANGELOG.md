# Changelog

## Unreleased

### Fixed

- `csv.js` no longer contains stray markdown/test code that made it a syntax error.
- `npm test` now finds the test files; the `check:errors` script that pointed at a missing file was removed.
- `server.js` runs under `"type": "module"`; path traversal (including encoded `..%2f`) returns `403`; `HEAD` requests return no body; invalid `PORT` values fall back to `3000`.
- `config.js` exposes `DEPENDENCYLENS_CONFIG` as documented, with legacy aliases kept.
- `copy.js` forbidden-term guard matches whole words, so "unverified" is no longer flagged.
- `results-controls.js` no longer throws when refreshing license options.
- `import.js` accepts BOM-prefixed JSON, validates report items and reports sizes in MB.

### Docs

- README rewritten: quick start, contents, accurate features, backend API contract, report format, testing and troubleshooting.

### Added

- `api-url.js` shared base URL resolution.
- Shortlist helpers: add/remove/toggle, CSV export, import parsing and offline sample data.
- CSV options: `lineEnding`, `bom`, column inference across all entries, JSON for nested values, tab/CR formula protection.
- Server security headers, graceful shutdown and a testable `createServer`.
- `public/index.html` and the wiring in `app.js`: scan, results controls, shortlist export, report import/export, offline sample data.
- Unit tests for CSV, shortlist, config, API URL, copy, import and server; CI now runs them.
