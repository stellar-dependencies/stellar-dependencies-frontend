import test from 'node:test';
import assert from 'node:assert/strict';

import { shortlistKey, deduplicateShortlist, exportShortlist } from '../public/shortlist.js';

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
