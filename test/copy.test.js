import test from 'node:test';
import assert from 'node:assert/strict';

await import('../public/copy.js');
const copy = globalThis.AppCopy;

test('copy module registers itself and passes its load-time guard', () => {
  assert.ok(copy, 'AppCopy should be defined');
  assert.equal(copy.assertRepositoryMappingCopySafe(), true);
});

test('repository mapping copy describes data as publisher-reported', () => {
  const m = copy.repositoryMapping;
  for (const key of ['label', 'heading', 'columnHeader', 'badge']) {
    assert.match(m[key], /publisher-reported/i, key);
  }
});

test('copy never claims verified ownership', () => {
  for (const value of Object.values(copy.repositoryMapping)) {
    assert.equal(copy.findForbiddenTerm(value), null, value);
  }
});

test('findForbiddenTerm flags claims of verification or ownership', () => {
  assert.equal(copy.findForbiddenTerm('Verified owner'), 'verified');
  assert.equal(copy.findForbiddenTerm('This repo is owned by them'), 'owned');
});

test('findForbiddenTerm allows correct disclaimers', () => {
  assert.equal(copy.findForbiddenTerm('This is not proof of ownership.'), null);
  assert.equal(copy.findForbiddenTerm('It has not been verified.'), null);
});

test('findForbiddenTerm matches whole words only', () => {
  assert.equal(copy.findForbiddenTerm('Unverified lead to review'), null);
  assert.equal(copy.findForbiddenTerm('Ownership is unknown'), null);
  assert.equal(copy.findForbiddenTerm('A verified repo.'), 'verified');
});

test('getApiBaseUrl reads DEPENDENCYLENS_CONFIG and strips trailing slashes', () => {
  globalThis.DEPENDENCYLENS_CONFIG = { apiBaseUrl: ' https://api.test// ' };
  try {
    assert.equal(copy.getApiBaseUrl(), 'https://api.test');
    assert.equal(copy.apiUrl('scan'), 'https://api.test/scan');
    assert.equal(copy.apiUrl('/scan'), 'https://api.test/scan');
  } finally {
    delete globalThis.DEPENDENCYLENS_CONFIG;
  }
});

test('getApiBaseUrl is same-origin when unconfigured and does not warn', () => {
  const original = console.warn;
  let warned = false;
  console.warn = () => { warned = true; };
  try {
    assert.equal(copy.getApiBaseUrl(), '');
    assert.equal(warned, false);
  } finally {
    console.warn = original;
  }
});

test('apiUrl tolerates an empty path', () => {
  assert.equal(copy.apiUrl(''), '');
  assert.equal(copy.apiUrl(), '');
});
