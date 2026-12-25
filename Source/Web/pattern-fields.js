// SPDX-License-Identifier: MIT
// Looks drawn by a rule rather than by hand: attractors, plates, tilings, packings and pendulums.
// Every picture depends only on the track, the time and the layer, so replay and export match exactly.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Beat = node ? require('./beat-fields.js') : root.PulseBeatFields, voice = () => (node ? require('./vocabulary.js') : root.PulseVocabulary);
  const T = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), fract = (v) => v - Math.floor(v), mix = (a, b, u) => a + (b - a) * u;
  const rnd = (v) => fract(Math.sin(v * 127.1 + 311.7) * 43758.5453), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const kinds = ['attractor', 'truchet', 'chladni', 'packing', 'sunflower', 'harmonograph', 'hyperbolic'];
  const rgb = (hex) => { const v = parseInt(String(hex || '#ffffff').slice(1, 7), 16) || 0; return [v >> 16, (v >> 8) & 255, v & 255]; };

  // A small working picture, shared between frames. Tests without a canvas simply skip it.
  let sheet = null;
  function pixels(g, w, h, W, H, fill) {
    if (typeof document === 'undefined') return;
    sheet ||= document.createElement('canvas');
    if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
    const s = sheet.getContext('2d'), image = s.createImageData(w, h);
    fill(image.data, w, h);
    s.putImageData(image, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(sheet, 0, 0, W, H);
  }

  // Where an attractor sits and how far it spreads, measured every two seconds and eased between, so the camera follows without shaking.
  const frames = new Map();
  function framing(key, at, step) {
    const measure = (n) => {
      const id = key + '/' + n; if (frames.has(id)) return frames.get(id);
      const xs = [], ys = [], next = step(n * 2); let q = [0.1, 0.1];
      for (let i = 0; i < 9000; i++) { q = next(q[0], q[1]); if (i > 60) { xs.push(q[0]); ys.push(q[1]); } }
      xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
      const lo = Math.floor(xs.length * 0.01), hi = xs.length - 1 - lo, box = [(xs[lo] + xs[hi]) / 2, (ys[lo] + ys[hi]) / 2, Math.max(0.6, xs[hi] - xs[lo]), Math.max(0.6, ys[hi] - ys[lo])];
      if (frames.size > 400) frames.clear();
      frames.set(id, box); return box;
    };
    const n = Math.floor(at / 2), u = ease(at / 2 - n), a = measure(n), b = measure(n + 1);
    return a.map((v, i) => mix(v, b[i], u));
  }

  const packs = new Map();
  // Circles thrown into a frame, each as large as its neighbours allow.
  function pack(aspect, seed, density) {
    const key = [aspect.toFixed(3), seed, density.toFixed(2)].join();
    if (packs.has(key)) return packs.get(key);
    const list = [], most = 0.2 - density * 0.07, least = 0.012, tries = 2600;
    for (let i = 0; i < tries && list.length < 260; i++) {
      const x = rnd(i * 2.1 + seed) * aspect, y = rnd(i * 3.7 + seed + 40);
      let r = most * (0.35 + 0.65 * rnd(i + seed * 3));
      for (const c of list) { r = Math.min(r, Math.hypot(c.x - x, c.y - y) - c.r - 0.005); if (r < least) break; }
      if (r >= least) list.push({ x, y, r, k: i });
    }
    if (packs.size > 8) packs.delete(packs.keys().next().value);
    packs.set(key, list);
    return list;
  }

  function paint(g, l, p, time) {
    const frame = l.coverage === 'frame', W = frame ? p.width : l.size * p.width, H = frame ? p.height : W * 0.75, U = Math.min(W, H);
    const calm = 1 - (p.restraint || 0) * 0.75, t = time * (l.flow ?? 1) * (p.motionSpeed || 1) * calm * (l.bypass?.motion ? 0 : 1);
    const song = l.absoluteClock ?? time + (p.audioStart || 0), look = l.substyle === 'angular' ? 1 : l.substyle === 'woven' ? 2 : 0, deaf = l.bypass?.music;
    const A = g.globalAlpha, c = l.color || '#32dfff', d = l.secondColour || c, seed = (l.variant || 0) * 0.013 + 1, density = l.density ?? 0.5, detail = l.detail ?? 0.5, depth = l.depth ?? 0.5;
    const cx = W * (l.perspectiveX ?? 0.5), cy = H * (l.perspectiveY ?? 0.5), last = Beat.recent(p, song, 4, deaf)[0] || { index: 0, age: 4, strength: 0.5 };
    const hit = last.strength * Math.exp(-last.age * 6) * calm, band = (k) => (deaf ? 0.4 : clamp(voice().spectrum(p, song, Math.floor(k) % 16))) * calm;
    const slow = Array.from({ length: 16 }, (_, k) => band(k));
    g.save();
    if (!frame) g.translate(-W / 2, -H / 2);
    g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.lineCap = g.lineJoin = 'round';

    if (l.shape === 'attractor') {
      const scale = Math.min(1, 1000 / W), w = Math.max(16, Math.round(W * scale)), h = Math.max(16, Math.round(H * scale)), a = rgb(c), b = rgb(d);
      pixels(g, w, h, W, H, (out) => {
        const heat = new Float32Array(w * h), tint = new Float32Array(w * h), count = Math.round((90000 + density * 110000) * clamp(w / 800, 0.3, 1.1)), size = Math.min(w, h);
        const put = (x, y, v, s = 1) => { const X = Math.floor(x), Y = Math.floor(y); if (X < 0 || Y < 0 || X >= w || Y >= h) return; const i = Y * w + X; heat[i] += s; tint[i] += v * s; };
        const ox = cx * scale, oy = cy * scale;
        if (look === 2) {
          // Lorenz's butterfly, seen from a slowly turning seat.
          let x = 0.1, y = 0, z = 20; const turn = t * 0.12 + seed, co = Math.cos(turn), si = Math.sin(turn), rho = 28 + slow[2] * 3, k = size * 0.021, dt = 0.0045;
          for (let i = 0; i < count; i++) { const dx = 10 * (y - x), dy = x * (rho - z) - y, dz = x * y - 2.6667 * z; x += dx * dt; y += dy * dt; z += dz * dt; if (i > 200) put(ox + (x * co - y * si) * k, oy - (z - 25) * k, clamp((x + 20) / 40), 0.8); }
        } else {
          const sets = look ? [[1.641, 1.902, 0.316, 1.525], [-2.0, -2.0, -1.2, 2.0], [2.01, -2.53, 1.61, -0.33], [-2.7, -0.09, -0.86, -2.2]] : [[-1.4, 1.6, 1.0, 0.7], [1.7, 1.7, 0.6, 1.2], [-1.7, 1.3, -0.1, -1.21], [1.5, -1.8, 1.6, 0.9]];
          const q = sets[Math.floor(rnd(seed) * sets.length)], drift = (i, t2 = t) => q[i] + Math.sin(t2 * (0.09 + i * 0.023) + i * 2.1 + seed) * (0.09 + detail * 0.1), A1 = drift(0), B1 = drift(1), C1 = drift(2), D1 = drift(3), rule = (a1, b1, c1, d1) => (x, y) => (look ? [Math.sin(a1 * y) - Math.cos(b1 * x), Math.sin(c1 * x) - Math.cos(d1 * y)] : [Math.sin(a1 * y) + c1 * Math.cos(a1 * x), Math.sin(b1 * x) + d1 * Math.cos(b1 * y)]);
          const [mx, my, sx, sy] = framing([look, seed, detail].join(), t, (t2) => rule(drift(0, t2), drift(1, t2), drift(2, t2), drift(3, t2))), ky = Math.min(h * 0.86 / sy, w * 0.8 / sx) * (1 + hit * 0.05), kx = Math.min(ky * 1.5, w * 0.8 / sx);
          let x = 0.1, y = 0.1;
          for (let i = 0; i < count; i++) {
            const X = look ? Math.sin(A1 * y) - Math.cos(B1 * x) : Math.sin(A1 * y) + C1 * Math.cos(A1 * x), Y = look ? Math.sin(C1 * x) - Math.cos(D1 * y) : Math.sin(B1 * x) + D1 * Math.cos(B1 * y), v = clamp(Math.hypot(X - x, Y - y) / 3.2);
            x = X; y = Y; if (look && i % 24 === 0) { x += (rnd(i * 0.013) - 0.5) * 0.9; y += (rnd(i * 0.017 + 3) - 0.5) * 0.9; } if (i > 60 && (!look || i % 24 > 2)) put(ox + (x - mx) * kx, oy + (y - my) * ky, v);
          }
        }
        const top = Math.log(1 + count / (w * h) * 22);
        for (let i = 0; i < heat.length; i++) if (heat[i]) { const n = heat[i], v = tint[i] / n, m = clamp(Math.log(1 + n) / top), white = clamp((m - 0.62) * 1.5) * 0.7, o = i * 4; for (let k = 0; k < 3; k++) out[o + k] = mix(mix(b[k], a[k], v), 255, white); out[o + 3] = 255 * Math.pow(m, 0.75); }
      });
    } else if (l.shape === 'truchet') {
      const cols = Math.round(7 + density * 11), cell = W / cols, rows = Math.ceil(H / cell) + 1, top = (H - rows * cell) / 2, thick = cell * (look === 1 ? 0.2 : 0.3);
      // Each tile turns a quarter on a few beats of its own, one after another across the picture.
      const turned = (id, x, y) => { const every = 3 + Math.floor(rnd(id + 4) * 5), offset = Math.floor(rnd(id + 9) * every), at = last.index - offset, turns = Math.floor(at / every), delay = (x / cols + y / rows) * 0.12, moving = at - turns * every === 0 ? ease((last.age - delay) / 0.24) : 1; return Math.floor(rnd(id) * 2) + turns - 1 + moving; };
      for (const pass of look === 2 ? [0, 1, 2] : [0, 1]) for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const id = x * 7.13 + y * 31.7 + seed, turn = turned(id, x, y), warm = slow[(x + y) % 16];
        g.save(); g.translate((x + 0.5) * cell, top + (y + 0.5) * cell); g.rotate(turn * Math.PI / 2); g.globalAlpha = A;
        const h = cell / 2 + 0.4;
        if (look === 1) {
          if (pass === 0) { g.strokeStyle = d; g.globalAlpha = A * 0.4; g.lineWidth = thick * 2; } else { g.strokeStyle = c; g.globalAlpha = A * (0.7 + 0.3 * warm); g.lineWidth = thick * (0.55 + warm * 0.6); }
          g.lineCap = 'round'; g.beginPath(); g.moveTo(-h, -h); g.lineTo(h, h); g.stroke();
        } else {
          const arc = (s) => { g.beginPath(); s ? g.arc(h, h, h, Math.PI, Math.PI * 1.5) : g.arc(-h, -h, h, 0, Math.PI / 2); g.stroke(); };
          g.lineCap = 'butt';
          for (const s of [0, 1]) {
            if (look === 0) { if (pass === 0) { g.strokeStyle = d; g.globalAlpha = A * 0.45; g.lineWidth = thick * 1.7; } else { g.strokeStyle = c; g.lineWidth = thick * (0.7 + 0.35 * warm); } arc(s); }
            else { for (const k of [-1, 0, 1]) { if (pass !== k + 1) continue; g.strokeStyle = k ? d : c; g.lineWidth = cell * 0.075 * (0.8 + warm * 0.7); g.globalAlpha = A * (k ? 0.65 : 1); g.beginPath(); const r = h + k * cell * 0.16; s ? g.arc(h, h, r, Math.PI, Math.PI * 1.5) : g.arc(-h, -h, r, 0, Math.PI / 2); g.stroke(); } }
          }
        }
        g.restore();
      }
    } else if (l.shape === 'chladni') {
      // Sand on a plate gathers where the plate stands still. The mode changes every two bars and the grains travel to it.
      const every = 8, bar = Math.floor(last.index / every), into = last.index - bar * every, move = into === 0 ? ease(last.age / 0.6) : 1;
      const modes = look === 1 ? [[1, 3], [2, 5], [3, 4], [1, 6], [2, 3], [4, 5], [1, 5]] : [[3, 5], [2, 5], [4, 7], [1, 6], [5, 8], [4, 5], [3, 7], [2, 7], [5, 7], [3, 8]], pick = (n) => modes[Math.floor(rnd(n * 5.3 + seed) * modes.length)];
      const m1 = pick(bar - 1), m2 = pick(bar), half = U * (look === 0 ? 0.46 : 0.47), wide = look === 1 ? Math.max(W, H) / 2 : half;
      const wave = (m, x, y) => { if (look === 2) { const r = Math.hypot(x, y), a = Math.atan2(y, x); return Math.cos(r * Math.PI * (m[1] * 0.55 + 0.6)) * 0.8 + Math.cos(a * (m[0] + 2)) * r * 0.9; } const P = Math.PI / 2; return Math.cos(m[0] * P * (x + 1)) * Math.cos(m[1] * P * (y + 1)) - Math.cos(m[1] * P * (x + 1)) * Math.cos(m[0] * P * (y + 1)); };
      const height = (x, y) => (move >= 1 ? wave(m2, x, y) : mix(wave(m1, x, y), wave(m2, x, y), move));
      if (look === 1) {
        const step = U / Math.round(26 + detail * 26), swing = 0.55 + 0.45 * Math.abs(Math.cos(t * 1.4 + bar)) + hit * 0.25; // Never fully still, so the plate is never blank.
        for (let y = step / 2 + ((H / 2) % step) - step; y < H + step; y += step) for (let x = step / 2 + ((W / 2) % step) - step; x < W + step; x += step) {
          const v = height((x - W / 2) / wide, (y - H / 2) / wide) * swing, r = Math.abs(v) * step * (0.36 + slow[1] * 0.22);
          if (r < step * 0.03) continue; g.globalAlpha = A * (0.45 + 0.55 * clamp(Math.abs(v))); g.fillStyle = v > 0 ? c : d; g.beginPath(); g.arc(x, y, r, 0, T); g.fill();
        }
      } else {
        if (look === 0) { g.globalAlpha = A * 0.13; g.fillStyle = d; g.fillRect(cx - half * 1.03, cy - half * 1.03, half * 2.06, half * 2.06); g.globalAlpha = A * 0.7; g.strokeStyle = d; g.lineWidth = U * 0.004; g.strokeRect(cx - half * 1.03, cy - half * 1.03, half * 2.06, half * 2.06); }
        else { g.globalAlpha = A * 0.13; g.fillStyle = d; g.beginPath(); g.arc(cx, cy, half * 1.03, 0, T); g.fill(); g.globalAlpha = A * 0.7; g.strokeStyle = d; g.lineWidth = U * 0.004; g.stroke(); }
        const grains = Math.round(9000 + density * 14000), e = 0.004, shake = 0.012 + hit * 0.05 + (1 - move) * 0.05, dot = Math.max(0.8, U * 0.0042);
        for (const colour of [c, d]) {
          g.fillStyle = colour; g.globalAlpha = A * (colour === c ? 0.9 : 0.75); g.beginPath();
          for (let i = colour === c ? 0 : 3; i < grains; i += colour === c ? 1 : 4) {
            if (colour === c && i % 4 === 3) continue;
            let x = rnd(i * 1.3 + seed) * 2 - 1, y = rnd(i * 2.9 + seed + 7) * 2 - 1;
            if (look === 2) { const r = Math.sqrt((x + 1) / 2), a = (y + 1) * Math.PI; x = Math.cos(a) * r; y = Math.sin(a) * r; }
            for (let k = 0; k < 3; k++) { const v = height(x, y), gx = (height(x + e, y) - v) / e, gy = (height(x, y + e) - v) / e, s = Math.min(0.16, Math.abs(v) / (Math.hypot(gx, gy) + 0.4)) * Math.sign(v) / (Math.hypot(gx, gy) + 1e-6); x -= gx * s; y -= gy * s; }
            x += (rnd(i * 4.7 + last.index) - 0.5) * shake; y += (rnd(i * 6.1 + last.index) - 0.5) * shake;
            if (look === 2 ? x * x + y * y > 1 : Math.abs(x) > 1 || Math.abs(y) > 1) continue;
            g.rect(cx + x * half - dot / 2, cy + y * half - dot / 2, dot, dot);
          }
          g.fill();
        }
      }
    } else if (l.shape === 'packing') {
      const list = pack(W / H, Math.floor(seed * 100), density);
      for (const o of list) {
        const level = slow[o.k % 16], beat = (o.k + last.index) % 4 === 0 ? hit : 0, r = o.r * H * clamp(0.72 + 0.28 * ease(level * 1.3) + beat * 0.12, 0, 1), x = o.x * H, y = o.y * H + Math.sin(t * 0.5 + o.k) * o.r * H * 0.03, main = o.k % 3 ? c : d, other = o.k % 3 ? d : c;
        g.globalAlpha = A;
        if (look === 0) { g.fillStyle = main; g.globalAlpha = A * (0.6 + 0.4 * level); g.beginPath(); g.arc(x, y, r, 0, T); g.fill(); if (r > U * 0.03) { g.fillStyle = other; g.globalAlpha = A * 0.9; g.beginPath(); g.arc(x + Math.cos(t * 0.6 + o.k) * r * 0.32, y + Math.sin(t * 0.6 + o.k) * r * 0.32, r * (0.3 + beat * 0.2), 0, T); g.fill(); } }
        else if (look === 1) { const rings = Math.max(1, Math.round(r / (U * (0.013 + (1 - detail) * 0.012)))), gap = r / rings; for (let k = 0; k < rings; k++) { g.strokeStyle = k % 2 ? other : main; g.lineWidth = gap * 0.55; g.globalAlpha = A * (0.5 + 0.5 * fract(k / rings - t * 0.25 + o.k * 0.1)); g.beginPath(); g.arc(x, y, r - gap * (k + 0.4), 0, T); g.stroke(); } }
        else { const slices = 4 + (o.k % 3) * 2, turn = t * (o.k % 2 ? 0.35 : -0.35) + ease(last.age / 0.3) * Math.PI / slices + last.index * Math.PI / slices; for (let k = 0; k < slices; k++) { g.fillStyle = k % 2 ? other : main; g.globalAlpha = A * (k % 2 ? 0.35 : 0.95); g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, turn + k / slices * T, turn + (k + 1) / slices * T); g.closePath(); g.fill(); } }
      }
    } else if (l.shape === 'sunflower') {
      const n = Math.round(420 + density * 780), reach = (look === 2 ? Math.hypot(W, H) * 0.56 : U * 0.49), golden = T * (1 - 1 / 1.6180339887), angle = golden + (look === 0 ? 0 : Math.sin(t * 0.11 + seed) * (look === 1 ? 0.0035 : 0.011)), pulses = Beat.recent(p, song, 1.8, deaf);
      for (let i = n; i > 0; i--) {
        const u = Math.sqrt(i / n), a = i * angle + t * (look === 2 ? 0.16 * (1.4 - u) : 0.06) + seed, r = u * reach, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; let lift = 0;
        for (const b of pulses) { const at = b.age / 1.4, far = (u - at * 1.15) / 0.13; lift += Math.exp(-far * far) * b.strength * (1 - at * 0.6); }
        lift = clamp(lift) * calm; const spacing = reach / Math.sqrt(n), size = spacing * (0.42 + 0.3 * u + lift * 0.75 + slow[Math.floor(u * 15)] * 0.22);
        g.fillStyle = (i % 13 < 5) !== lift > 0.55 ? c : d; g.globalAlpha = A * clamp(0.55 + 0.35 * u + lift * 0.5) * (look === 2 ? 1 - u * 0.35 : 1);
        if (look === 1) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(size * 0.5, 0, size * (1.3 + u), size * 0.62, 0, 0, T); g.fill(); g.restore(); }
        else { g.beginPath(); g.arc(x, y, size * (look === 2 ? 0.62 : 0.9), 0, T); g.fill(); }
      }
    } else if (l.shape === 'harmonograph') {
      const ratios = [[2, 3], [3, 4], [1, 2], [3, 5], [4, 5], [2, 5]], [fx, fy] = ratios[Math.floor(rnd(seed + 2) * ratios.length)], off = 0.004 + rnd(seed) * 0.012, turns = 16 + detail * 34, points = Math.round(turns * 96), damp = look === 1 ? 0.75 : 1.35, passes = look === 2 ? 4 : 2;
      for (let pass = 0; pass < passes; pass++) {
        const shift = pass * (look === 2 ? 0.16 : 0.07), size = 0.41 + hit * 0.03, wide = Math.min(W * 0.95, U * 1.5) * size, tall = U * size; let from = null;
        g.strokeStyle = pass % 2 ? d : c; g.lineWidth = Math.max(0.6, U * (look === 1 ? 0.0026 : 0.0017) * (1 + slow[pass * 4] * 0.9)); const parts = 12;
        // Drawn in stretches so the line can fade as the pendulum settles.
        for (let k = 0; k < parts; k++) {
          g.globalAlpha = A * (0.95 - (k / parts) * 0.55); g.beginPath(); if (from) g.moveTo(...from);
          for (let i = Math.floor(k * points / parts); i <= Math.floor((k + 1) * points / parts); i++) {
            const u = i / points, s = u * turns * T, fade = Math.exp(-u * damp * 1.6), phase = t * 0.17 + shift + seed; let x, y;
            if (look === 1) { x = Math.cos(s * fx / 2 + phase) * 0.62 + Math.cos(s * (fy / 2 + off) - phase * 1.3) * 0.38; y = Math.sin(s * fx / 2 + phase) * 0.62 - Math.sin(s * (fy / 2 + off) - phase * 1.3) * 0.38; }
            else { x = Math.sin(s * fx / 2 + phase) * 0.72 + Math.sin(s * (fx / 2 + off) + phase * 2) * 0.28; y = Math.sin(s * (fy / 2 + off) + phase * 0.6) * 0.72 + Math.sin(s * fy / 2 + 1.1) * 0.28; }
            const q = [cx + x * fade * wide, cy + y * fade * tall]; !from ? g.moveTo(...q) : g.lineTo(...q); from = q;
          }
          g.stroke();
        }
      }
    } else if (l.shape === 'hyperbolic') {
      const scale = Math.min(1, 1000 / Math.max(W, H)), w = Math.max(16, Math.round(W * scale)), h = Math.max(16, Math.round(H * scale)), a = rgb(c), b = rgb(d), [P, Q] = look === 0 ? [6, 4] : look === 1 ? [7, 3] : [5, 4];
      const sq = Math.cos(Math.PI / Q), sp = Math.sin(Math.PI / P), under = Math.sqrt(sq * sq - sp * sp), at = sq / under, r2 = (sp / under) ** 2, edge = Math.PI / P, spin = t * 0.07 + seed, travel = t * 0.13, mx = Math.cos(travel) * 0.42, my = Math.sin(travel * 0.8) * 0.42, U2 = Math.min(w, h) * 0.485, ox = cx * scale, oy = cy * scale, co = Math.cos(spin), si = Math.sin(spin), line = 0.014 + slow[1] * 0.012 + hit * 0.02;
      pixels(g, w, h, W, H, (out) => {
        const normal = [Math.sin(edge), -Math.cos(edge)];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          let X = (x + 0.5 - ox) / U2, Y = (y + 0.5 - oy) / U2, R = X * X + Y * Y, cover = 1;
          if (look === 2) { // The same tiling unrolled into an endless strip: tanh takes the frame into the disc.
            const u = X * 1.15 + t * 0.12, v = clamp(Y * 0.98, -0.99, 0.99) * Math.PI / 4, e2 = Math.exp(2 * (u % 40)), co2 = Math.cos(2 * v), si2 = Math.sin(2 * v), den = e2 * e2 + 2 * e2 * co2 + 1; X = (e2 * e2 - 1) / den; Y = 2 * e2 * si2 / den; R = X * X + Y * Y; if (Math.abs((y + 0.5 - oy) / U2) > 1.01) cover = 0;
          } else { if (R >= 1) continue; cover = clamp((1 - Math.sqrt(R)) * U2 * 0.8); const nx = X * co - Y * si, ny = X * si + Y * co; // Glide across the hyperbolic plane.
            const dx = 1 + mx * nx + my * ny, dy = mx * ny - my * nx, qx = nx + mx, qy = ny + my, dd = dx * dx + dy * dy; X = (qx * dx + qy * dy) / dd; Y = (qy * dx - qx * dy) / dd; }
          if (!cover) continue;
          let flips = 0, rings = 0;
          for (let k = 0; k < 40; k++) {
            if (Y < 0) { Y = -Y; flips++; }
            const s = X * normal[0] + Y * normal[1]; if (s < 0) { X -= 2 * s * normal[0]; Y -= 2 * s * normal[1]; flips++; continue; }
            const ex = X - at, m = ex * ex + Y * Y; if (m < r2) { const f = r2 / m; X = at + ex * f; Y *= f; flips++; rings++; continue; }
            break;
          }
          const o = (y * w + x) * 4, shade = 1 / Math.max(0.02, 1 - X * X - Y * Y), toEdge = Math.abs(Math.sqrt((X - at) ** 2 + Y * Y) - Math.sqrt(r2)) * shade, mid = Math.hypot(X, Y); let colour, alpha;
          if (look === 0) { colour = flips & 1 ? a : b; alpha = flips & 1 ? 1 : 0.55; if (toEdge < line) { colour = [255, 255, 255]; alpha = 0.75; } }
          else if (look === 1) { const petal = mid < 0.19 * (0.75 + 0.25 * Math.cos(Math.atan2(Y, X) * P)) * (1 + hit * 0.3); colour = petal ? b : a; alpha = petal ? 1 : toEdge < line * 1.6 ? 1 : 0.12 + 0.25 * slow[(rings * 3) % 16]; }
          else { colour = rings & 1 ? a : b; alpha = toEdge < line * 1.4 ? 1 : (flips & 1 ? 0.85 : 0.35); }
          out[o] = colour[0]; out[o + 1] = colour[1]; out[o + 2] = colour[2]; out[o + 3] = 255 * alpha * cover;
        }
      });
    }
    g.restore();
  }
  const api = { paint, kinds };
  if (node) module.exports = api; else root.PulsePatternFields = api;
})(typeof window !== 'undefined' ? window : globalThis);
