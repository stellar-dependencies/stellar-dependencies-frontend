import test from 'node:test';
import assert from 'node:assert/strict';

import {
  shortlistKey,
  deduplicateShortlist,
  exportShortlist,
  addToShortlist,
  removeFromShortlist,
  toggleShortlistItem,
  isShortlisted,
  parseShortlist,
  loadSampleData,
  DEMO_LABEL_TEXT,
  SAMPLE_PACKAGES,
} from '../public/shortlist.js';

test('shortlistKey combines name and version', () => {
  assert.equal(shortlistKey({ name: 'left-pad', version: '1.3.0' }), 'left-pad@1.3.0');
});

test('shortlistKey normalizes missing values and whitespace', () => {
  assert.equal(shortlistKey({}), '@');
  assert.equal(shortlistKey(null), '@');
  assert.equal(shortlistKey({ name: ' a ', version: ' 1 ' }), 'a@1');
});

test('deduplicateShortlist keeps the first occurrence in order', () => {
  const items = [
    { name: 'b', version: '1' },
    { name: 'a', version: '1' },
    { name: 'b', version: '1', extra: true },
  ];
  assert.deepEqual(deduplicateShortlist(items), [items[0], items[1]]);
});

test('deduplicateShortlist treats different versions as distinct', () => {
  const items = [
    { name: 'a', version: '1' },
    { name: 'a', version: '2' },
  ];
  assert.equal(deduplicateShortlist(items).length, 2);
});

test('deduplicateShortlist treats whitespace variants as duplicates', () => {
  const items = [{ name: 'a', version: '1' }, { name: ' a ', version: '1' }];
  assert.equal(deduplicateShortlist(items).length, 1);
});

test('deduplicateShortlist handles non-array input and does not mutate', () => {
  assert.deepEqual(deduplicateShortlist(null), []);
  assert.deepEqual(deduplicateShortlist(undefined), []);
  const input = [{ name: 'a', version: '1' }, { name: 'a', version: '1' }];
  const snapshot = JSON.parse(JSON.stringify(input));
  deduplicateShortlist(input);
  assert.deepEqual(input, snapshot);
});

test('exportShortlist outputs sorted, deduplicated name/version JSON', () => {
  const out = JSON.parse(
    exportShortlist([
      { name: 'b', version: '2', note: 'dropped' },
      { name: 'a', version: '2' },
      { name: 'a', version: '1' },
      { name: 'b', version: '2' },
    ])
  );
  assert.deepEqual(out, [
    { name: 'a', version: '1' },
    { name: 'a', version: '2' },
    { name: 'b', version: '2' },
  ]);
});

test('exportShortlist of empty input is an empty JSON array', () => {
  assert.equal(JSON.parse(exportShortlist([])).length, 0);
  assert.equal(JSON.parse(exportShortlist(undefined)).length, 0);
});

test('addToShortlist appends new items and ignores duplicates', () => {
  const base = [{ name: 'a', version: '1' }];
  assert.equal(addToShortlist(base, { name: 'b', version: '1' }).length, 2);
  assert.equal(addToShortlist(base, { name: 'a', version: '1' }).length, 1);
  assert.equal(base.length, 1, 'input must not be mutated');
});

test('removeFromShortlist removes by key and keeps the rest', () => {
  const base = [{ name: 'a', version: '1' }, { name: 'b', version: '1' }];
  assert.deepEqual(removeFromShortlist(base, { name: 'a', version: '1' }), [base[1]]);
  assert.deepEqual(removeFromShortlist(null, { name: 'a' }), []);
});

test('toggleShortlistItem flips membership', () => {
  const item = { name: 'a', version: '1' };
  const added = toggleShortlistItem([], item);
  assert.equal(isShortlisted(added, item), true);
  assert.equal(isShortlisted(toggleShortlistItem(added, item), item), false);
});

test('exportShortlist can emit CSV with a header', () => {
  const csv = exportShortlist(
    [{ name: 'b', version: '1' }, { name: 'a', version: '2' }],
    { format: 'csv' }
  );
  assert.equal(csv, 'name,version\r\na,2\r\nb,1');
});

test('CSV export neutralizes formula-like package names', () => {
  const csv = exportShortlist([{ name: '=cmd', version: '1' }], { format: 'csv' });
  assert.equal(csv, "name,version\r\n'=cmd,1");
});

test('CSV export of an empty shortlist keeps the header only', () => {
  assert.equal(exportShortlist([], { format: 'csv' }), 'name,version');
});

test('parseShortlist round-trips an export', () => {
  const exported = exportShortlist([{ name: 'a', version: '1' }, { name: 'b', version: '2' }]);
  const parsed = parseShortlist(exported);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.items, [
    { name: 'a', version: '1' },
    { name: 'b', version: '2' },
  ]);
  assert.equal(parsed.skipped, 0);
});

test('parseShortlist reports invalid JSON and non-arrays', () => {
  assert.equal(parseShortlist('{nope').ok, false);
  assert.equal(parseShortlist('{"a":1}').ok, false);
});

test('parseShortlist skips entries without a name and dedupes', () => {
  const parsed = parseShortlist(
    JSON.stringify([{ name: 'a', version: '1' }, { name: 'a', version: '1' }, { version: '3' }, 7, null])
  );
  assert.equal(parsed.ok, true);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.skipped, 3);
});

test('sample-data flow makes zero fetch calls and shows the demo label', () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = () => {
    calls += 1;
    throw new Error('fetch must not be called during the offline demo');
  };
  try {
    const result = loadSampleData();
    assert.equal(calls, 0);
    assert.ok(result.entries.length > 0);
    assert.equal(result.demoLabel.visible, true);
    assert.equal(result.demoLabel.text, DEMO_LABEL_TEXT);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('sample packages are clearly fictional and use non-resolvable URLs', () => {
  assert.match(DEMO_LABEL_TEXT, /demo|fictional|sample/i);
  for (const pkg of SAMPLE_PACKAGES) {
    assert.match(pkg.name, /^sample-/);
    if (pkg.repository) {
      assert.match(pkg.repository, /^https:\/\/example\.invalid\//);
    }
  }
});

test('loadSampleData returns copies so callers cannot mutate the fixtures', () => {
  const first = loadSampleData();
  first.entries[0].name = 'changed';
  assert.notEqual(loadSampleData().entries[0].name, 'changed');
});

test('sample entries deduplicate cleanly', () => {
  const { entries } = loadSampleData();
  assert.equal(deduplicateShortlist(entries).length, entries.length);
});

test('sample data can be exported without a network', () => {
  const rows = JSON.parse(exportShortlist(loadSampleData().entries));
  assert.deepEqual(
    rows.map((r) => r.name),
    ['sample-date-utils', 'sample-http-client', 'sample-logger']
  );
});
