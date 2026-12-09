import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeBaseUrl, resolveApiBaseUrl, buildApiUrl } from '../public/api-url.js';

test('normalizeBaseUrl trims whitespace and trailing slashes', () => {
  assert.equal(normalizeBaseUrl('  https://api.example.com//  '), 'https://api.example.com');
  assert.equal(normalizeBaseUrl('/api/'), '/api');
});

test('normalizeBaseUrl returns an empty string for non-strings', () => {
  assert.equal(normalizeBaseUrl(undefined), '');
  assert.equal(normalizeBaseUrl(null), '');
  assert.equal(normalizeBaseUrl(42), '');
});

test('resolveApiBaseUrl prefers config over the meta tag', () => {
  const env = { config: { apiBaseUrl: 'https://a.test' }, metaContent: 'https://b.test' };
  assert.equal(resolveApiBaseUrl(env), 'https://a.test');
});

test('resolveApiBaseUrl falls back to the meta tag, then same-origin', () => {
  assert.equal(resolveApiBaseUrl({ config: {}, metaContent: 'https://b.test/' }), 'https://b.test');
  assert.equal(resolveApiBaseUrl({}), '');
  assert.equal(resolveApiBaseUrl(), '');
});

test('buildApiUrl joins base and path with exactly one slash', () => {
  const env = { config: { apiBaseUrl: 'https://api.test/' } };
  assert.equal(buildApiUrl('/scan', env), 'https://api.test/scan');
  assert.equal(buildApiUrl('scan', env), 'https://api.test/scan');
});

test('buildApiUrl is same-origin when nothing is configured', () => {
  assert.equal(buildApiUrl('/scan'), '/scan');
});
