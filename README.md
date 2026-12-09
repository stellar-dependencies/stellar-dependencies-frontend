# DependencyLens Frontend

Web UI for DependencyLens: see the open-source projects behind your JavaScript application and prepare a funding shortlist.

Version 0.2.0. Independent of Drips; no affiliation or funding guarantee.

This repository is one of three:

- **stellar-dependencies-frontend** (this repo): web UI
- **stellar-dependencies-backend**: API and GitHub/npm scanner
- **stellar-dependencies-contract**: optional Solidity `ShortlistRegistry`

## Quick start

Requires Node 22 or newer. There are no dependencies to install.

```sh
git clone https://github.com/stellar-dependencies/stellar-dependencies-frontend.git
cd stellar-dependencies-frontend
npm start        # http://localhost:3000
```

Click **Try sample data** to explore the UI offline. To scan real packages, run the backend and set `apiBaseUrl` as described in [API base URL configuration](#api-base-url-configuration).

## Contents

- [Included features](#included-features)
- [Project structure](#project-structure)
- [Using the UI](#using-the-ui)
- [Backend API contract](#backend-api-contract)
- [Local development](#local-development)
- [Testing](#testing)
- [Security: untrusted package metadata](#security-untrusted-package-metadata)
- [Hosting](#hosting)
- [API base URL configuration](#api-base-url-configuration)
- [Content-Security-Policy](#content-security-policy)
- [Accessibility](#accessibility)
- [Troubleshooting](#troubleshooting)
- [Contributing and license](#contributing-and-license)

## Included features

- **Scan** npm package names through the backend, one lookup per package, with a progress bar and a cancel button.
- **Sort and filter** results by name, license or version, and filter by license, whether a repository mapping is present, and whether the package is on the shortlist.
- **Lookup failures** are listed with their reasons under *Lookup Failures*, with a failures-only toggle, so no failed lookup is silently dropped.
- **Publisher-reported repositories.** Repository mappings are labeled as **publisher-reported** leads to review, not proof of verified ownership.
- **Shortlist** with add/remove per package. Export it as deduplicated JSON or CSV (name and version). CSV cells that start with `=`, `+`, `-`, `@`, tab or carriage return are prefixed with a single quote so spreadsheets do not run them as formulas.
- **Report JSON export and local import.** Import loads a previously exported report through a file picker. It makes no network calls, validates the file structure, enforces a 5 MB size cap, and shows clear errors for invalid files.
- **Offline demonstration** (**Try sample data**), clearly labeled. Demo packages and repository URLs are fictional.
- **Metadata caveat.** The page notes that package metadata comes from each package's latest npm release and may differ from the installed version; the installed version is shown when the backend provides it.

## Project structure

- `public/`: the deployable site.
  - `index.html`: the single page; loads the scripts below with no inline code.
  - `config.js`: runtime configuration (`DEPENDENCYLENS_CONFIG.apiBaseUrl`).
  - `api-url.js`: API base URL resolution and URL building.
  - `app.js`: the browser app (ES module): scan, results, shortlist, report import/export.
  - `shortlist.js`: pure shortlist helpers (dedupe, add/remove, JSON/CSV export, import parsing, offline sample data).
  - `csv.js`: RFC 4180 CSV serialization with spreadsheet formula-injection protection.
  - `copy.js`: shared UI wording, including a guard against implying verified ownership.
  - `import.js`: local report JSON import and validation.
  - `results-controls.js`: sort and filter controls.
  - `styles.css`: styles with light and dark themes.
- `server.js`: zero-dependency local static server for `public/`.
- `test/`: unit tests, run with Node's built-in test runner.

| Command | What it does |
| --- | --- |
| `npm start` | Serve `public/` at http://localhost:3000 |
| `npm run check` | Syntax-check every JavaScript file |
| `npm test` | Run the unit tests |

## Using the UI

1. `npm start`, then open http://localhost:3000.
2. **Try sample data** loads fictional packages with no network access, under a visible demo label.
3. **Scan** looks up the npm package names you enter through the backend (`GET /api/packages/:name`, resolved against `apiBaseUrl`). Failed lookups are listed under *Lookup Failures*.
4. Sort and filter results, then **Add to shortlist** on any package.
5. **Export JSON / CSV** downloads the deduplicated shortlist; **Export report JSON** saves the current results, and **Import** reloads such a file locally.

Real scans need the backend running and reachable at `apiBaseUrl` (see below).

## Backend API contract

For each package name you scan, the UI sends `GET {apiBaseUrl}/api/packages/{encoded name}` with `Accept: application/json` and expects a JSON object. Fields the UI reads (all optional except `name`):

| Field | Used for |
| --- | --- |
| `name` | Package name (required to add it to the shortlist) |
| `version` | Shown next to the name; part of the shortlist key |
| `license` | Shown, sortable and filterable |
| `description`, `maintainer` | Shown as plain text |
| `repository` | Shown as a publisher-reported lead; linked only if it is an `https:` URL |
| `homepage` | Linked only if it is an `https:` URL |

Any non-2xx response, or a network error, is recorded as a failed lookup for that package; the others still complete. If the API is on a different origin, the backend must allow the UI's origin via CORS.

### Report file format

**Export report JSON** writes, and **Import** reads, this shape (`title` is required; everything else is optional):

```json
{
  "title": "DependencyLens report",
  "generatedAt": "2026-01-01T00:00:00.000Z",
  "items": [{ "name": "sample-logger", "version": "0.8.3", "license": "ISC" }],
  "failures": [{ "name": "broken", "reason": "Lookup failed for broken (404)" }]
}
```

Files over 5 MB, invalid JSON and malformed structures are rejected with an error message; nothing is sent over the network.

## Local development

`npm start` runs a small static server written for Node 22 using only the standard library, so **no `npm install` is required**. It serves the contents of `public/` as the site root.

- **Listening.** Listens on port `3000` by default; set `PORT` to override, e.g. `PORT=8080 npm start`. `PORT` must be an integer from 0 to 65535; invalid values fall back to `3000`.
- **Path traversal.** Request paths are resolved inside `public/`; any attempt to escape that directory (for example `../` sequences or encoded variants such as `..%2f`) is rejected with `403 Forbidden`.
- **Headers.** Responses carry `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and `X-Frame-Options: DENY`. `HEAD` requests return headers only.
- **Shutdown.** The server shuts down cleanly on `SIGINT`/`SIGTERM`.
- **SPA fallback.** Unknown paths that do not map to a file are served `index.html` with `200 OK`, matching the production SPA fallback described under [Hosting](#hosting).

Reports are returned by the backend to the requesting browser and are not persisted; export them to retain them, and use the local import to reload an export later.

This server is for local development. For production, publish `public/` to a static host (see [Hosting](#hosting)).

## Testing

```sh
npm test         # unit tests in test/, using node:test (no install needed)
npm run check    # syntax check
```

The tests cover CSV serialization and formula-injection protection, shortlist helpers and exports, API URL resolution, runtime config, the wording guard in `copy.js`, report import validation, the static server (traversal, headers, HEAD, SPA fallback) and that `index.html` references only files and element ids that exist. CI runs both commands on every push and pull request.

## Security: untrusted package metadata

Package names, descriptions, maintainer usernames and repository URLs come from third parties and are never trusted:

- All rendered metadata is inserted with `textContent` (or equivalent escaping); no third-party value is written through `innerHTML` or other markup sinks.
- Only `https:` URLs are turned into links. Any other scheme (for example `javascript:`, `data:` or `http:`) is rendered as inert text.
- Crafted metadata therefore cannot inject markup or `javascript:` links into the UI.
- Shortlist CSV exports neutralize spreadsheet formulas (see [Included features](#included-features)).
- The page uses no inline scripts, so the strict CSP below works unchanged.

## Hosting

The UI is a static site that talks to a separate API origin. It can be served from any generic static host (S3 + CloudFront, Netlify, Vercel, GitHub Pages, nginx, etc.).

1. **Build output.** The deployable artifact is the contents of `public/` (`index.html`, styles, browser logic and exports). There is no server-side build step; publish `public/` as the site root.
2. **SPA fallback.** Configure the host to serve `index.html` for unknown paths so client-side routes resolve on refresh and deep links:
   - nginx: `try_files $uri $uri/ /index.html;`
   - Netlify: `/* /index.html 200` in `_redirects`
   - Vercel: a rewrite of `/(.*)` to `/index.html`
   - GitHub Pages: copy `index.html` to `404.html`
3. **API origin.** The UI calls the backend at a separate origin. Configure the API base URL as described under [API base URL configuration](#api-base-url-configuration) and allow that origin in the CSP `connect-src` below.
4. **HTTPS only.** Serve the site over HTTPS so the API origin and all rendered `https:` links work without mixed-content warnings.

## API base URL configuration

The UI does not hardcode a backend host. The API base URL is read from a small runtime config, so pointing the UI at a different backend needs **no code change** — only a config edit.

The config lives in `public/config.js`, which is loaded before the browser logic:

```js
// public/config.js
window.DEPENDENCYLENS_CONFIG = {
  // Base URL of the backend API, without a trailing slash.
  // Leave empty to call the API on the same origin as the UI.
  apiBaseUrl: 'https://api.example.com',
};
```

- **Same origin.** Set `apiBaseUrl` to `''` (or omit it) to call the API on the UI's own origin.
- **Separate backend.** Set `apiBaseUrl` to the backend origin, e.g. `https://api.example.com`. Do not add a trailing slash.
- **Per environment.** Keep one `config.js` per environment (local, staging, production) and publish the matching file with the rest of `public/` at deploy time. Because it is a plain static file, it can also be swapped on the host without rebuilding.
- **Meta tag alternative.** If you prefer not to ship a config file, provide the value through a meta tag in `index.html` instead:

  ```html
  <meta name="dependencies-api-base-url" content="https://api.example.com" />
  ```

  The UI uses the meta tag when `window.DEPENDENCYLENS_CONFIG.apiBaseUrl` is not set.

When you change the API origin, also update the CSP `connect-src` entry below to match.

## Content-Security-Policy

Serve the following response header (or equivalent `<meta http-equiv="Content-Security-Policy">`) and replace `https://api.example.com` with your API origin:

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self' data:;
  font-src 'self';
  connect-src 'self' https://api.example.com;
  object-src 'none';
  base-uri 'none';
  form-action 'none';
  frame-ancestors 'none';
  upgrade-insecure-requests
```

Notes:

- `connect-src` must list the API origin configured in `public/config.js` (or the meta tag); add any additional API origins you use.
- `script-src 'self'` assumes no inline scripts; keep browser logic in external files.
- `object-src 'none'`, `base-uri 'none'` and `frame-ancestors 'none'` block plugin, base-tag and framing attacks.
- Tighten `img-src`/`font-src` if you do not use data URIs or self-hosted fonts.

## Accessibility

The UI targets WCAG 2.1 AA. It has **not** been through a formal accessibility audit, so treat the following as what is implemented, not a certification:

- **Keyboard.** Scan, cancel, sample data, add/remove, export and import are native buttons, inputs and links, reachable and operable by keyboard.
- **Focus.** Interactive elements show a visible focus ring; `outline` is never removed without a replacement.
- **Labels.** Inputs have `<label>`s; per-package buttons carry an `aria-label` that names the package.
- **Announcements.** Scan progress, completion, import, export and errors are written to an `aria-live` status region, and the results list is a live region.
- **Color scheme.** Light and dark themes follow `prefers-color-scheme`.

Please report any barrier you find as an issue.

## Troubleshooting

- **Blank results or "Lookup failed … (404)".** The backend is not running, `apiBaseUrl` points at the wrong place, or the route differs from the [API contract](#backend-api-contract). Check the browser's network tab.
- **Requests blocked by the browser.** The backend must allow the UI's origin via CORS, and the CSP `connect-src` must list the API origin.
- **`npm start` says the port is in use.** Choose another port: `PORT=8080 npm start`.
- **Import says the file is not a valid report.** It must be JSON with a non-empty `title`; see [Report file format](#report-file-format).
- **Scripts fail with `Cannot use import statement`.** Use Node 22 or newer; `package.json` sets `"type": "module"`.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Released under the [MIT License](LICENSE).
