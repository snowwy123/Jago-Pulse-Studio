// SPDX-License-Identifier: MIT
const { test } = require('node:test'), a = require('node:assert/strict'), L = require('../Web/living-fields.js');
const film = { width: 480, height: 270, bpm: 120, presence: 0.5, seed: 'x' };
function record(shape, substyle, time, p = film) {
  const log = []; const gradient = { addColorStop() {} };
  const g = new Proxy({ globalAlpha: 1 }, { get: (o, k) => (k in o ? o[k] : /Gradient/.test(String(k)) ? () => gradient : (...v) => { for (const n of v) if (typeof n === 'number' && !Number.isFinite(n)) throw Error(shape + ' ' + String(k) + ' got ' + n); log.push(String(k) + v.map((n) => (typeof n === 'number' ? n.toFixed(3) : '')).join()); }), set: (o, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) throw Error(shape + ' ' + String(k)); o[k] = v; return true; } });
  L.draw(g, { shape, substyle, coverage: 'frame', color: '#62caba', secondColour: '#edb66b', cellTreatment: 'living' }, p, time, 0.4);
  return log.join('|');
}
test('each family draws three different looks, the same way every time, and moves', () => {
  for (const shape of L.kinds) {
    const looks = ['round', 'angular', 'woven'].map((s) => record(shape, s, 3.2));
    a.equal(new Set(looks).size, 3, shape); for (const v of looks) a.ok(v.length > 2000, shape + ' draws something');
    a.equal(record(shape, 'round', 3.2), looks[0], shape + ' repeats exactly'); a.notEqual(record(shape, 'round', 3.9), looks[0], shape + ' moves');
  }
});
test('films saved before Visual strength, and cells kept faceted or soft, keep their old drawing', () => {
  a.equal(L.wants({ shape: 'blobs' }, {}), false); a.equal(L.wants({ shape: 'blobs' }, film), true);
  for (const cellTreatment of ['faceted', 'soft', undefined]) a.equal(L.wants({ shape: 'cells', cellTreatment }, film), false);
  a.equal(L.wants({ shape: 'cells', cellTreatment: 'living' }, film), true);
});
