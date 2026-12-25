// SPDX-License-Identifier: MIT
// Every family in the chooser shows a picture, looks have theirs, and the scenery surfaces draw cleanly.
const assert = require('node:assert/strict'), path = require('node:path'), { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const b = await chromium.launch({ channel: 'msedge' });
  try {
    const p = await b.newPage({ viewport: { width: 1400, height: 900 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    require('./answer.cjs')(p);p.on('dialog', (d) => d.accept());
    await p.goto('file:///' + path.resolve(__dirname, '../../index.html').replace(/\\/g, '/'));
    await p.waitForFunction(() => window.pulseShellReady);
    await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    assert.ok(await p.locator('#browseFamilies').isVisible(), 'the gallery opens straight from Create');
    await p.locator('#chooseGenerationFamilies').click();
    const waiting = () => document.querySelectorAll('#generationFamilyRows canvas:not([data-ready])');
    for (let i = 0; i < 80; i++) {
      const left = await p.evaluate(() => { const c = document.querySelector('#generationFamilyRows canvas:not([data-ready])'); c?.scrollIntoView(); return document.querySelectorAll('#generationFamilyRows canvas:not([data-ready])').length; });
      if (!left) break;
      await p.waitForTimeout(400);
    }
    assert.equal(await p.evaluate(`(${waiting})().length`), 0, 'every family has its picture');
    const blank = await p.evaluate(() => [...document.querySelectorAll('#generationFamilyRows canvas')].filter((c) => { const d = c.getContext('2d').getImageData(0, 0, 320, 180).data, seen = new Set(); for (let i = 0; i < d.length; i += 404) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return seen.size < 3; }).map((c) => c.dataset.family));
    assert.deepEqual(blank, [], 'no picture is blank');
    const row = p.locator('#generationFamilyRows details').filter({ hasText: 'Woven passages' });
    await row.locator('summary canvas').click();
    await p.waitForFunction(() => document.querySelectorAll('.pickerLooks canvas[data-ready]').length === 3);
    await row.locator('.pickerLooks .check').nth(1).click();
    assert.match(await p.locator('#generationPickerCount').textContent(), /^1 family · 1 look checked/);
    await p.locator('#generationPickerApply').click();
    assert.deepEqual(await p.evaluate(() => project.generateVisualSelection.entries), [{ family: 'canopy', looks: ['1'] }]);
    assert.deepEqual(errors, []);
    console.log('ok  family and look pictures, choosing a look, no script errors');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
