// SPDX-License-Identifier: MIT
const { test } = require('node:test'), assert = require('node:assert/strict'), P = require('../Web/core.js'), X = require('../Web/picture-fx.js'), B = require('../Web/beat-fields.js'), Presence = require('../Web/presence.js');
const film = () => P.validate(P.generate(Object.assign(P.create(), { duration: 12 }), 'pictures'));
test('films saved before visual strength and beat punch stay exactly as they were', () => {
  const p = film(); delete p.presence; delete p.beatPunch;
  const q = P.validate(p); assert.equal(q.presence, undefined); assert.equal(q.beatPunch, undefined); assert.equal(Presence.beat(q, 1), 0);
  assert.ok(P.create().presence > 0);
});
test('picture movement survives saving, and bad values are dropped', () => {
  const p = film(); p.scenes[0].layers.push(P.layer('a', 'image', { pictureFx: { kind: 'liquid', amount: 7, seed: 3 } }), P.layer('b', 'image', { pictureFx: { kind: 'constructor' } }), P.layer('c', 'image', {}));
  const l = P.validate(p).scenes[0].layers.slice(-3);
  assert.deepEqual(l[0].pictureFx, { kind: 'liquid', amount: 1, seed: 3 }); assert.equal('pictureFx' in l[1], false); assert.equal('pictureFx' in l[2], false);
});
test('a dropped picture becomes a complete, repeatable film', () => {
  const p = film(), pics = [{ id: 'x', name: 'cover.png', width: 1200, height: 900 }], go = () => X.scenes(p, pics, 'same', P.layer, ['#112233', '#ddeeff', '#000000']);
  const a = go(); assert.deepEqual(a, go()); assert.ok(Math.abs(a.reduce((n, s) => n + s.duration, 0) - 12) < 0.01); assert.ok(a.length > 1); p.scenes = a; P.validate(p);
  const tall = X.scenes(p, [{ id: 'x', name: 'tall', width: 400, height: 1200 }], 'same', P.layer, ['#112233', '#ddeeff', '#000000']); assert.equal(tall[0].layers.length, 2); assert.equal(tall[0].layers[0].pictureFx.kind, 'soft');
});
test('beat-led looks find the beats that have just landed, with or without a track', () => {
  const p = { bpm: 120, duration: 8, audioStart: 0 }; assert.deepEqual(B.recent(p, 1.1, 1).map((b) => b.index), [2, 1]);
  p.analysis = { beats: [{ time: 0.2, strength: 1 }, { time: 0.9, strength: 0.5 }] }; assert.deepEqual(B.recent(p, 1, 1).map((b) => b.index), [1, 0]); assert.equal(B.recent(p, 0.1, 1).length, 0);
  p.loop = true; p.duration = 1; assert.ok(B.recent(p, 0.05, 1).length > 0);
});
