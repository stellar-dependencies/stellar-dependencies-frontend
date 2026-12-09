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

test('parseReportText returns data for valid JSON', () => {
  const result = importer.parseReportText('{"title":"R","items":[]}');
  assert.equal(result.ok, true);
  assert.equal(result.data.title, 'R');
});

test('parseReportText reports invalid JSON', () => {
  const result = importer.parseReportText('{oops');
  assert.equal(result.ok, false);
  assert.match(result.error, /not valid JSON/);
});

test('parseReportText lists validation errors', () => {
  const result = importer.parseReportText('{}');
  assert.equal(result.ok, false);
  assert.match(result.error, /not a valid report export/);
  assert.match(result.error, /title/);
});

test('parseReportText tolerates a leading UTF-8 BOM', () => {
  assert.equal(importer.parseReportText('﻿{"title":"R"}').ok, true);
});

test('parseReportText gives a clear error for empty files', () => {
  const result = importer.parseReportText('  \n ');
  assert.equal(result.ok, false);
  assert.match(result.error, /empty/);
});

test('validateReport requires every item to be an object', () => {
  const errors = importer.validateReport({ title: 'T', items: [{}, 'x', null, []] });
  assert.equal(errors.length, 3);
  assert.match(errors[0], /index 1/);
});

test('parseReportText caps the number of listed errors', () => {
  const items = new Array(20).fill('bad');
  const result = importer.parseReportText(JSON.stringify({ title: 'T', items }));
  assert.equal(result.ok, false);
  assert.match(result.error, /and 15 more problem/);
  assert.equal(result.error.split('\n').length, 1 + 5 + 1);
});

test('describeSizeError reports sizes in megabytes', () => {
  assert.equal(
    importer.describeSizeError(7.25 * 1024 * 1024),
    'File is too large (7.3 MB). Maximum allowed size is 5.0 MB.'
  );
});

test('handleFile requires an onLoad callback', () => {
  assert.throws(() => importer.handleFile(null), /onLoad/);
  assert.throws(() => importer.handleFile(null, {}), /onLoad/);
});

test('handleFile rejects oversized files without reading them', () => {
  const container = { hidden: true, textContent: '', setAttribute() {} };
  let loaded = false;
  importer.handleFile(
    { size: importer.MAX_FILE_SIZE + 1 },
    { errorContainer: container, onLoad: () => { loaded = true; } }
  );
  assert.equal(loaded, false);
  assert.equal(container.hidden, false);
  assert.match(container.textContent, /too large/);
});
