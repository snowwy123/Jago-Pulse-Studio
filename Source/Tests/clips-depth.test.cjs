// SPDX-License-Identifier: MIT
const { test } = require('node:test'), assert = require('node:assert/strict'), P = require('../Web/core.js'), C = require('../Web/picture-clips.js'), D = require('../Web/picture-depth.js'), X = require('../Web/picture-fx.js');
const clip = (n = 24, seconds = 2) => ({ width: 64, height: 36, seconds, sizes: Array(n).fill(3), data: 'AAAA'.repeat(n), type: 'image/webp' }), poster = 'data:image/png;base64,AAAA';
test('a clip and its layer settings survive saving, and damage is refused', () => {
  const p = P.validate(P.generate(P.create(), 'clips')); p.assets.push({ id: 'c', kind: 'image', name: 'c', data: poster, clip: clip() });
  p.scenes[0].layers.push(P.layer('x', 'image', { assetId: 'c', clip: { play: 'beat', from: 4, speed: 99, reverse: true } }), P.layer('y', 'image', { assetId: 'c' }));
  const q = P.validate(JSON.parse(JSON.stringify(p))); assert.deepEqual(q.assets.at(-1).clip, clip()); assert.deepEqual(q.scenes[0].layers.at(-2).clip, { play: 'beat', from: 0.999, speed: 4, reverse: true }); assert.equal('clip' in q.scenes[0].layers.at(-1), false);
  for (const bad of [{ sizes: [3] }, { data: 'AAAA' }, { width: 9e9 }, { seconds: 0 }, { data: '!!!!'.repeat(24) }]) { p.assets.at(-1).clip = { ...clip(), ...bad }; assert.throws(() => P.validate(p), /damaged/); }
});
test('each way of playing picks the right frame, and repeats exactly', () => {
  const c = clip(24, 2), p = { bpm: 120, duration: 20, audioStart: 1 }, at = (play, local, song = local + 1, extra) => C.index(c, { clip: { play, from: 0, speed: 1, ...extra } }, p, local, song);
  assert.equal(at('scene', 0.5), 6); assert.equal(at('scene', 2.5), 6); assert.equal(at('film', 0, 4.5), 18); assert.equal(at('once', 9), 23); assert.equal(at('bounce', 2), 22); assert.equal(at('scene', 0.5, 1.5, { from: 0.5 }), 18); assert.equal(at('scene', 0.5, 1.5, { speed: 2 }), 12); assert.equal(at('scene', 0, 1, { reverse: true }), 23);
  assert.equal(C.index(c, {}, p, 0.5, 1.5), 6); for (const play of ['beat', 'step']) for (let t = 0; t < 8; t += 0.11) { const i = at(play, t); assert.ok(Number.isInteger(i) && i >= 0 && i < 24); assert.equal(i, at(play, t)); }
  assert.notEqual(at('beat', 0.1), at('beat', 0.6));
});
test('painted depth is kept, and nonsense is dropped', () => {
  const p = P.validate(P.generate(P.create(), 'depth')); p.assets.push({ id: 'd', kind: 'image', name: 'd', data: poster, depth: { front: poster, middle: 'javascript:1' } }, { id: 'e', kind: 'image', name: 'e', data: poster, depth: { front: 5 } });
  p.scenes[0].layers.push(P.layer('x', 'image', { assetId: 'd', apart: { amount: 3, move: 'constructor', on: 'back' } }), P.layer('y', 'image', { assetId: 'd', apart: { amount: 0 } }));
  const q = P.validate(p); assert.deepEqual(q.assets.at(-2).depth, { front: poster }); assert.equal('depth' in q.assets.at(-1), false); assert.deepEqual(q.scenes[0].layers.at(-2).apart, { amount: 1, move: 'sway', on: 'back' }); assert.equal('apart' in q.scenes[0].layers.at(-1), false);
});
test('the first guess finds a plain subject, and the brush stops at its edge', () => {
  const w = 120, h = 80, px = new Uint8ClampedArray(w * h * 4), inside = (x, y) => (x - 60) ** 2 + (y - 45) ** 2 < 400; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set(inside(x, y) ? [200, 40, 60, 255] : [60, 120, 200, 255], (y * w + x) * 4);
  const g = D.guess(px, w, h); let wrong = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y * w + x] > 0.5 !== inside(x, y)) wrong++; assert.ok(wrong < 200, 'wrong ' + wrong);
  for (const i of D.grab(px, w, h, 60, 45, 60)) assert.ok(inside(i % w, Math.floor(i / w)));
});
test('films made from clips and painted pictures use what they carry', () => {
  const p = { ...P.create(), duration: 24 }, make = (pic) => X.scenes(p, [{ id: 'x', name: 'x', width: 1600, height: 900, ...pic }], 's', P.layer, ['#112233', '#ddeeff', '#000000']).flatMap((s) => s.layers);
  assert.ok(make({ clip: true }).every((l) => l.clip)); assert.ok(make({ depth: true }).every((l) => l.apart)); assert.ok(make({}).every((l) => !l.clip && !l.apart));
});
