// SPDX-License-Identifier: MIT
// Third drawings: looks that were too plain, or too like their neighbours, each given a picture of its own.
// Used only by films that carry Visual strength, so films saved before it draw exactly as they did.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Beat = node ? require('./beat-fields.js') : root.PulseBeatFields, voice = () => (node ? require('./vocabulary.js') : root.PulseVocabulary);
  const T = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), fract = (v) => v - Math.floor(v), mix = (a, b, u) => a + (b - a) * u, ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const rnd = (v) => fract(Math.sin(v * 127.1 + 311.7) * 43758.5453), rgb = (hex) => { const v = parseInt(String(hex || '#ffffff').slice(1, 7), 16) || 0; return [v >> 16, (v >> 8) & 255, v & 255]; };
  const tint = (a, b, u, light = 0) => { const x = rgb(a), y = rgb(b); return 'rgb(' + x.map((v, i) => { const m = mix(v, y[i], u); return Math.round(light > 0 ? mix(m, 255, light) : m * (1 + light)); }).join(',') + ')'; };
  // Which looks of each family are drawn here: 0 round, 1 angular, 2 woven.
  const table = { aurora: [0, 1, 2], leaks: [0, 1, 2], haze: [0, 1, 2], bokeh: [0], trails: [1], filaments: [1, 2], spectrum: [0, 1, 2], contours: [0, 1, 2], horizon: [0, 1], scope: [1], curl: [0, 1, 2], spirals: [0, 2], motifs: [2], helix: [0, 1], corridor: [0, 1, 2], waves: [1], radial: [2], moire: [1, 2] };
  const lookOf = (l) => (l.substyle === 'angular' ? 1 : l.substyle === 'woven' ? 2 : 0), canPaint = () => typeof document !== 'undefined' || typeof OffscreenCanvas !== 'undefined';
  const pixelled = ['aurora', 'leaks', 'haze'], wants = (l, p) => p.presence > 0 && Boolean(l.family) && Boolean(table[l.shape]?.includes(lookOf(l))) && (canPaint() || !pixelled.includes(l.shape));

  const grid = Float32Array.from({ length: 65536 }, (_, i) => rnd(i * 0.731 + 5));
  function noise(x, y) { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const at = (a, b) => grid[((b & 255) << 8) | (a & 255)]; return mix(mix(at(xi, yi), at(xi + 1, yi), u), mix(at(xi, yi + 1), at(xi + 1, yi + 1), u), v); }
  const cloud = (x, y, n = 4) => { let sum = 0, a = 0.5, all = 0; for (let i = 0; i < n; i++) { sum += noise(x, y) * a; all += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; } return sum / all; };
  // Soft pictures are worked out small and enlarged, which is both quicker and softer.
  let sheet = null;
  function soft(g, W, H, w, h, paint) {
    if (!sheet) sheet = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
    if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
    const q = sheet.getContext('2d'), image = q.createImageData(w, h), light = new Float32Array(w * h * 3); paint(light, w, h);
    for (let i = 0, j = 0; j < light.length; i += 4, j += 3) { const r = light[j], gr = light[j + 1], b = light[j + 2], m = Math.max(r, gr, b), a = 1 - Math.exp(-m * 1.35); if (m <= 0.0005) continue; const white = Math.pow(a, 6) * 0.55, dither = rnd(j * 0.37) - 0.5; image.data[i] = 255 * mix(r / m, 1, white); image.data[i + 1] = 255 * mix(gr / m, 1, white); image.data[i + 2] = 255 * mix(b / m, 1, white); image.data[i + 3] = a * 255 + dither; }
    q.putImageData(image, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(sheet, 0, 0, w, h, 0, 0, W, H);
  }
  const lines = (g, field, cols, rows, step, level) => {
    g.beginPath(); const cut = (a, b) => (level - a) / (b - a);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * (cols + 1) + x, a = field[i], b = field[i + 1], c = field[i + cols + 2], d = field[i + cols + 1], p = []; if (a < level !== b < level) p.push([x + cut(a, b), y]); if (b < level !== c < level) p.push([x + 1, y + cut(b, c)]); if (d < level !== c < level) p.push([x + cut(d, c), y + 1]); if (a < level !== d < level) p.push([x, y + cut(a, d)]); for (let k = 0; k + 1 < p.length; k += 2) { g.moveTo(p[k][0] * step, p[k][1] * step); g.lineTo(p[k + 1][0] * step, p[k + 1][1] * step); } }
  };

  function draw(g, l, p, time, response) {
    const frame = l.coverage === 'frame', W = frame ? p.width : l.size * p.width, H = frame ? p.height : W * 0.75, U = Math.min(W, H), A = g.globalAlpha;
    const c = l.color || '#62caba', d = l.secondColour || '#edb66b', look = lookOf(l), seed = (l.variant || 0) * 0.013 + 3;
    const deaf = l.react === 'none' || l.bypass?.music, calm = 1 - (p.restraint || 0) * 0.75, t = (l.bypass?.motion ? 0 : time) * (l.flow ?? 1) * (p.motionSpeed || 1) * calm;
    const song = l.absoluteClock ?? time + (p.audioStart || 0), density = l.density ?? 0.5, detail = l.detail ?? 0.5, depth = l.depth ?? 0.5, V = voice();
    const push = (deaf ? 0 : clamp(response ?? l.response ?? 0)) * calm, hits = Beat.recent(p, song, 1.6, deaf), hit = hits.length ? Math.exp(-hits[0].age * 6) * hits[0].strength * calm : 0;
    const band = (i, ago = 0) => (deaf ? 0.25 + 0.2 * Math.sin(i * 0.8) : V.slope ? clamp(V.slope(p, Math.max(0, song - ago), i)) : Beat.level(p, song - ago, i));
    const cx = W * (l.perspectiveX ?? 0.5), cy = H * (l.perspectiveY ?? 0.5), C = rgb(c).map((v) => v / 255), D = rgb(d).map((v) => v / 255);
    g.save(); if (!frame) g.translate(-W / 2, -H / 2); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.lineCap = 'round'; g.lineJoin = 'round';
    const disc = (x, y, r, colour, alpha = 1) => { g.fillStyle = colour; g.globalAlpha = A * alpha; g.beginPath(); g.arc(x, y, Math.max(0.2, r), 0, T); g.fill(); };
    const path = (pts, close) => { g.beginPath(); pts.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); if (close) g.closePath(); };
    const stroke = (colour, width, alpha = 1) => { g.strokeStyle = colour; g.lineWidth = Math.max(0.5, U * width); g.globalAlpha = A * clamp(alpha); g.stroke(); }, fill = (colour, alpha = 1) => { g.fillStyle = colour; g.globalAlpha = A * clamp(alpha); g.fill(); };
    const lit = (pts, colour, width, power = 1) => { path(pts); stroke(colour, width * 7, 0.09 * power); stroke(colour, width * 3, 0.24 * power); stroke(tint(colour, colour, 0, 0.55), width, power); };
    const add = (light, i, col, v) => { light[i] += col[0] * v; light[i + 1] += col[1] * v; light[i + 2] += col[2] * v; }, both = (u) => [mix(C[0], D[0], u), mix(C[1], D[1], u), mix(C[2], D[2], u)];

    if (l.shape === 'aurora') {
      if (look !== 1) for (let i = 0; i < 90; i++) disc(W * rnd(i + 3), H * rnd(i + 71) * 0.85, U * (0.0008 + 0.0018 * rnd(i + 9)), '#fff', 0.15 + 0.4 * rnd(i) * (0.6 + 0.4 * Math.sin(t * 2 + i)));
      g.globalAlpha = A;
      soft(g, W, H, look === 1 ? 300 : 420, look === 1 ? 170 : 200, (light, w, h) => {
        if (look === 1) {
          // Seen from straight below: the rays all run towards one point overhead.
          const ox = 0.5 + 0.08 * Math.sin(t * 0.11), oy = 0.4, ratio = W / H;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x / w - ox) * ratio, dy = y / h - oy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), nx = Math.cos(a), ny = Math.sin(a), sway = 0.5 * Math.sin(r * 5 - t * 0.35), rays = noise(nx * 13 + sway + 40, ny * 13 + t * 0.22 + 40) * 0.6 + noise(nx * 34 + 90 + sway, ny * 34 - t * 0.3 + 90) * 0.4, veil = cloud(nx * 1.7 + r * 1.4 + 20 - t * 0.05, ny * 1.7 + 20 + t * 0.06, 3), v = Math.pow(clamp(rays * 1.5 - 0.22), 2) * ease((veil - 0.3) * 3.4) * ease(r * 4.2) * Math.exp(-r * 1.15) * (1.35 + hit * 0.9 + push * 0.6); add(light, (y * w + x) * 3, both(clamp(r * 1.45 - 0.12)), v); }
          return;
        }
        // Each sheet hangs from a wandering lower edge. Where the edge turns, the sheet is seen edge-on and gathers into bright pleats.
        const count = look === 2 ? 6 : 3;
        for (let k = 0; k < count; k++) {
          const far = k / (count - 1), base = look === 2 ? 0.24 + far * 0.62 : 0.56 + far * 0.3, tall = look === 2 ? 0.12 + far * 0.16 : 0.52 + far * 0.12, wave = look === 2 ? 0.075 : 0.11, o = k * 5.3 + seed, dir = k % 2 ? 1 : -1;
          for (let x = 0; x < w; x++) {
            const u = x / w, edge = (q) => base + wave * Math.sin(q * (4.2 + k * 0.7) + dir * t * 0.17 + o) + wave * 0.42 * Math.sin(q * 11.5 - dir * t * 0.26 + o * 2) + 0.012 * Math.sin(q * 27 + t * 0.6 + o), foot = edge(u), slope = Math.abs(edge(u + 0.004) - foot) / 0.004;
            const drift = u * 60 + Math.sin(u * 9 + t * 0.2 + o) * 3, ray = 0.3 + 0.7 * Math.pow(noise(drift + t * 0.35, o), 1.4) + 0.55 * Math.pow(noise(drift * 2.7 - t * 0.5, o + 30), 3), pleat = 0.55 + Math.min(1.5, slope * 0.9), patch = ease((noise(u * 3.1 + dir * t * 0.05, o + 80) - 0.2) * 2.1), high = tall * (0.55 + 0.75 * noise(u * 14 + t * 0.12, o + 60)) * (1 + push * 0.25 + hit * 0.12);
            const power = ray * pleat * patch * (look === 2 ? 1.15 : 0.95) * (0.75 + push * 0.5 + hit * 0.8 * noise(u * 7, t * 2 + o)); if (power < 0.01) continue;
            for (let y = Math.max(0, Math.floor((foot - high) * h)); y < Math.min(h, (foot + 0.045) * h); y++) { const up = Math.min(1, (foot - y / h) / high), v = up < 0 ? Math.exp((up * high) / 0.011) : Math.pow(1 - up, 2.1) * (0.42 + 0.6 * Math.exp(-up * 9)); add(light, (y * w + x) * 3, both(ease((up - 0.24) * 3 + 0.5)), v * power); if (up > 0 && up < 0.12) add(light, (y * w + x) * 3, [1, 1, 1], v * power * 0.22); }
          }
        }
      });
    } else if (l.shape === 'leaks') {
      soft(g, W, H, 200, 112, (light, w, h) => {
        const white = [1, 0.94, 0.85];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 3, u = x / w, v = y / h, n = cloud(u * 2.2 + t * 0.07 + 5, v * 1.8 - t * 0.05 + 5, 3) - 0.5;
          // Light creeping in past the edge of the film: hot at the frame, then through the palette as it dies away.
          const burn = (dist, power, main, other) => { const e = Math.max(0, dist + n * 0.42), a = Math.exp(-e * 4.6) * power, core = Math.exp(-e * 10) * power; add(light, i, main, a * 0.62); add(light, i, other, Math.exp(-Math.pow((e - 0.34) / 0.16, 2)) * power * 0.2); add(light, i, white, core * 0.62); };
          if (look === 0) { burn(u + 0.05 + 0.14 * Math.sin(v * 3 + t * 0.2), 0.95 + push * 0.5 + hit * 0.6, D, C); burn(1.08 - u + 0.62 * v + 0.1 * Math.sin(t * 0.23), 0.6 + 0.25 * Math.sin(t * 0.4) + hit * 0.4, C, D); }
          else if (look === 1) { const q = u * 0.86 + v * 0.5 + n * 0.1, at = 0.42 + 0.28 * Math.sin(t * 0.13), wide = 0.05 + 0.02 * Math.sin(t * 0.3); for (let k = 0; k < 5; k++) { const e = (q - at - (k - 2) * wide * 1.35) / wide, z = Math.exp(-e * e) * (0.27 + push * 0.22 + hit * 0.35); add(light, i, k === 2 ? white : both(k / 4), z); } const e2 = (q - at - 0.44) / 0.012; add(light, i, C, Math.exp(-e2 * e2) * 0.5); const e3 = (q - at + 0.36) / 0.02; add(light, i, D, Math.exp(-e3 * e3) * 0.35); burn(1.25 - u * 0.7 - (1 - v) * 0.5, 0.45, D, C); }
          else { const sun = (sx, sy, r, col, power) => { const e = Math.hypot((u - sx) * (W / H), v - sy) - r; add(light, i, col, power * (1 / (1 + Math.exp(e * 75))) * (0.45 + 0.55 * v)); add(light, i, col, power * 0.5 * Math.exp(-Math.max(0, e) * 6)); }, slide = t * 0.05; sun(0.36 + 0.07 * Math.sin(slide * 5), 0.47, 0.27 + hit * 0.02, D, 0.42); sun(0.58 + 0.07 * Math.sin(slide * 5 + 2), 0.55, 0.27 + hit * 0.02, C, 0.42); burn(0.98 - v + 0.25 * Math.sin(u * 3 + t * 0.2), 0.5 + push * 0.3, C, D); const flare = (v - 0.51) / 0.008; add(light, i, white, Math.exp(-flare * flare) * 0.4 * Math.exp(-Math.abs(u - 0.47) * 3.2)); }
        }
      });
    } else if (l.shape === 'haze') {
      soft(g, W, H, 256, 144, (light, w, h) => {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 3, u = (x / w) * (W / H), v = y / h;
          if (look === 0) { let cover = 1; for (let k = 0; k < 3; k++) { const z = 1.7 + (2 - k) * 0.8, at = u * z + t * (0.1 - k * 0.025) + k * 13, top = 0.4 + (2 - k) * -0.09 + 0.15, n = cloud(at, v * z * 1.25 + k * 7 + t * 0.02, 3), above = cloud(at - 0.06, v * z * 1.25 + k * 7 + t * 0.02 - 0.2, 3), a = ease((v - top) * 2.4 + (n - 0.5) * 3.6) * 0.9, lit = clamp((n - above) * 2.1 + 0.3 + push * 0.12); const col = both(k * 0.42), z2 = a * cover * (0.07 + lit * 0.75); add(light, i, col, z2); cover *= 1 - a * 0.72; } }
          else if (look === 1) { const wx = cloud(u * 1.5 + 4, v * 1.3 + t * 0.12, 3) - 0.5, wy = cloud(u * 1.5 + 31, v * 1.3 + t * 0.1, 3) - 0.5; for (let k = 0; k < 2; k++) { const n = cloud(u * 1.6 + wx * 2.6 + k * 21, v * 0.9 + wy * 2.2 + t * 0.13 + k * 9, 3), r = 1 - Math.abs(2 * n - 1), z = Math.pow(r, 6) * 0.42 + Math.pow(r, 2) * 0.16; add(light, i, k ? D : C, z * (0.75 + push * 0.4 + hit * 0.35) * ease(cloud(u * 0.9 + k * 5, v * 0.8 - t * 0.04, 2) * 2.6 - 0.65)); } }
          else { const a = cloud(u * 1.3 + t * 0.05, v * 1.4 + 3, 3), b = cloud(u * 1.3 + 50, v * 1.4 - t * 0.045, 3), n = cloud(u * 1.5 + a * 2.6, v * 1.5 + b * 2.6, 4), m = cloud(u * 1.1 + b * 3 + 70, v * 1.1 + a * 2 + 20, 3); add(light, i, C, Math.pow(n, 3.2) * (1.25 + push * 0.5)); add(light, i, D, Math.pow(m, 3.8) * (1.7 + hit * 0.6)); }
        }
      });
    } else if (l.shape === 'bokeh') {
      g.globalCompositeOperation = 'lighter'; const n = Math.round(26 + density * 40);
      for (let j = 0; j < n; j++) { const z = Math.pow(rnd(j + seed), 1.6), r = U * (0.022 + z * 0.13), x = W * (fract(rnd(j + 20) + t * 0.006 * (0.4 + z)) * 1.3 - 0.15), y = H * (rnd(j + 40) * 1.15 - 0.07) + Math.sin(t * 0.25 + j) * U * 0.02, on = (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * (0.4 + rnd(j)) + j * 2), 2)) * (1 - z * 0.55) * (1 + hit * 0.7 + band(j % 14) * 0.4), col = j % 3 ? c : d;
        const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, tint(col, col, 0, 0.12)); q.addColorStop(0.82, col); q.addColorStop(0.93, tint(col, col, 0, 0.45)); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.globalAlpha = A * clamp(on * 0.5); g.beginPath(); g.arc(x, y, r, 0, T); g.fill(); }
    } else if (l.shape === 'trails' || (l.shape === 'filaments' && look === 1)) {
      // Lightning: a line bent again and again at its middle, re-struck several times a second.
      const bolt = (a, b, id, rough) => { let pts = [a, b]; for (let k = 0; k < 6; k++) { const next = [pts[0]]; for (let i = 1; i < pts.length; i++) { const q = pts[i - 1], w = pts[i], len = Math.hypot(w[0] - q[0], w[1] - q[1]), off = (rnd(id + k * 31 + i * 7) - 0.5) * len * rough; next.push([(q[0] + w[0]) / 2 - ((w[1] - q[1]) / len) * off, (q[1] + w[1]) / 2 + ((w[0] - q[0]) / len) * off], w); } pts = next; } return pts; };
      const strike = Math.floor(t * 9), after = fract(t * 9); g.globalCompositeOperation = 'lighter';
      if (l.shape === 'trails') {
        const n = 4 + Math.round(density * 3);
        for (let j = 0; j < n; j++) { const id = j * 57 + Math.floor(strike / (1 + (j % 3))) * 13 + seed, y = (e) => H * (0.5 + 0.34 * Math.sin(j * 1.9 + e * 2 + t * 0.35)), power = (0.45 + 0.55 * rnd(id + 5)) * (1 - after * 0.35) * (0.75 + hit * 0.6 + push * 0.3), pts = bolt([-W * 0.03, y(0)], [W * 1.03, y(1)], id, 0.42), col = j % 3 === 1 ? d : c; lit(pts, col, 0.0024 + rnd(id) * 0.002, power);
          for (let k = 0; k < 3; k++) { const from = pts[Math.floor(pts.length * (0.15 + 0.7 * rnd(id + k * 9)))], way = rnd(id + k) > 0.5 ? 1 : -1; lit(bolt(from, [from[0] + W * (0.06 + 0.1 * rnd(id + k * 3)), from[1] + way * H * (0.08 + 0.16 * rnd(id + k * 5))], id + k * 71, 0.5), col, 0.0013, power * 0.6); } }
      } else {
        const R = U * 0.43, n = 7 + Math.round(density * 6); g.beginPath(); g.arc(cx, cy, R, 0, T); stroke(d, 0.004, 0.5); const q = g.createRadialGradient(cx, cy, R * 0.55, cx, cy, R); q.addColorStop(0, 'transparent'); q.addColorStop(1, c); g.fillStyle = q; g.globalAlpha = A * 0.16; g.fill();
        for (let j = 0; j < n; j++) { const a = (j / n) * T + Math.sin(t * 0.3 + j * 2.3) * 0.55 + t * 0.06, id = j * 57 + Math.floor(strike / 2) * 13 + seed, end = [cx + Math.cos(a) * R, cy + Math.sin(a) * R], power = (0.55 + 0.45 * rnd(id)) * (0.75 + band(j % 14) * 0.5 + hit * 0.5), pts = bolt([cx, cy], end, id, 0.34); lit(pts, j % 3 ? c : d, 0.0024, power); const m = pts[Math.floor(pts.length * 0.55)], a2 = a + (rnd(id + 2) - 0.5) * 0.6; lit(bolt(m, [cx + Math.cos(a2) * R, cy + Math.sin(a2) * R], id + 91, 0.4), j % 3 ? c : d, 0.0012, power * 0.6); disc(end[0], end[1], U * 0.012, tint(d, d, 0, 0.4), 0.55 * power); disc(end[0], end[1], U * 0.03, d, 0.16 * power); }
        disc(cx, cy, U * (0.05 + hit * 0.012), c, 0.35); disc(cx, cy, U * 0.03, '#fff', 0.92);
      }
    } else if (l.shape === 'filaments') {
      const n = Math.round(22 + density * 22), m = Math.round(12 + density * 12), bend = (x, y) => Math.sin(y * 5 + x * 3 + t * 0.6) * 0.012 + Math.sin(y * 11 - t * 0.8 + x * 9) * 0.004;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < (pass ? m : n); i++) {
        // Each thread is drawn in lengths; where it passes under the other set it is left dark.
        const at = (i + 0.5) / (pass ? m : n), other = pass ? n : m, level = band(i % 15); g.lineCap = 'butt';
        for (let k = 0; k < other; k++) { const over = (i + k + pass) % 2 === 0, pts = []; for (let s = 0; s <= 4; s++) { const e = (k + s / 4) / other; pts.push(pass ? [e * W, (at + bend(at, e) * 1.6) * H] : [(at + bend(at, e)) * W, e * H]); } path(pts); const u = fract(t * (0.12 + 0.1 * rnd(i + 8)) + rnd(i)), glow = Math.exp(-Math.pow((k / other - u) * 7, 2)); stroke(pass ? d : c, pass ? 0.006 : 0.0045, (over ? 0.62 : 0.16) + level * 0.2 + glow * 0.5); if (over && glow > 0.35) { stroke('#fff', 0.0022, glow * 0.8); } }
      }
    } else if (l.shape === 'spectrum') {
      if (look === 2) {
        // Every line is a moment: the newest at the top, falling as the song goes on.
        const cols = 30, rows = 26, gap = 0.12, roll = fract(song / gap), w = W / cols, h = H / rows;
        for (let y = -1; y <= rows; y++) for (let x = 0; x < cols; x++) { const ago = (y + roll) * gap, stamp = Math.max(0, Math.floor(song / gap) - y) * gap, v = band(Math.floor((x / cols) * 15), song - stamp) * (0.75 + 0.25 * Math.sin(x * 2.1 + stamp * 5)), a = 1 - (ago / gap / rows) * 0.8; if (v < 0.06) continue; g.fillStyle = tint(c, d, clamp(v * 1.5 - 0.35), v > 0.75 ? (v - 0.75) * 1.6 : 0); g.globalAlpha = A * clamp(v * 1.25) * clamp(a); g.beginPath(); g.roundRect?.(x * w + w * 0.08, (y + roll) * h + h * 0.1, w * 0.84, h * 0.8, h * 0.24) ?? g.rect(x * w + w * 0.08, (y + roll) * h, w * 0.84, h * 0.8); g.fill(); }
      } else {
        const rows = look ? 20 : 26, cols = look ? 30 : 90, sky = H * 0.2, roll = fract(song / 0.14), old = [];
        for (let y = 0; y <= rows; y++) {
          const z = (y + roll) / rows, near = Math.pow(z, look ? 1.7 : 1.25), ago = (rows - y - roll) * 0.14, stamp = song - Math.max(0, ago), ground = mix(sky + H * 0.12, H * 1.04, near), wide = mix(0.62, 1.5, near), pts = [];
          for (let x = 0; x <= cols; x++) { const u = x / cols, e = Math.abs(u - 0.5) * 2, at = (1 - e) * 13, i = Math.floor(at), v = mix(band(i, song - stamp), band(i + 1, song - stamp), at - i), shape = Math.pow(1 - e * 0.75, 1.1) * (look ? 1 : 0.25 + 1.05 * noise(u * 30, stamp * 2.2)); pts.push([W * (0.5 + (u - 0.5) * wide), ground - v * shape * H * mix(0.13, 0.36, near) - (look ? noise(u * 9, stamp * 1.4) * H * 0.05 * near : 0)]); }
          if (look) { for (let x = 0; old.length && x < cols; x++) { const v = clamp((ground - pts[x][1]) / (H * 0.3)); path([old[x], old[x + 1], pts[x + 1], pts[x]], true); fill(tint(c, d, v, -0.72 + v * 0.75 + (pts[x + 1][1] > pts[x][1] ? 0 : 0.12)), 0.96); stroke(tint(c, d, v, 0.15), 0.0012 + near * 0.0012, 0.25 + near * 0.6); } old.length = 0; old.push(...pts); }
          else { const q = g.createLinearGradient(0, ground - H * 0.3, 0, ground); q.addColorStop(0, tint(d, d, 0, -0.1)); q.addColorStop(1, tint(c, c, 0, -0.78)); path([...pts, [W * 1.6, H * 1.2], [-W * 0.6, H * 1.2]], true); g.fillStyle = q; g.globalAlpha = A; g.fill(); path(pts); stroke(y % 5 ? c : d, 0.0016 + near * 0.003, 0.35 + near * 0.65); }
        }
      }
    } else if (l.shape === 'contours') {
      const step = U / 58, cols = Math.ceil(W / step), rows = Math.ceil(H / step), make = (o) => { const f = new Float32Array((cols + 1) * (rows + 1)); for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) f[y * (cols + 1) + x] = cloud(x * 0.036 + o + t * 0.035, y * 0.036 + o * 2 - t * 0.022, 3) + (noise(x * 0.018 + o, y * 0.018 + t * 0.05) - 0.5) * 0.35 * (1 + push); return f; };
      if (look === 1) {
        const f = make(seed), above = root.PulseLivingFields?.above, n = 9;
        for (let k = 0; above && k < n; k++) { const v = 0.2 + k * 0.075; g.save(); g.translate(U * 0.008, U * 0.013); above(g, f, cols, rows, step, v); fill('#000', 0.3); g.restore(); above(g, f, cols, rows, step, v); fill(tint(c, d, k / (n - 1), -0.78 + k * 0.115 + band(k) * 0.1), 1); }
      } else for (let s = 0; s < (look ? 2 : 1); s++) { const f = make(seed + s * 37), n = look ? 13 : 24; for (let k = 0; k < n; k++) { const main = k % 5 === 0, v = 0.12 + (k / n) * 0.8; lines(g, f, cols, rows, step, v); stroke(look ? (s ? d : c) : main ? d : c, (main ? 0.0044 : 0.002) + band(k % 15) * 0.002, main ? 0.95 : 0.55); } }
    } else if (l.shape === 'horizon') {
      const sun = [W * 0.64, H * 0.3], n = look ? 4 : 7, r = U * (0.095 + hit * 0.008); const q = g.createRadialGradient(...sun, r, ...sun, U * 0.62); q.addColorStop(0, d); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.globalAlpha = A * (0.32 + push * 0.15); g.fillRect(0, 0, W, H); disc(sun[0], sun[1], r, tint(d, d, 0, 0.35), 0.95);
      for (let k = 0; k < n; k++) {
        const u = k / (n - 1), base = H * mix(0.4, 0.86, Math.pow(u, 0.9)), go = t * (0.012 + u * u * 0.09), col = tint(d, c, 0.35 + u * 0.65, mix(look ? 0 : -0.3, look ? -0.72 : -0.84, u));
        if (!look) { const pts = []; for (let x = 0; x <= 120; x++) { const e = (x / 120) * (W / H); pts.push([(x / 120) * W, base - (cloud(e * (1.1 + u * 0.5) + go + k * 11, k * 5, 4) - 0.4) * H * (0.26 + u * 0.14)]); } const s = g.createLinearGradient(0, base - H * 0.16, 0, base + H * 0.2); s.addColorStop(0, col); s.addColorStop(1, tint(d, c, 0.35 + u * 0.65, mix(0.05, -0.66, u))); path([...pts, [W, H], [0, H]], true); g.fillStyle = s; g.globalAlpha = A; g.fill(); path(pts); stroke(d, 0.0018, 0.35 * (1 - u)); }
        else { const wide = W * mix(0.16, 0.34, u), first = Math.floor((go * W) / wide) - 1, high = (i) => H * (0.12 + 0.24 * rnd(i * 3 + k * 17)) * (0.65 + u * 0.5); path([[0, base], [W, base], [W, H], [0, H]], true); fill(col, 1);
          const peaks = Array.from({ length: Math.ceil(W / wide) + 4 }, (_, j) => first + j).sort((a, b) => high(b) - high(a));
          for (const i of peaks) { const x = i * wide - go * W + wide * (0.5 + (rnd(i + k) - 0.5) * 0.4), h = high(i), s = wide * (0.75 + rnd(i + 5) * 0.35), top = [x, base - h], ridge = [x + s * 0.1, base - h * 0.55], foot = [x - s * 0.06, base + 2], dark = tint(d, c, 0.35 + u * 0.65, mix(-0.18, -0.85, u)), light = tint(d, c, 0.2 + u * 0.55, mix(0.28, -0.42, u)); path([[x - s, base + 2], top, ridge, foot], true); fill(dark, 1); path([[x + s, base + 2], top, ridge, foot], true); fill(light, 1); const cap = 0.27; path([top, [x + s * cap, base - h * (1 - cap)], [x + s * 0.13, base - h * 0.72], [x + s * 0.05, base - h * 0.62], [x - s * 0.08, base - h * 0.76], [x - s * cap, base - h * (1 - cap)]], true); fill(tint(d, '#ffffff', 0.7), 0.85 * (1 - u * 0.35)); }
          const mist = g.createLinearGradient(0, base - H * 0.1, 0, base + H * 0.03), pale = tint(d, c, 0.35 + u * 0.65, mix(0, -0.72, u)); mist.addColorStop(0, pale.replace('rgb(', 'rgba(').replace(')', ',0)')); mist.addColorStop(1, pale); g.fillStyle = mist; g.globalAlpha = A; g.fillRect(0, base - H * 0.1, W, H * 0.13); }
      }
    } else if (l.shape === 'scope') {
      const n = 7, snap = (v) => Math.round((v * (n - 1)) / 2) / ((n - 1) / 2), R = U * 0.4, live = 1 + push * 0.12 + hit * 0.06;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) disc(cx + ((i / (n - 1)) * 2 - 1) * R * 1.45 * live, cy + ((j / (n - 1)) * 2 - 1) * R * live, U * 0.003, c, 0.4);
      for (let k = 3; k >= 0; k--) { const pts = [], at = t * 0.5 - k * 0.09; let was = null; for (let i = 0; i <= 420; i++) { const a = (i / 420) * T, x = snap(Math.sin(a * 3 + at)), y = snap(Math.sin(a * 4)); if (was && x === was[0] && y === was[1]) continue; const e = [cx + x * R * 1.45 * live, cy + y * R * live]; if (was && x !== was[0] && y !== was[1]) pts.push([e[0], cy + was[1] * R * live]); pts.push(e); was = [x, y]; } const from = Math.floor(fract(t * 0.09) * pts.length), some = Math.max(8, Math.floor(pts.length * 0.42)), run = Array.from({ length: some }, (_, i) => pts[(from + i) % pts.length]).filter((v) => v); if (k) { path(pts); stroke(d, 0.0028, 0.32 - k * 0.09); } else { let part = []; run.forEach((v, i) => { if (i && Math.hypot(v[0] - run[i - 1][0], v[1] - run[i - 1][1]) > R * 1.2) { lit(part, c, 0.0055); part = []; } part.push(v); }); lit(part, c, 0.0055); const e = run.at(-1); disc(e[0], e[1], U * 0.028, d, 0.3); disc(e[0], e[1], U * 0.013, tint(d, d, 0, 0.5)); } }
    } else if (l.shape === 'curl') {
      const eddy = Array.from({ length: 7 }, (_, i) => [W * (0.08 + 0.84 * rnd(i * 3 + seed)) + Math.sin(t * 0.2 + i) * U * 0.05, H * (0.1 + 0.8 * rnd(i * 5 + seed)) + Math.cos(t * 0.17 + i) * U * 0.05, (i % 2 ? 1 : -1) * (0.6 + rnd(i) * 0.7)]);
      const flow = (x, y) => { if (look === 2) { let vx = 0.16, vy = 0.02; for (const e of eddy) { const dx = (x - e[0]) / U, dy = (y - e[1]) / U, k = e[2] * Math.exp(-(dx * dx + dy * dy) * 9) * 5.5; vx += -dy * k - dx * Math.abs(k) * 0.1; vy += dx * k - dy * Math.abs(k) * 0.1; } return Math.atan2(vy, vx); } const f = (look ? 1.9 : 1.15) / U, e = 0.05, at = (a, b) => cloud(a + t * 0.02, b + 30, look ? 3 : 2), X = x * f, Y = y * f; return Math.atan2(at(X + e, Y) - at(X - e, Y) - 0.0, -(at(X, Y + e) - at(X, Y - e)) + (look ? 0.012 : 0.016)); };
      const n = Math.round((look === 1 ? 360 : 230) * (0.6 + density * 0.8)), len = look === 1 ? 46 : 62, step = U * (look === 1 ? 0.009 : 0.011);
      for (let j = 0; j < n; j++) { const life = fract(rnd(j + 70) + t * (0.035 + 0.04 * rnd(j))), run = Math.floor(rnd(j + 70) + t * (0.035 + 0.04 * rnd(j))); let x = W * (rnd(j * 2 + run * 9 + seed) * 1.2 - 0.12), y = H * (rnd(j * 2 + run * 5 + 300) * 1.2 - 0.1); const pts = [[x, y]]; for (let i = 0; i < len; i++) { const a = flow(x, y); x += Math.cos(a) * step; y += Math.sin(a) * step; pts.push([x, y]); }
        const head = Math.floor(ease(life * 1.6) * len), tail = Math.floor(ease(life * 1.6 - 0.6) * len); if (head - tail < 2) continue; const col = rnd(j + 5) > 0.7 ? d : c, near = rnd(j + 11), part = pts.slice(tail, head + 1), mid = Math.floor(part.length * 0.55); path(part); stroke(col, 0.0012 + near * 0.0028, 0.3 + near * 0.25); path(part.slice(mid)); stroke(tint(col, col, 0, 0.12 + hit * 0.3), 0.0016 + near * 0.004, 0.6 + near * 0.4); if (look === 1) { const e = part.at(-1); disc(e[0], e[1], U * (0.002 + near * 0.004), tint(col, col, 0, 0.45)); } }
    } else if (l.shape === 'spirals') {
      if (look === 0) {
        // A sliced nautilus: each chamber is a little larger than the last, by the same amount every time.
        const grow = 0.176, spin = t * 0.16, R = U * 0.62, edge = (a, k = 1) => { const r = R * Math.exp(-grow * a) * k; return [cx - U * 0.03 + Math.cos(-a + spin) * r, cy + U * 0.03 + Math.sin(-a + spin) * r]; }, turn = Math.exp(-grow * T), n = 46;
        for (let i = n; i >= 0; i--) { const a = i * 0.36, b = a + 0.36, pts = []; for (let s = 0; s <= 10; s++) pts.push(edge(mix(a, b, s / 10))); const inner = []; for (let s = 10; s >= 0; s--) inner.push(edge(mix(a, b, s / 10), turn)); const o = edge(b), q = edge(b, turn), belly = edge(b - 0.2, 0.5 + turn / 2), level = band(i % 15), u = i / n; g.beginPath(); pts.forEach((v, k) => (k ? g.lineTo(...v) : g.moveTo(...v))); g.quadraticCurveTo(belly[0], belly[1], q[0], q[1]); inner.forEach((v) => g.lineTo(...v)); const o2 = edge(a, turn), b2 = edge(a - 0.2, 0.5 + turn / 2); g.lineTo(...o2); g.quadraticCurveTo(b2[0], b2[1], ...edge(a)); g.closePath(); fill(tint(c, d, 0.5 + 0.5 * Math.sin(i * 0.33 - t * 0.7), -0.38 + level * 0.5 + 0.15 * u), 0.95); stroke(tint(d, '#ffffff', 0.45), 0.0045 * Math.exp(-grow * a * 0.4), 0.95); }
      } else {
        for (let i = 0; i < 210; i++) { const u = i / 210, a = u * T * 3.1 - t * 0.35, r = U * 0.72 * Math.pow(u, 1.15), v = band(Math.floor(u * 14)); const at = (k) => [cx + Math.cos(a + k * Math.PI) * r * 1.25, cy + Math.sin(a + k * Math.PI) * r * 0.72]; const swell = 0.55 + 0.45 * Math.sin(i * 0.42 - t * 2); for (let k = 0; k < 2; k++) { const e = at(k); disc(e[0], e[1], U * (0.003 + u * 0.014 * (0.4 + swell * 0.6) + v * 0.005 * u), k ? d : c, 0.45 + 0.55 * swell); } }
      }
    } else if (l.shape === 'motifs') {
      const size = W / (6 + Math.round(density * 4)), rows = Math.ceil(H / (size * 0.86)) + 1;
      for (let row = -1; row <= rows; row++) for (let col = -1; col <= W / size + 1; col++) { const x = (col + (row & 1) * 0.5 + 0.25) * size, y = (row + 0.4) * size * 0.86, wave = 0.5 + 0.5 * Math.sin(t * 0.9 - (x / W) * 4 - (y / H) * 2.2), open = 0.12 + 0.88 * ease(wave * 1.3 - 0.1) + hit * 0.06, flip = (col + row * 2) % 3 === 0, main = flip ? d : c, other = flip ? c : d; g.save(); g.translate(x, y); g.rotate(t * 0.1 + open * 1.1);
        for (const [ring, k] of [[1, 8], [0.62, 6]]) for (let i = 0; i < k; i++) { g.save(); g.rotate((i / k) * T + ring); const r = size * 0.46 * ring * (0.35 + 0.65 * open), w = r * 0.32 * open + size * 0.012; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(r * 0.35, -w * 1.25, r * 0.85, -w, r, 0); g.bezierCurveTo(r * 0.85, w, r * 0.35, w * 1.25, 0, 0); fill(ring === 1 ? main : tint(main, '#fff4dd', 0.55), 1); g.restore(); } disc(0, 0, size * (0.05 + 0.035 * open), other); g.restore(); }
    } else if (l.shape === 'helix') {
      g.translate(W / 2, H / 2); g.rotate(look ? -0.32 : -0.12); const n = look ? 46 : 150, L = W * 1.25, turns = look ? 2.6 : 2.1, R = H * (look ? 0.23 : 0.27) * (1 + push * 0.12 + hit * 0.05), parts = [];
      for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const at = (j) => { const a = (j / n) * T * turns + t * 0.7 + k * Math.PI; return [(j / n - 0.5) * L, Math.sin(a) * R, Math.cos(a), a]; }, q = at(i), w = at(i + 1.06);
        if (look) { parts.push([q[2], () => { const r = U * (0.024 + 0.012 * q[2]) * (1 + band(i % 15) * 0.35), col = k ? d : c, s = g.createRadialGradient(q[0] - r * 0.35, q[1] - r * 0.4, r * 0.1, q[0], q[1], r); s.addColorStop(0, tint(col, col, 0, 0.6)); s.addColorStop(0.5, tint(col, col, 0, q[2] * 0.12 - 0.12)); s.addColorStop(1, tint(col, col, 0, -0.55)); g.fillStyle = s; g.globalAlpha = A; g.beginPath(); g.arc(q[0], q[1], r, 0, T); g.fill(); }]); if (!k && i % 2 === 0) parts.push([-Math.abs(q[2]) * 0.5 - 0.02, () => { path([[q[0], q[1]], [q[0], 0]]); stroke(c, 0.008, 0.5); path([[q[0], 0], [q[0], -q[1]]]); stroke(d, 0.008, 0.5); }]); }
        // The ribbon has width along the twist, so it shows a lit face, then its edge, then its dark back.
        else { const across = (e) => { const b = e[3] + 0.95; return [e[0] + U * 0.07, Math.sin(b) * R, Math.cos(b)]; }, a2 = across(q), b2 = across(w), z = (q[2] + a2[2]) / 2, face = Math.cos(q[3] + 0.47), col = face > 0 ? (k ? d : c) : k ? c : d; parts.push([z, () => { path([[q[0], q[1]], [w[0], w[1]], [b2[0], b2[1]], [a2[0], a2[1]]], true); fill(tint(col, col, 0, face > 0 ? -0.2 + face * 0.42 : -0.62 - face * 0.25), 1); path([[q[0], q[1]], [w[0], w[1]]]); stroke('#fff', 0.0022, 0.35); path([[a2[0], a2[1]], [b2[0], b2[1]]]); stroke('#fff', 0.0022, 0.22); }]); } }
      parts.sort((a, b) => a[0] - b[0]).forEach((v) => v[1]());
    } else if (l.shape === 'corridor') {
      const n = 13, roll = fract(t * 0.45), room = (k) => { const z = k + 1 - roll, s = 1.05 / (z * 0.42 + 0.08), far = z / n, a = look === 1 ? 0.12 * z * Math.sin(t * 0.13) + 0.16 : 0, ox = look === 2 ? Math.sin(t * 0.21) * far * far * W * 0.42 : 0, oy = look === 2 ? Math.cos(t * 0.17) * far * far * H * 0.2 : 0, w = W * 0.5 * s, h = H * 0.5 * s; return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [cx + ox + x * Math.cos(a) - y * Math.sin(a), cy + oy + x * Math.sin(a) + y * Math.cos(a)]); };
      const last = room(n); path(last, true); fill(tint(d, d, 0, 0.35), 0.35 + hit * 0.4);
      for (let k = n - 1; k >= -1; k--) { const a = room(k), b = room(k + 1), id = k + Math.floor(t * 0.45), z = clamp((k + 1 - roll) / n), fog = Math.pow(1 - z, 1.3); if (k + 1 - roll < 0.02 && k < 0) continue; for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, level = band((Math.abs(id * 5 + e * 3)) % 15), panel = (id + e) % 2 === 0, main = panel ? c : d; path([a[e], a[f], b[f], b[e]], true); fill(tint(main, main, 0, -0.86 + (e === 0 ? 0.1 : e === 2 ? 0.02 : 0.2) + z * 0.18), 0.95); const inset = (q, w, u) => [mix(q[0], w[0], u), mix(q[1], w[1], u)], p1 = inset(a[e], a[f], 0.3), p2 = inset(a[e], a[f], 0.7), p3 = inset(b[e], b[f], 0.7), p4 = inset(b[e], b[f], 0.3), m = 0.16; path([inset(p1, p4, m), inset(p2, p3, m), inset(p3, p2, m), inset(p4, p1, m)], true); fill(tint(main, main, 0, level * 0.4), 0.16 + level * 0.75 + hit * 0.15); path([a[e], a[f]]); stroke(tint(main, main, 0, 0.2), 0.002 + fog * 0.004, 0.35 + fog * 0.5); path([a[e], b[e]]); stroke(main, 0.0016, 0.3); } }
    } else if (l.shape === 'waves') {
      const rows = 18, cols = 44, w = W / cols, h = H / rows;
      for (let y = 0; y < rows; y++) { const pts = []; let was = null; for (let x = 0; x <= cols; x++) { const v = Math.round((Math.sin(x * 0.34 + y * 0.5 - t * 1.1) + Math.sin(x * 0.13 - y * 0.8 + t * 0.7) + band((x + y) % 15) * 0.9) * 1.6) / 3.4, yy = (y + 0.6) * h - v * h * 0.95; if (was !== null && was !== yy) pts.push([x * w, was]); pts.push([x * w, yy]); was = yy; } g.lineCap = 'butt'; g.lineJoin = 'miter'; path(pts); const main = y % 4 === 1; stroke(main ? d : c, main ? 0.0075 : 0.0038, main ? 0.95 : 0.6); const at = pts[Math.floor(fract(t * (0.06 + 0.05 * rnd(y)) + rnd(y + 3)) * (pts.length - 1))]; g.fillStyle = tint(d, d, 0, 0.45); g.globalAlpha = A; const s = U * 0.014; g.fillRect(at[0] - s / 2, at[1] - s / 2, s, s); }
    } else if (l.shape === 'radial') {
      const n = 48, rings = 7;
      for (let k = 0; k < rings; k++) { const u = (k + fract(t * 0.35)) / rings, id = k - Math.floor(t * 0.35), r = U * (0.06 + 0.62 * u), fade = Math.sin(Math.PI * clamp(u * 0.92 + 0.08)); for (let i = 0; i < n; i++) { const v = band(Math.floor((Math.abs((i / n) * 2 - 1)) * 14), u * 0.7), a = (i / n) * T - Math.PI / 2 + (id & 1) * (Math.PI / n) + t * 0.04 * (id & 1 ? 1 : -1), len = U * (0.008 + v * 0.075) * (0.5 + u), x = Math.cos(a), y = Math.sin(a); path([[cx + x * r, cy + y * r], [cx + x * (r + len), cy + y * (r + len)]]); stroke((id + i) % 4 === 0 ? d : c, 0.0035 + u * 0.007, fade * (0.35 + v * 0.75)); } }
      disc(cx, cy, U * (0.035 + push * 0.02 + hit * 0.02), d);
    } else if (l.shape === 'moire') {
      const R = Math.hypot(W, H) * 0.62, gap = U / (17 + detail * 13); g.lineCap = 'butt';
      for (let k = 0; k < 2; k++) { g.save(); g.translate(cx, cy); g.rotate(k ? 0.075 + Math.sin(t * 0.19) * 0.09 : 0); g.translate(k ? Math.sin(t * 0.23) * gap * 2 : 0, 0); g.globalCompositeOperation = 'source-over'; for (let i = -Math.ceil(R / gap); i <= R / gap; i++) { g.beginPath(); if (look === 1) { g.moveTo(i * gap, -R); g.lineTo(i * gap, R); } else for (let s = 0; s <= 40; s++) { const x = (s / 40 - 0.5) * 2 * R, y = i * gap + Math.sin((x / U) * (k ? 4.2 : 3.6) + (k ? -t : t) * 0.45) * gap * (2.6 + push * 1.4); s ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = k ? d : c; g.lineWidth = gap * (look === 1 ? 0.4 : 0.36); g.globalAlpha = A * (k ? 0.8 : 0.95); g.stroke(); } g.restore(); }
    }
    g.restore();
  }

  const api = { draw, wants, table };
  if (node) { module.exports = api; return; }
  root.PulseRenewedLooks = api;
  for (const one of [root.PulseVocabulary, root.PulseFields, root.PulseNewFields]) { const before = one.paint; one.paint = (g, l, p, t, r) => (wants(l, p) ? draw(g, l, p, t, r) : before(g, l, p, t, r)); }
})(typeof window !== 'undefined' ? window : globalThis);
