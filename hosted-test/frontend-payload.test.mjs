import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

test('main page keeps the shared parchment image outside parser-blocking HTML', () => {
  const html = readFileSync('public/index.html', 'utf8');
  assert.doesNotMatch(html, /data:image\/png;base64,[A-Za-z0-9+/=]{100000}/);
  assert.ok(Buffer.byteLength(html) < 4100000, 'HTML budget: 4.1 MB');
  assert.ok(gzipSync(html).length < 650000, 'Compressed HTML budget: 650 kB');
  const references = [...html.matchAll(/assets\/journal\/quiet-parchment-waves[^'"\s)]*/g)].map(match => match[0]);
  assert.ok(references.length >= 8);
  assert.equal(new Set(references).size, 1, 'All sections reuse one cacheable background');
  const image = readFileSync('public/' + references[0]);
  assert.equal(image.toString('ascii', 0, 4), 'RIFF');
  assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  assert.ok(image.length < 1500000, 'Lossless background budget: 1.5 MB');
});
