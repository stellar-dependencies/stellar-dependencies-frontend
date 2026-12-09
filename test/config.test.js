import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/config.js', import.meta.url), 'utf8');

function runConfig(globals = {}) {
  const sandbox = { ...globals };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox);
  return sandbox;
}

test('config defaults to same-origin (empty apiBaseUrl)', () => {
  const env = runConfig();
  assert.equal(env.DEPENDENCYLENS_CONFIG.apiBaseUrl, '');
});

test('config preserves a pre-set apiBaseUrl', () => {
  const env = runConfig({ DEPENDENCYLENS_CONFIG: { apiBaseUrl: 'https://api.test' } });
  assert.equal(env.DEPENDENCYLENS_CONFIG.apiBaseUrl, 'https://api.test');
});

test('config exposes legacy aliases', () => {
  const env = runConfig({ DEPENDENCYLENS_CONFIG: { apiBaseUrl: 'https://api.test' } });
  assert.equal(env.API_BASE_URL, 'https://api.test');
  assert.equal(env.AppConfig.apiBaseUrl, 'https://api.test');
  assert.equal(env.APP_CONFIG.apiBaseUrl, 'https://api.test');
});

test('config ignores a non-string apiBaseUrl', () => {
  const env = runConfig({ DEPENDENCYLENS_CONFIG: { apiBaseUrl: 5 } });
  assert.equal(env.DEPENDENCYLENS_CONFIG.apiBaseUrl, '');
});

test('config documents a single DEFAULT_API_BASE_URL edit point', () => {
  assert.match(source, /var DEFAULT_API_BASE_URL = '';/);
});
