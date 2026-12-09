import test from 'node:test';
import assert from 'node:assert/strict';

await import('../public/import.js');
const importer = globalThis.ReportImport;

test('import module registers ReportImport', () => {
  assert.equal(typeof importer.validateReport, 'function');
  assert.equal(importer.MAX_FILE_SIZE, 5 * 1024 * 1024);
});

test('validateReport accepts a minimal valid report', () => {
  assert.deepEqual(importer.validateReport({ title: 'Report' }), []);
});

test('validateReport rejects non-objects', () => {
  for (const bad of [null, [], 'x', 3]) {
    assert.equal(importer.validateReport(bad).length, 1);
  }
});

test('validateReport requires a title', () => {
  assert.match(importer.validateReport({})[0], /title/);
  assert.match(importer.validateReport({ title: '' })[0], /title/);
});

test('validateReport checks optional field types', () => {
  const errors = importer.validateReport({
    title: 'T',
    generatedAt: 5,
    summary: [],
    items: {},
    sections: 'nope',
  });
  assert.equal(errors.length, 4);
});

test('validateReport checks each section', () => {
  const errors = importer.validateReport({
    title: 'T',
    sections: [{ title: 'ok' }, null, { content: 'x' }, { title: 't', content: 4 }],
  });
  assert.equal(errors.length, 3);
});

test('import module exposes no network helpers (import is offline)', () => {
  assert.equal(importer.getApiBaseUrl, undefined);
  assert.equal(importer.buildApiUrl, undefined);
});
