const express = require('express');
const test = require('node:test');
const assert = require('node:assert/strict');
const imageUpload = require('../middleware/upload');

let server;
let endpoint;

test.before(async () => {
  const app = express();
  app.post('/upload', imageUpload, (req, res) => res.sendStatus(204));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    return res.status(error.status || 500).json({ error: error.message });
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  endpoint = `http://127.0.0.1:${server.address().port}/upload`;
});

test.after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('accepts a supported image in the configured Multer field', async () => {
  const form = new FormData();
  form.set('image', new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }), 'poster.png');
  const response = await fetch(endpoint, { method: 'POST', body: form });
  assert.equal(response.status, 204);
});

test('returns a useful error for unsupported file types', async () => {
  const form = new FormData();
  form.set('image', new Blob(['not an image'], { type: 'text/plain' }), 'notes.txt');
  const response = await fetch(endpoint, { method: 'POST', body: form });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /JPG, JPEG, PNG, or WebP/);
});

test('rejects uploads larger than 10 MB', async () => {
  const form = new FormData();
  form.set('image', new Blob([Buffer.alloc(10 * 1024 * 1024 + 1)], { type: 'image/png' }), 'large.png');
  const response = await fetch(endpoint, { method: 'POST', body: form });
  assert.equal(response.status, 413);
  assert.match((await response.json()).error, /10 MB or smaller/);
});
