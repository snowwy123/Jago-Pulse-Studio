// SPDX-License-Identifier: MIT
// Pixel worlds move in long scenes, close their loop at any speed, hear the music, and run as an exported wallpaper.
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
(async () => {
  const b = await chromium.launch({ channel: 'msedge' }), dir = fs.mkdtempSync(path.join(process.env.PULSE_TEST_WORK || os.tmpdir(), 'pixel-'));
  try {
    const p = await b.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('file:///' + path.resolve(__dirname, '../../index.html').replace(/\\/g, '/'));
    await p.waitForFunction(() => window.PulsePixel && window.pulseShellReady);
    const r = await p.evaluate(() => {
      const made = (look, patch = {}, width = 480, height = 270) => { let q = Pulse.create(); Object.assign(q, { width, height, duration: 60, count: 1, autoCount: false, musicCuts: false, textMode: 'none', loop: true }); q = Pulse.generate(q, 'pixel'); q.scenes = [{ ...q.scenes[0], duration: 60, layers: [], experimental: PulseExperimental.normalise({ engine: 'pixel', look, ...patch }) }]; q.duration = 60; return q; };
      const c = document.createElement('canvas'), data = (q, t) => { Pulse.render(c, q, t, new Map()); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
      const apart = (a, z) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - z[i]) + Math.abs(a[i + 1] - z[i + 1]) + Math.abs(a[i + 2] - z[i + 2]) > 24) n++; return n / (a.length / 4); };
      const out = PulsePixel.names.map((name, look) => {
        const q = made(look, { speed: 0.7 }), first = data(q, 0).slice(), soon = data(q, 0.5).slice(), end = data(q, 60 - 1 / 600).slice(), again = data(q, 0).slice(), usual = Math.max(...[7, 1200 / q.bpm - 1 / 600, 2400 / q.bpm - 1 / 600].map((at) => { const one = data(q, at).slice(); return apart(one, data(q, at + 1 / 600)); }));
        const silent = made(look), loud = made(look), row = (v) => Array(1201).fill(v); silent.analysis = { duration: 60, step: 0.05, bpm: 120, bass: row(0), treble: row(0), mid: row(0), energy: row(0), beats: [], onsets: [], sections: [], spectrum: row(Array(16).fill(0)) }; loud.analysis = { ...silent.analysis, bass: row(0.9), treble: row(0.9), beats: [{ time: 5, strength: 1 }], spectrum: row(Array(16).fill(0.9)) };
        const hush = data(silent, 5.02).slice(), noise = data(loud, 5.02).slice();
        const heard = PulseExperimental.signals; PulseExperimental.signals = () => ({ ...heard(q, 3), beat: 0.3, pulse: 0.3 }); /* a beat may land on the first frame; the artwork itself must still close */ const open = data(q, 0).slice(), close = data(q, 60 - 1 / 600).slice(); PulseExperimental.signals = heard; const tall = made(look, {}, 270, 480); data(tall, 3); return { name, moves: apart(first, soon), seam: apart(open, close), beat: apart(first, end), usual, same: apart(first, again), music: apart(hush, noise) };
      });
      const wall = PulseWallpaper.build(made(2, {}, 1920, 1080)); return { out, files: wall.map((f) => ({ name: f.name, text: /html|json$/.test(f.name) ? new TextDecoder().decode(f.data) : '' })) };
    });
    for (const v of r.out) { assert.ok(v.moves > 0.002, v.name + ' moves within half a second: ' + v.moves); assert.ok(v.seam < Math.max(0.012, v.usual * 2), v.name + ' closes its loop: ' + v.seam + ' beside ' + v.usual); assert.equal(v.same, 0, v.name + ' repeats exactly'); assert.ok(v.music > 0.004, v.name + ' answers the music: ' + v.music); }
    for (const f of r.files) if (f.text) fs.writeFileSync(path.join(dir, f.name), f.text);
    const w = await b.newPage({ viewport: { width: 1920, height: 1080 } }); w.on('pageerror', (e) => errors.push('wallpaper: ' + e.message));
    await w.addInitScript(() => { window.wallpaperRegisterAudioListener = (f) => { window.hear = f; }; });
    await w.goto('file:///' + path.join(dir, 'index.html').replace(/\\/g, '/')); await w.waitForFunction(() => window.PulseWallpaperRuntime?.state.ready && PulseWallpaperRuntime.state.elapsed > 0.5);
    const lit = () => w.evaluate(() => { const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 300, 1920, 280).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 170 && d[i + 2] > 170) n++; return n; });
    await w.evaluate(() => { wallpaperPropertyListener.applyUserProperties({ audioreactive: { value: true } }); window.level = 0; setInterval(() => window.hear(Array(128).fill(window.level)), 33); }); await w.waitForTimeout(700); const quiet = await lit(); await w.evaluate(() => { window.level = 0.9; }); await w.waitForTimeout(700); const full = await lit();
    assert.ok(full > quiet * 1.5, `the wallpaper city lights up with desktop sound: ${quiet} to ${full}`);
    const from = await w.evaluate(() => PulseWallpaperRuntime.state.elapsed); await w.screenshot({ path: path.join(dir, 'wallpaper.png') });
    const rate = await w.evaluate(() => new Promise((done) => { let n = 0; const old = Pulse.render; Pulse.render = (...v) => { n++; return old(...v); }; setTimeout(() => done(n / 3), 3000); }));
    assert.ok(rate > 20, 'wallpaper frames each second: ' + rate); assert.deepEqual(errors, []);
    console.log('ok  pixel worlds', JSON.stringify(r.out.map((v) => [v.name, +v.moves.toFixed(3), +v.seam.toFixed(4), +v.usual.toFixed(4), +v.music.toFixed(3)])), 'wallpaper fps', rate.toFixed(0), quiet, full, from > 0, dir);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
