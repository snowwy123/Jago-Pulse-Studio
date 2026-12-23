// SPDX-License-Identifier: MIT
// Imported pictures that move with the music. The picture itself is never changed, and every frame repeats exactly.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Beat = node ? require('./beat-fields.js') : root.PulseBeatFields, Analysis = node ? require('./analysis.js') : root.PulseAnalysis;
  const T = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, Number(v) || 0)), fract = (v) => v - Math.floor(v);
  const rnd = (v) => fract(Math.sin(v * 127.1 + 311.7) * 43758.5453);
  const kinds = { none: 'Stay still', zoom: 'Beat zoom', split: 'Colour split', liquid: 'Liquid', glitch: 'Glitch', cuts: 'Equaliser cuts', tiles: 'Tile flip', scatter: 'Scatter', shatter: 'Shatter', smear: 'Smear', tape: 'Old tape', dots: 'Living dots', mirror: 'Kaleidoscope', tunnel: 'Endless tunnel', duo: 'Two colours', soft: 'Soft backdrop' };
  function normalise(v) {
    if (!v || typeof v !== 'object' || !Object.hasOwn(kinds, v.kind) || v.kind === 'none') return undefined;
    return { kind: v.kind, amount: clamp(v.amount ?? 0.6), seed: Math.floor(clamp(v.seed, 0, 99999)) };
  }
  const spare = {};
  function sheet(name, w, h) {
    let c = spare[name];
    if (!c) c = spare[name] = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h);
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    const g = c.getContext('2d', name === 'read' ? { willReadFrequently: true } : undefined);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, w, h);
    return g;
  }
  function signals(p, l, song) {
    const quiet = l.bypass?.music, calm = 1 - (p.restraint || 0) * 0.85, b = (quiet ? null : Beat.recent(p, song, 3)[0]) || { index: 0, age: 3, strength: 0 }, read = (band, idle) => (quiet ? 0 : p.analysis?.[band]?.length ? Analysis.intensity(p.analysis, song, band) : idle);
    const hit = b.strength * Math.exp(-b.age * 6) * calm;
    return { beat: b, hit, bass: read('bass', hit * 0.8) * calm, high: read('treble', 0.2) * calm, energy: read('energy', 0.4), band: (i) => (quiet ? 0 : !p.analysis?.spectrum ? hit * (0.4 + 0.6 * rnd(i + b.index)) : (p.analysis.spectrum[Math.min(p.analysis.spectrum.length - 1, Math.max(0, Math.floor(song / p.analysis.step)))] || [])[i % 16] || 0) * calm };
  }

  // Returns a canvas to draw in place of the picture, already cropped to the shape of its box when the picture fills it.
  function apply(im, l, p, song, boxW, boxH) {
    const fx = normalise(l.pictureFx);
    if (!fx || !(im.width > 0) || !(im.height > 0) || !(boxW > 1) || !(boxH > 1)) return im;
    const cover = l.fit === 'cover', wide = cover ? Math.min(im.width, (im.height * boxW) / boxH) : im.width, high = cover ? Math.min(im.height, (im.width * boxH) / boxW) : im.height;
    const shown = cover ? boxW : Math.min(boxW, (boxH * im.width) / im.height), W = Math.max(2, Math.round(Math.min(shown, 1920))), H = Math.max(2, Math.round((W * high) / wide));
    const base = sheet('base', W, H), k = fx.amount, s = signals(p, l, song), t = l.bypass?.motion ? 0 : song * (p.motionSpeed || 1) * (1 - (p.restraint || 0) * 0.75), U = Math.min(W, H), n = s.beat.index + fx.seed;
    base.imageSmoothingQuality = 'high';
    base.drawImage(im, (im.width - wide) / 2, (im.height - high) / 2, wide, high, 0, 0, W, H);
    const src = base.canvas, g = sheet('out', W, H);
    const zoomed = (q, z, turn = 0, x = 0, y = 0) => { q.save(); q.translate(W / 2 + x, H / 2 + y); q.rotate(turn); q.scale(z, z); q.drawImage(src, -W / 2, -H / 2); q.restore(); };
    const glow = (alpha) => { if (alpha < 0.02) return; const w = Math.max(1, W >> 3), h = Math.max(1, H >> 3), q = sheet('glow', w, h); q.filter = 'blur(' + Math.max(1, w * 0.03).toFixed(1) + 'px)'; q.drawImage(g.canvas, 0, 0, w, h); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(alpha); g.drawImage(q.canvas, 0, 0, W, H); g.restore(); };
    const kind = fx.kind;
    if (kind === 'zoom') {
      zoomed(g, 1.04 + k * (0.05 * (0.5 + 0.5 * Math.sin(t * 0.35)) + 0.17 * s.hit + 0.05 * s.bass), k * 0.03 * Math.sin(t * 0.5) + k * 0.035 * s.hit * (n % 2 ? 1 : -1));
      glow(k * s.hit * 0.75);
    } else if (kind === 'split') {
      const far = W * 0.045 * k * (0.12 + s.hit + s.high * 0.35), a = n * 2.4 + t * 0.2, z = 1.03 + k * 0.06 * s.hit;
      [['#ff0000', 1], ['#00ff00', 0], ['#0000ff', -1]].forEach(([tint, way]) => { const q = sheet('tint', W, H); zoomed(q, z, 0, Math.cos(a) * far * way, Math.sin(a) * far * way * 0.6); q.globalCompositeOperation = 'multiply'; q.fillStyle = tint; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'destination-in'; zoomed(q, z, 0, Math.cos(a) * far * way, Math.sin(a) * far * way * 0.6); g.globalCompositeOperation = 'lighter'; g.drawImage(q.canvas, 0, 0); });
      g.globalCompositeOperation = 'source-over';
    } else if (kind === 'liquid') {
      const q = sheet('tint', W, H), far = U * 0.05 * k * (0.3 + s.bass * 1.1 + s.hit * 0.5), step = Math.max(1, Math.round(H / 360)), z = 1 + (far * 2.2) / W;
      for (let y = 0; y < H; y += step) { const d = Math.sin((y / H) * 9 + t * 1.7) * far + Math.sin((y / H) * 23 - t * 2.3) * far * 0.35; q.drawImage(src, 0, y, W, step, (W - W * z) / 2 + d, y, W * z, step); }
      const zy = 1 + (far * 2.2) / H, across = Math.max(1, Math.round(W / 480));
      for (let x = 0; x < W; x += across) { const d = Math.sin((x / W) * 11 - t * 1.4) * far + Math.sin((x / W) * 27 + t * 2) * far * 0.3; g.drawImage(q.canvas, x, 0, across, H, x, (H - H * zy) / 2 + d, across, H * zy); }
    } else if (kind === 'glitch') {
      zoomed(g, 1.02 + 0.05 * k * s.hit);
      const live = clamp(s.hit * 1.4 + s.high * 0.15), frame = Math.floor(s.beat.age * 16), tear = Math.round((3 + 13 * k) * live);
      for (let i = 0; i < tear; i++) { const id = n * 31 + frame * 7 + i, y = rnd(id) * H, h = H * (0.012 + 0.11 * rnd(id + 0.3) ** 2), d = (rnd(id + 0.6) - 0.5) * W * 0.5 * k * live; g.drawImage(src, 0, y, W, h, d, y, W, h); if (i % 3 === 0) { g.save(); g.globalCompositeOperation = i % 2 ? 'difference' : 'screen'; g.globalAlpha = 0.55; g.fillStyle = i % 2 ? '#00e5ff' : '#ff2b6a'; g.fillRect(Math.max(0, d), y, W, h * 0.6); g.restore(); } }
      if (rnd(n * 3.1) > 0.6 && live > 0.35) { const w = W * 0.3, h = H * 0.3, x = rnd(n) * (W - w), y = rnd(n + 5) * (H - h), cell = Math.max(4, U * 0.05); for (let yy = 0; yy < h; yy += cell) for (let xx = 0; xx < w; xx += cell) g.drawImage(src, clamp(x + xx, 0, W - 2), clamp(y + yy, 0, H - 2), 2, 2, x + xx, y + yy, cell + 1, cell + 1); }
    } else if (kind === 'cuts') {
      const strips = 24, w = W / strips; g.save(); g.globalAlpha = 0.3; g.drawImage(src, 0, 0); g.restore();
      for (let i = 0; i < strips; i++) { const v = s.band(Math.floor(Math.abs(i - (strips - 1) / 2) * 1.3)), lift = (i % 2 ? 1 : -1) * H * 0.3 * k * v, z = 1 + 0.12 * k * v; g.drawImage(src, i * w, (H - H / z) / 2, w, H / z, i * w, lift, w + 0.6, H); }
    } else if (kind === 'tiles' || kind === 'scatter') {
      const scatter = kind === 'scatter', cols = scatter ? 34 : 12, c = W / cols, rows = Math.ceil(H / c), age = s.beat.age, push = clamp(s.hit * 1.1) * k;
      if (!scatter) { g.save(); g.globalAlpha = 0.35; zoomed(g, 1.25); g.restore(); }
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const id = q + r * 71, x = (q + 0.5) * c, y = (r + 0.5) * c, hh = Math.min(c, H - r * c); if (hh <= 0) continue;
        let sx = 1, sy = 1, dx = 0, dy = 0, turn = 0;
        if (scatter) { const ax = x - W / 2, ay = y - H / 2, d = Math.hypot(ax, ay) || 1, far = push * U * (0.05 + 0.32 * rnd(id + n * 13)); dx = (ax / d) * far; dy = (ay / d) * far; turn = push * (rnd(id + n) - 0.5) * 2.5; sx = sy = 1 - push * 0.55 * rnd(id + 3); }
        else if (rnd(id * 1.7 + n * 5.3) < 0.18 + 0.5 * k) { const wait = rnd(id + n) * 0.16, u = clamp((age - wait) / 0.34); sx = Math.abs(Math.cos(u * Math.PI)); sx = s.beat.strength ? Math.max(0.02, sx) : 1; }
        g.save(); g.translate(x + dx, y + dy + (hh - c) / 2); if (turn) g.rotate(turn); g.scale(sx, sy); g.drawImage(src, q * c, r * c, c, hh, -c / 2, -hh / 2, c + 0.6, hh + 0.6); g.restore();
      }
    } else if (kind === 'shatter') {
      // Triangles over the whole picture, thrown out and turned by each beat.
      const cols = 9, rows = Math.max(3, Math.round((cols * H) / W)), at = (q, r) => { const id = q + r * 53 + fx.seed, edge = q <= 0 || q >= cols || r <= 0 || r >= rows; return [(q / cols) * W + (edge ? 0 : (rnd(id) - 0.5) * (W / cols) * 0.85), (r / rows) * H + (edge ? 0 : (rnd(id + 7) - 0.5) * (H / rows) * 0.85)]; };
      g.save(); g.globalAlpha = 0.4; zoomed(g, 1.12); g.restore();
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) for (const half of [0, 1]) {
        const pts = half ? [at(q + 1, r), at(q + 1, r + 1), at(q, r + 1)] : [at(q, r), at(q + 1, r), at(q, r + 1)], mx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, my = (pts[0][1] + pts[1][1] + pts[2][1]) / 3, id = q * 2 + half + r * 91 + n * 17, push = s.hit * k, far = push * U * (0.03 + 0.2 * rnd(id)), d = Math.hypot(mx - W / 2, my - H / 2) || 1;
        g.save(); g.translate(mx + ((mx - W / 2) / d) * far, my + ((my - H / 2) / d) * far); g.rotate(push * (rnd(id + 2) - 0.5) * 1.3); g.scale(1 + push * 0.12, 1 + push * 0.12); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x - mx, y - my) : g.moveTo(x - mx, y - my))); g.closePath(); g.clip(); g.drawImage(src, -mx, -my); g.restore();
      }
    } else if (kind === 'smear') {
      // One side of the picture is pulled out into streaks; the edge jumps with the music.
      zoomed(g, 1.02); const edge = W * clamp(0.62 + 0.18 * Math.sin(t * 0.4) - 0.42 * k * (s.hit * 0.8 + s.bass * 0.3), 0.08, 0.95), step = Math.max(1, Math.round(H / 240));
      for (let y = 0; y < H; y += step) { const x = clamp(edge + (rnd(Math.floor(y / (step * 6)) + fx.seed) - 0.5) * W * 0.1 * (0.4 + s.high) + Math.sin(y * 0.02 + t) * W * 0.02, 1, W - 2); g.drawImage(src, x, y, 1, step, x, y, W - x, step); }
    } else if (kind === 'tape') {
      const far = W * 0.008 * (1 + 3 * k * s.hit), step = Math.max(2, Math.round(H / 180)), roll = fract(t * 0.13) * H;
      for (let y = 0; y < H; y += step) { const near = Math.exp(-(((y - roll) / (H * 0.05)) ** 2)), d = (rnd(y + Math.floor(t * 12)) - 0.5) * far * (0.5 + near * 14 * k) + Math.sin(y * 0.04 + t * 3) * far * 0.3; g.drawImage(src, 0, y, W, step, d - W * 0.01, y, W * 1.02, step); }
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.28 * k; g.drawImage(g.canvas, far * 2.2, 0); g.restore(); g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#000'; g.globalAlpha = 0.24; for (let y = 0; y < H; y += Math.max(3, H / 180)) g.fillRect(0, y, W, Math.max(1, H / 420)); g.globalAlpha = 0.16 + 0.3 * k * s.hit; g.fillStyle = '#fff'; g.fillRect(0, roll, W, H * 0.012); g.restore();
    } else if (kind === 'dots') {
      const cols = Math.round(84 - k * 36), rows = Math.max(1, Math.round((cols * H) / W)), small = sheet('read', cols, rows), c = W / cols; small.drawImage(src, 0, 0, cols, rows);
      const px = small.getImageData(0, 0, cols, rows).data;
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const i = (q + r * cols) * 4; if (px[i + 3] < 16) continue; const light = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255, away = Math.hypot(q / cols - 0.5, ((r / rows - 0.5) * H) / W), wave = 0.5 + 0.5 * Math.sin(away * 22 - t * 4), rad = c * (0.16 + 0.42 * light) * (0.78 + 0.5 * s.hit * k + 0.4 * s.bass * wave * k); g.fillStyle = 'rgba(' + px[i] + ',' + px[i + 1] + ',' + px[i + 2] + ',' + px[i + 3] / 255 + ')'; g.beginPath(); g.arc((q + 0.5) * c, (r + 0.5) * c, rad, 0, T); g.fill(); }
      glow(0.18 + 0.4 * s.hit * k);
    } else if (kind === 'mirror') {
      const wedges = 6 + 2 * Math.round(k * 4), a = T / wedges, R = Math.hypot(W, H) / 2 + 2, z = 1.15 + 0.3 * k * s.hit + 0.1 * Math.sin(t * 0.2), ox = Math.sin(t * 0.16 + fx.seed) * W * 0.18, oy = Math.cos(t * 0.13 + fx.seed) * H * 0.18, fit = Math.max(1, (R * 2) / U) * 0.75;
      g.translate(W / 2, H / 2); g.rotate(t * 0.05);
      for (let i = 0; i < wedges; i++) { g.save(); g.rotate(i * a); if (i % 2) { g.scale(1, -1); } g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, -a / 2 - 0.003, a / 2 + 0.003); g.closePath(); g.clip(); g.rotate(t * 0.07); const m = z * fit * 0.34; g.scale(m, m); g.translate(ox * 2, oy * 2); for (let yy = -2; yy < 3; yy++) for (let xx = -2; xx < 3; xx++) { g.save(); g.translate(xx * W, yy * H); g.scale(xx % 2 ? -1 : 1, yy % 2 ? -1 : 1); g.drawImage(src, -W / 2 - 0.5, -H / 2 - 0.5, W + 1, H + 1); g.restore(); } g.restore(); }
    } else if (kind === 'tunnel') {
      const copies = 9, turn = 0.09 * k; zoomed(g, 1.05);
      const list = Array.from({ length: copies }, (_, i) => fract(i / copies + t * 0.09)).sort((a, b) => b - a);
      for (const u of list) { const z = Math.pow(0.03, 1 - u) * 1.75 * (1 + 0.16 * k * s.hit * (1 - u)); g.save(); g.translate(W / 2, H / 2); g.rotate((1 - u) * turn * 9 * Math.sin(t * 0.15)); g.globalAlpha = clamp(u * 9); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = U * 0.05 * z; g.drawImage(src, (-W / 2) * z, (-H / 2) * z, W * z, H * z); g.restore(); }
    } else if (kind === 'duo') {
      const lum = (c) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11, two = [l.color || '#2b1a5c', l.secondColour || '#f2b12c'].sort((a, b) => lum(a) - lum(b)), shade = 0.42, dark = '#' + [1, 3, 5].map((i) => Math.round(parseInt(two[0].slice(i, i + 2), 16) * shade).toString(16).padStart(2, '0')).join(''), pale = two[1];
      g.filter = 'grayscale(1) contrast(' + (1.15 + 0.5 * k * s.hit).toFixed(2) + ')'; zoomed(g, 1.02 + 0.06 * k * s.hit); g.filter = 'none';
      g.globalCompositeOperation = 'multiply'; g.fillStyle = pale; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; g.fillStyle = dark; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-in'; zoomed(g, 1.02 + 0.06 * k * s.hit); g.globalCompositeOperation = 'source-over';
    } else if (kind === 'soft') {
      const w = Math.max(1, W >> 3), h = Math.max(1, H >> 3), q = sheet('glow', w, h); q.filter = 'blur(' + Math.max(1, w * 0.05).toFixed(1) + 'px)'; q.drawImage(src, -w * 0.12, -h * 0.12, w * 1.24, h * 1.24);
      g.drawImage(q.canvas, 0, 0, W, H); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = clamp(0.55 - 0.3 * s.hit * k); g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
    }
    return g.canvas;
  }

  const orders = [['zoom', 'liquid', 'cuts', 'split', 'tiles', 'tunnel'], ['zoom', 'glitch', 'dots', 'shatter', 'mirror', 'duo'], ['liquid', 'smear', 'split', 'mirror', 'scatter', 'zoom'], ['tape', 'zoom', 'tunnel', 'glitch', 'shatter', 'duo']];
  const number = (text) => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  // Scenes that carry the given pictures. Cuts follow the track when it has a beat to follow.
  function scenes(p, pictures, seed, make, colours) {
    const total = p.duration || 12, found = p.analysis?.beats?.length && p.musicCuts !== false ? Analysis.cuts({ ...p, seed: String(seed) }) : null, h = number(seed);
    const count = Math.max(1, Math.min(24, Math.round(total / 4))), lengths = found || Array.from({ length: count }, () => total / count), order = orders[h % orders.length];
    return lengths.map((duration, i) => {
      const pic = pictures[(i + (h >>> 5)) % pictures.length], kind = order[i % order.length], ratio = pic.width / pic.height / (p.width / p.height), odd = ratio < 0.62 || ratio > 1.7 || pic.clear, id = 'picture-' + i + '-' + h.toString(36);
      const base = { assetId: pic.id, x: 0.5, y: 0.5, w: 1, h: 1, size: 1 / 3, motion: 'still', react: 'none', color: colours[0], secondColour: colours[1] };
      const layers = [];
      if (odd && !pic.clear) layers.push(make(id + '-back', 'image', { ...base, name: 'Soft backdrop', fit: 'cover', pictureFx: { kind: 'soft', amount: 0.6, seed: 0 } }));
      layers.push(make(id + '-art', 'image', { ...base, name: pic.name.slice(0, 80), fit: odd ? 'contain' : 'cover', w: odd ? 0.9 : 1, h: odd ? 0.9 : 1, pictureFx: { kind: odd && ['mirror', 'tunnel'].includes(kind) ? 'zoom' : kind, amount: 0.65, seed: (h + i * 77) % 9999 } }));
      return { id, name: kinds[layers.at(-1).pictureFx.kind], duration, background: colours[2], recipe: '', layers };
    });
  }
  const api = { kinds, normalise, apply, scenes };
  if (node) module.exports = api;
  else root.PulsePicture = api;
})(typeof window !== 'undefined' ? window : globalThis);
