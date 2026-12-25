// SPDX-License-Identifier: MIT
const { chromium } = require('./workspace-driver.cjs'), a = require('node:assert/strict'), path = require('path');
(async () => { const b = await chromium.launch({ channel: 'msedge', headless: true }); try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(require('url').pathToFileURL(path.resolve(__dirname, '../../Jago-Pulse.html')).href); await p.waitForFunction(() => window.pulseMusicalStylesReady && window.PulseNatureRenderer);
  const r = await p.evaluate(async () => {
    const out = {}, W = 320, H = 180, sum = (d) => { let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2]; return n / (d.length / 4 * 765); }, gap = (x, y) => { let n = 0; for (let i = 0; i < x.length; i++) n += Math.abs(x[i] - y[i]); return n / x.length; };
    const img = document.createElement('canvas'); img.width = img.height = 200; const ig = img.getContext('2d'); ig.fillStyle = '#ff2030'; ig.beginPath(); ig.arc(100, 100, 80, 0, 7); ig.fill();
    for (const [engine, looks] of Object.entries(PulseNature.looks)) for (let look = 0; look < looks.length; look++) {
      const make = (extra = {}, project = {}) => { const q = Pulse.generate(Object.assign(Pulse.create(), { textMode: 'none', count: 1, duration: 8, width: W, height: H }), 'nature'); q.scenes[0].layers = []; q.scenes[0].duration = 8; q.scenes[0].background = '#000000'; q.scenes[0].experimental = PulseExperimental.normalise({ engine, look, ...extra }); return Object.assign(q, project); };
      const shot = async (c, q, t, images = new Map()) => { await PulseExperimental.prepareFrame(c, q, t, images, () => false); Pulse.render(c, q, t, images); return c.getContext('2d').getImageData(0, 0, W, H).data; }, canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
      const c = canvas(), q = make(), one = await shot(c, q, 1), three = await shot(c, q, 3.2), back = await shot(c, q, 1), fresh = canvas(), again = await shot(fresh, make(), 3.2), clear = canvas(), alpha = await shot(clear, make({}, { transparent: true }), 1); let see = 0; for (let i = 3; i < alpha.length; i += 4) if (alpha[i] < 128) see++;
      const v = { light: sum(one), moved: gap(one, three), back: gap(one, back), again: gap(three, again), see: see / (W * H), seed: gap(one, await shot(canvas(), make({ nature: { seed: 'other' } }), 1)), error: PulseExperimental.diagnostics().error };
      if (engine === 'ink' && look === 4) { const d = await shot(canvas(), make({ nature: { asset: 'pic' } }), 2, new Map([['pic', img]])); let red = 0, wide = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 110) { red++; if ((i / 4) % W < 12) wide++; } v.red = red / (W * H); v.edge = wide; }
      out[engine + look] = v; for (const x of [c, fresh, clear]) PulseExperimental.releaseFrameCanvas(x); PulseLiving.reset();
    }
    return out;
  });
  for (const [k, v] of Object.entries(r)) { const it = k + ' ' + JSON.stringify(v); a.equal(v.error, '', it); a.ok(v.light > 0.004 && v.light < 0.97, it); a.ok(v.moved > 0.1, it); a.ok(v.back < 0.02 && v.again < 0.02, 'repeatable: ' + it); a.ok(v.seed > 0.05, it); }
  a.ok(r.fire0.see > 0.3 && r.colony0.see > 0.3 && r.land0.see > 0.05, 'transparent output'); a.ok(r.ink4.red > 0.1 && r.ink4.red < 0.6 && !r.ink4.edge, 'a transparent picture stays a cut-out');
  // The controls appear for these families only, and change the picture.
  await p.evaluate(() => { document.getElementById('experimentalVisuals').click(); PulseLab.setDraft(PulseExperimental.normalise({ engine: 'fire', look: 0 })); });
  a.ok(await p.locator('#natureFields').isVisible()); await p.locator('[data-nature=height]').fill('0.2'); a.equal(await p.evaluate(() => PulseLab.getDraft().nature.height), 0.2);
  await p.locator('#natureAnother').click(); a.notEqual(await p.evaluate(() => PulseLab.getDraft().nature.seed), 'first'); await p.getByText('Back to how it came').click(); a.equal(await p.evaluate(() => PulseLab.getDraft().nature.height), 0.78);
  await p.locator('#labTask-colour').click(); await p.locator('[data-nature=tint]').fill('1'); a.equal(await p.evaluate(() => PulseLab.getDraft().nature.tint), 1);
  await p.locator('#labTask-look').click(); await p.evaluate(() => PulseLab.setDraft(PulseExperimental.normalise({ engine: 'ink', look: 0 }))); await p.locator('#labArtInput').setInputFiles({ name: 'spot.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYGJAQoAHxcCAk+Uzr4AAAAASUVORK5CYII=', 'base64') });
  await p.waitForFunction(() => PulseLab.getDraft().look === 4 && PulseLab.getDraft().nature.asset); a.ok(await p.locator('#naturePicture').inputValue());
  await p.evaluate(() => PulseLab.setDraft(PulseExperimental.normalise({ engine: 'road', look: 0 }))); a.ok(!(await p.locator('#natureFields').isVisible()));
  a.deepEqual(errors, []); console.log('Nature: ' + Object.keys(r).length + ' looks draw, move, repeat exactly and keep transparency; controls and dropped pictures work.');
} finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
