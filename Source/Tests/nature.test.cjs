// SPDX-License-Identifier: MIT
const { test } = require('node:test'), a = require('node:assert/strict'), N = require('../Web/nature-model.js'), L = require('../Web/land-carve.js'), E = require('../Web/experimental.js'), S = require('../Web/stack-model.js');
test('every natural system has looks, controls, a purpose and a place in the choosers', () => {
  for (const k of Object.keys(N.families)) { a.ok(N.looks[k].length >= 4); a.equal(N.controls[k].length, 6); a.ok(N.purposes[k]); a.ok(S.dimensions[k], k); a.equal(Object.values(S.groups).filter((g) => g.families.includes(k)).length, 1); a.deepEqual(E.looks[k], N.looks[k]); }
});
test('settings survive a save, are kept in range, and a different look starts from its own values', () => {
  const s = E.normalise({ engine: 'fire', look: 2, nature: { height: 9, wind: 0.2, seed: 'mine' } }); a.equal(s.nature.height, 1); a.equal(s.nature.wind, 0.2);
  a.deepEqual(E.normalise(JSON.parse(JSON.stringify(s))).nature, s.nature);
  const other = E.normalise({ ...s, look: 0 }).nature; a.equal(other.wind, 0.5); a.equal(other.seed, 'mine');
  const pic = E.normalise({ engine: 'ink', look: 4, nature: { asset: 'pic' } }); a.deepEqual(S.assets(pic).ids, ['pic']); a.equal(E.normalise({ ...pic, engine: 'colony', look: 1 }).nature.asset, 'pic');
});
test('older visuals carry nothing new', () => { for (const engine of ['space', 'flow', 'road', 'atmosphere', 'design']) a.ok(!('nature' in E.normalise({ engine }))); a.equal(E.stateful('flow'), true); a.equal(E.stateful('space'), false); });
test('the same seed always carves the same land, and rain only moves soil', () => {
  const make = (seed) => { const g = L.ground(96, seed), b = g.slice(); L.rain(g, 96, 96, { drops: 6000, seed, wrap: true }); return [b, g]; }, [before, after] = make(7), again = make(7)[1];
  a.deepEqual(after, again); a.notDeepEqual(make(8)[1], after); a.ok(after.every((v) => Number.isFinite(v) && v >= 0 && v <= 1.2));
  const sum = (v) => v.reduce((x, y) => x + y, 0); a.ok(Math.abs(sum(before) - sum(after)) / sum(before) < 0.06);
  let moved = 0; for (let i = 0; i < before.length; i++) moved += Math.abs(before[i] - after[i]); a.ok(moved / before.length > 0.004);
  const held = before.slice(), keep = new Float32Array(held.length).fill(1); L.rain(held, 96, 96, { drops: 3000, seed: 3, keep }); for (let i = 0; i < held.length; i++) a.ok(held[i] >= before[i] - 1e-6);
});
