import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createServer, parsePort } from '../server.js';

let dir;
let server;
let base;

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'dl-static-'));
  await writeFile(path.join(dir, 'index.html'), '<h1>home</h1>');
  await writeFile(path.join(dir, 'app.js'), 'console.log(1)');
  await writeFile(path.join(dir, 'data.json'), '{}');
  server = createServer({ publicDir: dir });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

test('serves files with the right content type', async () => {
  const res = await fetch(`${base}/app.js`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/javascript/);
  assert.equal(await res.text(), 'console.log(1)');
});

test('serves index.html at the root', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.equal(await res.text(), '<h1>home</h1>');
});

test('falls back to index.html for unknown paths (SPA)', async () => {
  const res = await fetch(`${base}/some/client/route`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '<h1>home</h1>');
});

test('rejects non-GET/HEAD methods with 405', async () => {
  const res = await fetch(`${base}/`, { method: 'POST' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD');
});

async function rawGet(rawPath) {
  const http = await import('node:http');
  const { port } = server.address();
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: rawPath }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      })
      .on('error', reject);
  });
}

test('rejects encoded path traversal with 403', async () => {
  assert.equal(await rawGet('/..%2fpackage.json'), 403);
  assert.equal(await rawGet('/%2e%2e%2fpackage.json'), 403);
  assert.equal(await rawGet('/a/..%5c..%5cpackage.json'), 403);
});

test('rejects null bytes and malformed escapes with 403', async () => {
  assert.equal(await rawGet('/app.js%00.png'), 403);
  assert.equal(await rawGet('/%E0%A4%A'), 403);
});

test('HEAD returns headers and no body', async () => {
  const res = await fetch(`${base}/app.js`, { method: 'HEAD' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-length'), String('console.log(1)'.length));
  assert.equal(await res.text(), '');
});

test('sends baseline security headers on files and errors', async () => {
  for (const url of [`${base}/app.js`, `${base}/`]) {
    const res = await fetch(url);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
  }
  const denied = await fetch(`${base}/`, { method: 'DELETE' });
  assert.equal(denied.headers.get('x-content-type-options'), 'nosniff');
});

test('parsePort accepts valid ports and falls back otherwise', () => {
  assert.equal(parsePort('8080'), 8080);
  assert.equal(parsePort(undefined), 3000);
  assert.equal(parsePort(''), 3000);
  assert.equal(parsePort('abc'), 3000);
  assert.equal(parsePort('70000'), 3000);
  assert.equal(parsePort('-1'), 3000);
  assert.equal(parsePort('1.5'), 3000);
  assert.equal(parsePort('abc', 4000), 4000);
});
