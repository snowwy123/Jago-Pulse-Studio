// SPDX-License-Identifier: MIT
// Make the pictures on the Examples shelf from the films themselves. Build first, run this, then build again.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright'), fs = require('node:fs'), path = require('node:path'), url = require('node:url');
// The moment that shows each film best, as a share of its length. Others use .3.
const moments = JSON.parse(process.env.STILL_MOMENTS || '{}');
const best = { 'Paper party': 0.62, 'Acid lines': 0.62, 'Low end': 0.18, 'Loud words': 0.18, 'Optical architecture': 0.62, 'Paper rhythm': 0.18, 'Graphic groove': 0.18, 'Tide and drift': 0.62, 'Out tonight': 0.62, 'Words in motion': 0.18, 'Space · Quiet orbit': 0.62, 'Scenery · Woven passages': 0.62, 'Original · Feedback atlas': 0.18, 'Space · Signal and gravity': 0.18, 'Sound + Pulse / Window seat': 0.18, 'Original · Colour instruments': 0.62, 'Atmosphere · Northern passages': 0.62, 'Experimental · Living contours': 0.62, 'Sound + Pulse / Afterglow drive': 0.18, 'Build your own · Orbit emblem': 0.62, 'Make room': 0.18, ...moments };
(async () => {
  const browser = await chromium.launch({ channel: 'msedge' }), page = url.pathToFileURL(path.resolve(__dirname, '../../index.html')).href, stills = {};
  const run = async (lane, lanes) => {
    const p = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    p.on('dialog', (d) => d.accept());
    await p.goto(page);
    await p.waitForFunction(() => window.PulseExampleShelf);
    const names = await p.evaluate(() => PulseExampleShelf.groups.flatMap((g) => g[1]));
    for (let i = lane; i < names.length; i += lanes)
      stills[names[i]] = await p.evaluate(async ({ name, at }) => {
        if (!PulseExamples[name]) throw Error('No film called ' + name);
        await PulseApp.replace(structuredClone(PulseExamples[name]));
        for (let i = 0; i < 6; i++) {
          time = project.duration * at + i / 30;
          draw();
          await new Promise((r) => setTimeout(r, 60));
        }
        const c = document.createElement('canvas'), k = Math.max(320 / canvas.width, 180 / canvas.height);
        c.width = 320;
        c.height = 180;
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(canvas, (320 - canvas.width * k) / 2, (180 - canvas.height * k) / 2, canvas.width * k, canvas.height * k);
        return c.toDataURL('image/webp', 0.8);
      }, { name: names[i], at: best[names[i]] ?? 0.3 });
    return names;
  };
  const names = (await Promise.all([0, 1, 2, 3].map((i) => run(i, 4))))[0];
  await browser.close();
  const out = Object.fromEntries(names.map((n) => [n, stills[n]]));
  fs.writeFileSync(path.join(__dirname, '../Web/example-stills.js'), '// SPDX-License-Identifier: MIT\n// Made by Source/Tools/make-example-stills.cjs.\nwindow.PulseExampleStills=' + JSON.stringify(out) + ';\n');
  console.log(names.length + ' stills, ' + Math.round(JSON.stringify(out).length / 1024) + ' KB');
})().catch((e) => { console.error(e); process.exit(1); });
