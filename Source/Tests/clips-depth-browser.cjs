// SPDX-License-Identifier: MIT
// Makes a numbered video inside the page, brings it in as a person would, and follows its frames through drawing, saving, export and a wallpaper.
const { chromium } = require('./workspace-driver.cjs'), fs = require('fs'), path = require('path'), a = require('node:assert/strict'), out = process.env.PULSE_TEST_WORK || require('os').tmpdir(), file = require('url').pathToFileURL(path.resolve(__dirname, '../../Jago-Pulse.html')).href;
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), errors = []; p.on('pageerror', (e) => errors.push(e.stack)); require('./answer.cjs')(p);
    await p.goto(file); await p.waitForFunction(() => window.PulsePictures);
    // 40 frames; the number is written as six black or white blocks.
    const video = await p.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'), o = new Mediabunny.Output({ format: new Mediabunny.WebMOutputFormat(), target: new Mediabunny.BufferTarget() }), v = new Mediabunny.CanvasSource(c, { codec: 'vp8', quality: new Mediabunny.Quality({ bitrate: 3e6 }) }); o.addVideoTrack(v, { frameRate: 20 }); await o.start();
      for (let i = 0; i < 40; i++) { g.fillStyle = '#777'; g.fillRect(0, 0, 640, 360); for (let k = 0; k < 6; k++) { g.fillStyle = (i >> k) & 1 ? '#fff' : '#000'; g.fillRect(20 + k * 100, 130, 100, 100); } await v.add(i / 20, 1 / 20); }
      v.close(); await o.finalize(); let s = ''; for (const x of new Uint8Array(o.target.buffer)) s += String.fromCharCode(x); window.readFrame = (canvas) => { const q = document.createElement('canvas'); q.width = 640; q.height = 360; const z = q.getContext('2d'); z.drawImage(canvas, 0, 0, 640, 360); let n = 0; for (let k = 0; k < 6; k++) if (z.getImageData(70 + k * 100, 180, 1, 1).data[0] > 128) n |= 1 << k; return n; }; return btoa(s);
    });
    const drop = async (name, type, data) => { const h = await p.evaluateHandle(({ name, type, data }) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type })); return d; }, { name, type, data }); await p.dispatchEvent('body', 'drop', { dataTransfer: h }); };
    await drop('numbers.webm', 'video/webm', video); await p.waitForSelector('#clipDialog[open]'); a.equal(await p.locator('#clipSound').isDisabled(), true); await p.click('#clipApply'); await p.waitForSelector('#pictureDialog[open]'); await p.click('#pictureMake');
    await p.evaluate(() => { change(() => { project.transition = 'dissolve'; project.beatPunch = 0; project.scenes = project.scenes.slice(0, 1); project.scenes[0].duration = 4; const l = project.scenes[0].layers.at(-1); delete l.pictureFx; l.clip = { play: 'scene', from: 0, speed: 1 }; project.scenes[0].layers = [l]; }, true); });
    // Exact drawing, in any order.
    const seen = await p.evaluate(async () => { const r = [], c = document.createElement('canvas'); for (const t of [0.01, 1.96, 0.51, 1.01, 3.26, 0.26]) { await PulseExperimental.prepareFrame(c, project, t, images); Pulse.render(c, project, t, images, null); r.push(readFrame(c)); } return r; });
    a.deepEqual(seen, [0, 39, 10, 20, 25, 5]);
    // Save, open again, and it is the same clip.
    const again = await p.evaluate(async () => { const saved = JSON.stringify(snapshot()); await PulseApp.replace(JSON.parse(saved)); const c = document.createElement('canvas'); await PulseClips.prepare(project, 0.76, images); Pulse.render(c, project, 0.76, images, null); return [readFrame(c), JSON.stringify(project.assets) === JSON.stringify(JSON.parse(saved).assets), PulseClips.held > 0]; });
    a.deepEqual(again, [15, true, true]);
    // A finished video holds the right frame at each moment.
    await p.click('#export'); await p.selectOption('#exportFps', '30'); const wait = p.waitForEvent('download', { timeout: 60000 }); await p.click('#beginExport'); const saved = path.join(out, 'clip-film.webm'); await (await wait).saveAs(saved);
    const film = await p.evaluate(async (data) => { const m = new Mediabunny.Input({ formats: Mediabunny.ALL_FORMATS, source: new Mediabunny.BlobSource(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))])) }), s = new Mediabunny.CanvasSink(await m.getPrimaryVideoTrack()), r = []; for (const t of [0.02, 0.52, 1.52, 2.52, 3.52]) r.push(readFrame((await s.getCanvas(t)).canvas)); return r; }, fs.readFileSync(saved).toString('base64'));
    a.deepEqual(film, [0, 10, 30, 10, 30]);
    // Loops from the other studios arrive whole, however many frames they have.
    const sent = await p.evaluate(async () => { const frames = Array.from({ length: 72 }, (_, i) => { const c = document.createElement('canvas'); c.width = 960; c.height = 540; const g = c.getContext('2d'); g.fillStyle = 'rgb(' + i * 3 + ',9,9)'; g.fillRect(0, 0, 960, 540); return { time: i / 12, duration: 1 / 12, src: c.toDataURL() }; }); await PulseSend.adapter.import({ sourceStudio: 'dither', sourceProjectId: 'x', name: 'Loop', width: 960, height: 540, seconds: 6, layers: [{ id: 'l', name: 'Loop', frames }] }, { mode: 'new' }); const c = document.createElement('canvas'), r = []; project.beatPunch = 0; project.presence = 0; scene().layers[0].w = scene().layers[0].h = 1; for (const t of [0.05, 5.05]) { await PulseClips.prepare(project, t, images); Pulse.render(c, project, t, images, null); r.push(c.getContext('2d').getImageData(480, 270, 1, 1).data[0]); } return [r, project.assets.at(-1).clip.sizes.length]; });
    a.equal(sent[1], 72); a.ok(Math.abs(sent[0][0] - 0) < 3 && Math.abs(sent[0][1] - 180) < 3, JSON.stringify(sent));
    // A wallpaper carries the clip and moves.
    const wall = await p.evaluate(() => { const r = PulseWallpaper.build(project); const page = (Array.isArray(r) ? r : Object.values(r)).find((f) => /\.html$/.test(f?.name || '')); return typeof page.data === 'string' ? page.data : new TextDecoder().decode(page.data); }).catch((e) => 'none ' + e.message);
    if (wall.includes('<')) { const page = path.join(out, 'clip-wallpaper.html'); fs.writeFileSync(page, wall); const w = await b.newPage(); w.on('pageerror', (e) => errors.push('wallpaper ' + e.stack)); await w.goto(require('url').pathToFileURL(page).href); const tone = () => w.evaluate(() => document.querySelector('canvas').getContext('2d').getImageData(innerWidth / 2, innerHeight / 2, 1, 1).data[0]); await w.waitForTimeout(900); const one = await tone(); await w.waitForTimeout(1500); a.notEqual(one, await tone()); await w.close(); } else throw Error('wallpaper: ' + wall);
    // Paint a cut-out disc's depth by dropping, guessing and saving.
    const disc = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 500; const g = c.getContext('2d'); g.fillStyle = '#2f6fd0'; g.fillRect(0, 0, 800, 500); g.fillStyle = '#e8543f'; g.beginPath(); g.arc(400, 280, 130, 0, 7); g.fill(); return c.toDataURL().split(',')[1]; });
    await drop('disc.png', 'image/png', disc); await p.click('#pictureDeep'); await p.click('#depthGuess'); await p.waitForTimeout(300); await p.click('#depthSave'); await p.waitForSelector('#pictureDialog[open]'); await p.click('#pictureMake');
    const deep = await p.evaluate(() => { const l = scene().layers.at(-1), planes = images.get(l.assetId).pulseDepth, at = (c, x, y) => [...c.getContext('2d').getImageData(x, y, 1, 1).data]; return { layer: !!l.apart, back: at(planes.back, 400, 280), front: at(planes.front, 400, 280), out: at(planes.front, 60, 60) }; });
    a.ok(deep.layer); a.ok(deep.back[2] > 150 && deep.back[0] < 90, 'the hole takes the background colour ' + deep.back); a.ok(deep.front[0] > 200 && deep.front[3] > 240); a.equal(deep.out[3], 0);
    const undone = await p.evaluate(async () => { undo(); undo(); await new Promise((r) => setTimeout(r, 600)); return project.assets.some((x) => x.depth); }); a.equal(undone, false);
    await p.setViewportSize({ width: 390, height: 800 }); a.deepEqual(errors, []); console.log('Clips and depth pass.');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
