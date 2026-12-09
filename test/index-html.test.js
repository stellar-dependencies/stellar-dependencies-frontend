import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';

const publicDir = new URL('../public/', import.meta.url);
const html = await readFile(new URL('index.html', publicDir), 'utf8');
const appSource = await readFile(new URL('app.js', publicDir), 'utf8');

function attrValues(pattern) {
  return [...html.matchAll(pattern)].map((m) => m[1]);
}

test('every script and stylesheet referenced by index.html exists', async () => {
  const refs = [
    ...attrValues(/<script[^>]*\ssrc="([^"]+)"/g),
    ...attrValues(/<link[^>]*\shref="([^"]+)"/g),
  ];
  assert.ok(refs.length >= 6);
  for (const ref of refs) {
    await access(new URL(ref, publicDir));
  }
});

test('scripts load in dependency order, with app.js as a module', () => {
  const order = attrValues(/<script[^>]*\ssrc="([^"]+)"/g);
  assert.deepEqual(order, ['config.js', 'copy.js', 'results-controls.js', 'import.js', 'app.js']);
  assert.match(html, /<script type="module" src="app\.js">/);
});

test('index.html has no inline scripts (CSP script-src self)', () => {
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(inline.length, 0);
});

test('every element id that app.js looks up exists in index.html', () => {
  const ids = new Set(attrValues(/\sid="([^"]+)"/g));
  const wanted = new Set([
    ...[...appSource.matchAll(/(?:getElement|\$)\('([^']+)'\)/g)].map((m) => m[1]),
    ...[...appSource.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]),
  ]);
  // Created dynamically by the report view, not part of the static page.
  wanted.delete('show-only-failures');
  assert.ok(wanted.size > 10);
  for (const id of wanted) {
    assert.ok(ids.has(id), `missing #${id} in index.html`);
  }
});

test('index.html declares a language, viewport and unique ids', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /name="viewport"/);
  const ids = attrValues(/\sid="([^"]+)"/g);
  assert.equal(new Set(ids).size, ids.length);
});

test('page labels the offline sample data and independence from Drips', () => {
  assert.match(html, /try-sample-data/);
  assert.match(html, /Independent of Drips/);
});
