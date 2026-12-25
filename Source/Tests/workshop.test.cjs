// SPDX-License-Identifier: MIT
const { test } = require('node:test'), a = require('node:assert/strict'), D = require('../Web/design-engine.js'), E = require('../Web/experimental.js'), P = require('../Web/core.js'), MC = require('../Web/music-controls.js');
const seeded = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
test('every starter and a hundred inventions stay inside the part and copy limits', () => {
  const all = [...Object.values(D.starters)]; for (let i = 1; i <= 100; i++) all.push(D.invent(seeded(i * 7919)));
  for (const v of all) { const d = D.normalise(v); a.ok(d.parts.length > 0 && d.parts.length <= 40); a.ok(d.parts.every((p) => D.types.includes(p.type) && Number.isFinite(p.x) && D.instances(p, 1, {}, { width: 640, height: 360 }).length <= 64)); }
});
test('inventing and varying repeat exactly from the same random numbers', () => {
  a.deepEqual(D.invent(seeded(5)), D.invent(seeded(5)));
  const base = D.normalise(D.starters.kaleido); a.deepEqual(D.vary(base, seeded(9)), D.vary(base, seeded(9)));
  a.equal(D.vary(base, seeded(9)).parts.length, base.parts.length);
});
test('stage, links and new pieces survive saving and opening', () => {
  const p = P.generate(P.create(), 'stage'); p.scenes[0].experimental = E.normalise({ engine: 'design', design: D.starters.ringmeter });
  const q = P.validate(JSON.parse(JSON.stringify(p))); a.deepEqual(q.scenes[0].experimental.design, p.scenes[0].experimental.design);
});
test('a design saved before the workshop grew gains nothing it did not have', () => {
  const d = D.normalise({ parts: [{ type: 'ellipse' }] }); a.equal(d.stage.mirror, 'none'); a.equal(d.stage.backdrop, 'film'); a.equal(d.stage.echoes, 0); a.deepEqual(d.parts[0].links, []); a.equal(d.parts[0].trail, 0); a.equal(d.parts[0].glow, 0);
});
test('bad links and stage values are dropped or held in range', () => {
  const d = D.normalise({ parts: [{ type: 'star', links: [{ from: 'nowhere', to: 'size', amount: 1 }, { from: 'bass', to: 'glow', amount: 99 }] }], stage: { mirror: 'evil', echoes: 900 } });
  a.ok(d.parts[0].links.every((k) => D.sources.includes(k.from) && D.targets.includes(k.to) && Math.abs(k.amount) <= 2)); a.equal(d.stage.mirror, 'none'); a.ok(d.stage.echoes <= 10);
});
test('section colours reach a look\'s second colour, only in films made with the current drawings', () => {
  const p = P.generate(Object.assign(P.create(), { recipe: 'Sunburst', textMode: 'none', count: 1, presence: 0.7 }), 'sun'); p.scenes[0].layers[0].secondColour = '#47a89a';
  p.musicControls = MC.normalise({ enabled: true, sections: [{ id: 's', name: 'Drop', start: 0, end: p.duration, feel: 'drop', palette: ['#ffffff', '#ff8800', '#ff0088'] }], cues: [], routes: [] }, p.duration);
  a.equal(MC.runtime(p, 1).scenes[0].layers[0].secondColour, '#ff8800'); p.presence = 0; a.equal(MC.runtime(p, 1).scenes[0].layers[0].secondColour, '#47a89a');
});
