// SPDX-License-Identifier: MIT
const { chromium } = require('./workspace-driver.cjs'), a = require('node:assert/strict'), path = require('path');
(async () => { const b = await chromium.launch({ channel: 'msedge', headless: true }); try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(require('url').pathToFileURL(path.resolve(__dirname, '../../Jago-Pulse.html')).href); await p.waitForFunction(() => window.pulseMusicalStylesReady && window.PulseExampleShelf);
  await p.evaluate(() => PulseVisualBrowser.open());
  // Every family is reachable from a chip other than All.
  const chips = await p.locator('[data-collection]').evaluateAll((n) => n.map((v) => v.dataset.collection));
  a.ok(chips.length > 6); const everyone = await p.evaluate(() => [...new Set(browserFamilies.map((f) => f.group))]); for (const g of everyone) a.ok(chips.includes(g), g + ' has no filter');
  // Preview colours change the thumbnails' colours and are remembered.
  await p.locator('#previewColours').selectOption('4'); a.equal(await p.evaluate(() => localStorage.getItem('jago-pulse-preview-colours')), '4'); await p.locator('#previewColours').selectOption('mix');
  // The workshop: start, add, link, stage, undo, invent.
  await p.getByText('Build my own').click(); await p.locator('[data-starter=ringmeter]').click();
  const draft = () => p.evaluate(() => structuredClone(PulseLab.getDraft().design)); const start = await draft(); a.ok(start.parts.length >= 3);
  await p.locator('[data-add=star]').click(); a.equal((await draft()).parts.length, start.parts.length + 1);
  await p.locator('#labTask-music').click(); await p.locator('[data-links=breathe]').click(); a.equal((await draft()).parts.at(-1).links.length, 2);
  await p.locator('[data-link="0"][data-link-key=to]').selectOption('rotation'); a.equal((await draft()).parts.at(-1).links[0].to, 'rotation');
  await p.locator('#labTask-colour').click(); await p.locator('[data-stage=backdrop]').selectOption('rays'); a.equal((await draft()).stage.backdrop, 'rays');
  await p.locator('#labTask-look').click(); const before = await draft(); await p.locator('#designInvent').click(); a.notDeepEqual(await draft(), before);
  await p.locator('#designUndo').click(); a.deepEqual(await draft(), before); await p.locator('#designRedo').click(); a.notDeepEqual(await draft(), before); await p.locator('#designUndo').click();
  await p.locator('[data-eye="0"]').click(); a.equal((await draft()).parts[0].hidden, true);
  await p.locator('[data-starter=bloom]').click({ modifiers: ['Shift'] }); a.ok((await draft()).parts.length > before.parts.length);
  // The new films open and every shot draws.
  const drawn = await p.evaluate(() => { const c = document.createElement('canvas'), out = []; for (const name of ['Sound + Pulse / Long way up', 'Sound + Pulse / Afterglow drive', 'Sound + Pulse / Window seat', 'Build your own · Record night', 'Build your own · City lights']) { const q = Pulse.validate(structuredClone(PulseExamples[name])); q.width = c.width = 320; q.height = c.height = 180; let at = 0; for (const s of q.scenes) { Pulse.render(c, q, at + s.duration * 0.6); at += s.duration; const d = c.getContext('2d').getImageData(0, 0, 320, 180).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 52) { lo = Math.min(lo, d[i], d[i + 1], d[i + 2]); hi = Math.max(hi, d[i], d[i + 1], d[i + 2]); } if (hi - lo < 40) out.push(name + ' · ' + s.name); } } return out; });
  a.deepEqual(drawn, [], 'blank shots'); a.deepEqual(errors, []); console.log('ok');
} finally { await b.close(); } })().catch((e) => { console.error(e); process.exitCode = 1; });
