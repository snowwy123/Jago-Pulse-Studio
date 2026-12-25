// SPDX-License-Identifier: MIT
// Second drawings of the organic and orbital families: cells lit by the music, marbled ink, real merging blobs,
// turning wire globes, leaves, embers and denser particle ribbons.
// Used only by films that carry Visual strength, so films saved before it draw exactly as they did.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Beat = node ? require('./beat-fields.js') : root.PulseBeatFields, voice = () => (node ? require('./vocabulary.js') : root.PulseVocabulary);
  const T = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), fract = (v) => v - Math.floor(v), mix = (a, b, u) => a + (b - a) * u;
  const rnd = (v) => fract(Math.sin(v * 127.1 + 311.7) * 43758.5453), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const kinds = ['cells', 'lattice', 'blobs', 'ink', 'sparks', 'branches'];
  const rgb = (hex) => { const v = parseInt(String(hex || '#ffffff').slice(1, 7), 16) || 0; return [v >> 16, (v >> 8) & 255, v & 255]; };
  // Blends two colours, then lightens (above 0) or darkens (below 0).
  const tint = (a, b, u, light = 0) => { const x = rgb(a), y = rgb(b); return 'rgb(' + x.map((v, i) => { const m = mix(v, y[i], u); return Math.round(light > 0 ? mix(m, 255, light) : m * (1 + light)); }).join(',') + ')'; };

  const wants = (l, p) => kinds.includes(l.shape) && p.presence > 0 && (l.shape !== 'cells' || l.cellTreatment === 'living');

  // Cells around scattered points. Kept between frames because the points only drift.
  function voronoi(sites, W, H, cell) {
    const reach = cell * 2.6, grid = new Map(), key = (x, y) => Math.floor(x / reach) + ',' + Math.floor(y / reach);
    for (const s of sites) { const k = key(s.x, s.y); (grid.get(k) || grid.set(k, []).get(k)).push(s); }
    const cells = [];
    for (const s of sites) {
      if (s.x < -cell || s.y < -cell || s.x > W + cell || s.y > H + cell) continue;
      let poly = [[s.x - reach, s.y - reach], [s.x + reach, s.y - reach], [s.x + reach, s.y + reach], [s.x - reach, s.y + reach]];
      const gx = Math.floor(s.x / reach), gy = Math.floor(s.y / reach);
      for (let yy = gy - 1; yy <= gy + 1; yy++) for (let xx = gx - 1; xx <= gx + 1; xx++) for (const o of grid.get(xx + ',' + yy) || []) {
        if (o === s) continue;
        const nx = o.x - s.x, ny = o.y - s.y, limit = (o.x * o.x + o.y * o.y - s.x * s.x - s.y * s.y) / 2, next = [];
        for (let j = 0; j < poly.length; j++) {
          const a = poly[j], b = poly[(j + 1) % poly.length], da = a[0] * nx + a[1] * ny - limit, db = b[0] * nx + b[1] * ny - limit;
          if (da <= 0) next.push(a);
          if (da < 0 !== db < 0) { const k = da / (da - db); next.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
        }
        poly = next; if (poly.length < 3) break;
      }
      if (poly.length > 2) cells.push({ s, poly });
    }
    return cells;
  }

  // The outline of everything above `level`, one small piece per square, all filled together so no seams show.
  function above(g, field, cols, rows, step, level) {
    g.beginPath();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      // Whole squares in a row become one long strip.
      const row = y * (cols + 1); let far = x;
      while (far < cols && field[row + far] >= level && field[row + far + 1] >= level && field[row + far + cols + 1] >= level && field[row + far + cols + 2] >= level) far++;
      if (far > x) { g.rect(x * step, y * step, (far - x) * step, step); x = far - 1; continue; }
      const i = y * (cols + 1) + x, v = [field[i], field[i + 1], field[i + cols + 2], field[i + cols + 1]];
      if (v[0] < level && v[1] < level && v[2] < level && v[3] < level) continue;
      const c = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]; let open = true;
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4, put = (a, b) => { open ? g.moveTo(a * step, b * step) : g.lineTo(a * step, b * step); open = false; };
        if (v[k] >= level) put(c[k][0], c[k][1]);
        if (v[k] >= level !== v[n] >= level) { const u = (level - v[k]) / (v[n] - v[k]); put(mix(c[k][0], c[n][0], u), mix(c[k][1], c[n][1], u)); }
      }
      g.closePath();
    }
  }

  function draw(g, l, p, time, response) {
    const frame = l.coverage === 'frame', W = frame ? p.width : l.size * p.width, H = frame ? p.height : W * 0.75, U = Math.min(W, H), A = g.globalAlpha;
    const c = l.color || '#62caba', d = l.secondColour || '#edb66b', style = l.substyle || 'round', look = style === 'angular' ? 1 : style === 'woven' ? 2 : 0, seed = (l.variant || 0) * 0.013 + 3;
    const deaf = l.react === 'none' || l.bypass?.music, calm = 1 - (p.restraint || 0) * 0.75, t = (l.bypass?.motion ? 0 : time) * (l.flow ?? 1) * (p.motionSpeed || 1) * calm;
    const song = l.absoluteClock ?? time + (p.audioStart || 0), density = l.density ?? 0.5, detail = l.detail ?? 0.5, depth = l.depth ?? 0.5, V = voice();
    const push = (deaf ? 0 : clamp(response ?? l.response ?? 0)) * calm, hits = Beat.recent(p, song, 1.6, deaf), hit = hits.length ? Math.exp(-hits[0].age * 6) * hits[0].strength * calm : 0;
    const band = (i) => (deaf ? 0 : V.slope ? clamp(V.slope(p, song, i)) : Beat.level(p, song, i));
    const cx = W * (l.perspectiveX ?? 0.5), cy = H * (l.perspectiveY ?? 0.5);
    g.save(); if (!frame) g.translate(-W / 2, -H / 2); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.lineCap = 'round'; g.lineJoin = 'round';
    const disc = (x, y, r, colour, alpha = 1) => { g.fillStyle = colour; g.globalAlpha = A * alpha; g.beginPath(); g.arc(x, y, Math.max(0.2, r), 0, T); g.fill(); };
    const glow = (x, y, r, colour, alpha) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, colour); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.globalAlpha = A * alpha; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const shape = (pts, close = true) => { g.beginPath(); pts.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); if (close) g.closePath(); };

    if (l.shape === 'cells') {
      const columns = (look === 0 ? 6 : look === 1 ? 13 : 8) + density * (look === 1 ? 9 : 5), cell = W / columns, sites = [];
      for (let row = -2; row <= H / cell + 2; row++) for (let col = -2; col <= columns + 2; col++) {
        const id = col + row * 71 + seed, loose = look === 1 ? 0.62 : 0.78;
        // Every centre roams well past its own place, so shared edges slide, pieces swell and shrink, and neighbours change over. A beat shoves them.
        const roam = look === 1 ? 0.62 : look === 2 ? 0.5 : 0.3, a = t * (0.42 + rnd(id + 21) * 0.5) + id * 2.1, b = t * (0.38 + rnd(id + 33) * 0.46) + id * 1.7;
        const x = (col + 0.5 + (row & 1) * 0.5 + (rnd(id) - 0.5) * loose + Math.sin(a) * roam) * cell, y = (row + 0.5 + (rnd(id + 47) - 0.5) * loose + Math.cos(b) * roam) * cell, r = Math.hypot(x - cx, y - cy) || 1;
        let shove = 0; for (const h of hits) { const u = (r / (Math.hypot(W, H) * 0.55) - h.age * 1.05) / 0.2; shove += Math.exp(-u * u) * h.strength * (1 - h.age / 1.7); }
        shove = clamp(shove) * calm * cell * 0.34; sites.push({ id, x: x + ((x - cx) / r) * shove, y: y + ((y - cy) / r) * shove });
      }
      const cells = voronoi(sites, W, H, cell), far = Math.hypot(W, H) * 0.55;
      // A beat travels outwards as light, and every cell also listens to its own part of the sound.
      const lit = (s) => { let v = 0; const r = Math.hypot(s.x - cx, s.y - cy) / far; for (const b of hits) { const u = (r - b.age * 1.05) / 0.16; v += Math.exp(-u * u) * b.strength * (1 - b.age / 1.7); } return clamp(v * calm + band(Math.floor(rnd(s.id + 9) * 14)) * 0.5); };
      if (look === 1) {
        for (const { s, poly } of cells) {
          const v = lit(s), kind = rnd(s.id + 4), light = -0.5 + kind * 0.22 + v * 0.75;
          shape(poly.map(([x, y]) => [s.x + (x - s.x) * 0.93, s.y + (y - s.y) * 0.93])); g.globalAlpha = A; g.fillStyle = tint(c, d, kind > 0.66 ? 1 : kind > 0.5 ? 0.45 : 0, Math.min(0.45, light)); g.fill();
          g.globalAlpha = A * 0.28; g.strokeStyle = '#fff'; g.lineWidth = Math.max(0.5, U * 0.0014); const a = poly[0], b = poly[1]; shape([[s.x + (a[0] - s.x) * 0.86, s.y + (a[1] - s.y) * 0.86], [s.x + (b[0] - s.x) * 0.86, s.y + (b[1] - s.y) * 0.86]], false); g.stroke();
        }
      } else if (look === 0) {
        for (const { s, poly } of cells) {
          const v = lit(s), warm = rnd(s.id + 4) > 0.72, main = warm ? d : c, other = warm ? c : d, fit = 0.86 + v * 0.09, pts = poly.map(([x, y]) => [s.x + (x - s.x) * fit, s.y + (y - s.y) * fit]);
          const body = () => { g.beginPath(); const z = pts.at(-1); g.moveTo((pts[0][0] + z[0]) / 2, (pts[0][1] + z[1]) / 2); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath(); };
          const q = g.createRadialGradient(s.x - cell * 0.12, s.y - cell * 0.14, cell * 0.04, s.x, s.y, cell * 0.72); q.addColorStop(0, tint(main, main, 0, 0.12 + v * 0.35)); q.addColorStop(0.7, tint(main, main, 0, -0.35)); q.addColorStop(1, tint(main, main, 0, -0.55));
          body(); g.fillStyle = q; g.globalAlpha = A * (0.55 + v * 0.4); g.fill(); g.strokeStyle = tint(main, main, 0, 0.25); g.lineWidth = U * (0.003 + v * 0.004); g.globalAlpha = A * 0.9; g.stroke();
          const nx = s.x + Math.sin(t * 0.5 + s.id) * cell * 0.08, ny = s.y + Math.cos(t * 0.43 + s.id) * cell * 0.08, r = cell * (0.13 + 0.05 * rnd(s.id + 2) + v * 0.05);
          disc(nx, ny, r, tint(other, other, 0, -0.1), 0.9); disc(nx - r * 0.25, ny - r * 0.28, r * 0.42, tint(other, other, 0, 0.45), 0.85);
          for (let j = 0; j < 6; j++) { const a = rnd(s.id + j * 11) * T + t * 0.2, rr = cell * (0.24 + rnd(s.id + j) * 0.1); disc(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, U * (0.0022 + rnd(s.id + j * 3) * 0.003), tint(other, other, 0, 0.2), 0.7); }
        }
      } else {
        for (const pass of [0, 1]) for (const { s, poly } of cells) {
          const v = lit(s);
          for (let j = 0; j < poly.length; j++) {
            const a = poly[j], b = poly[(j + 1) % poly.length], bend = [(a[0] + b[0]) / 2 + (s.x - (a[0] + b[0]) / 2) * 0.13, (a[1] + b[1]) / 2 + (s.y - (a[1] + b[1]) / 2) * 0.13];
            if (!pass) { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(bend[0], bend[1], b[0], b[1]); g.strokeStyle = rnd(s.id) > 0.68 ? d : c; g.globalAlpha = A * (0.42 + v * 0.55); g.lineWidth = U * (0.0022 + v * 0.007); g.stroke(); continue; }
            const u = fract(t * 0.16 + rnd(s.id + j)), k = 1 - u; disc(k * k * a[0] + 2 * k * u * bend[0] + u * u * b[0], k * k * a[1] + 2 * k * u * bend[1] + u * u * b[1], U * (0.0032 + v * 0.004), d, 0.95);
            disc(a[0], a[1], U * (0.004 + v * 0.007), tint(c, d, 0.4, 0.3), 0.8);
          }
          if (pass && v > 0.45) glow(s.x, s.y, cell * 0.6, c, (v - 0.45) * 0.55);
        }
      }
    } else if (l.shape === 'lattice') {
      const R = U * 0.4 * (1 + push * 0.03 + hit * 0.03);
      if (look === 2) {
        // Times tables on a circle: every point is joined to its multiple, and the multiplier creeps.
        const n = Math.round(150 + detail * 110), m = 2 + fract(t * 0.012 + rnd(seed)) * 5, at = (i) => { const a = (i / n) * T - Math.PI / 2 + t * 0.03; return [cx + Math.cos(a) * R * 1.12, cy + Math.sin(a) * R * 1.12]; };
        for (let i = 0; i < n; i++) { const a = at(i), b = at(i * m), v = band(Math.floor((i / n) * 15)); g.strokeStyle = i % 5 ? c : d; g.globalAlpha = A * (0.2 + v * 0.3); g.lineWidth = Math.max(0.5, U * (0.0008 + v * 0.0006)); shape([a, b], false); g.stroke(); }
        g.globalAlpha = A * 0.9; g.strokeStyle = d; g.lineWidth = U * 0.004; g.beginPath(); g.arc(cx, cy, R * 1.12, 0, T); g.stroke();
        for (let i = 0; i < n; i += 5) { const a = at(i); disc(a[0], a[1], U * (0.003 + band((i / 5) % 15) * 0.006), d, 0.95); }
      } else {
        const turn = t * 0.22, tilt = 0.42 + Math.sin(t * 0.11) * 0.16, place = (x, y, z) => { const a = x * Math.cos(turn) + z * Math.sin(turn), b = z * Math.cos(turn) - x * Math.sin(turn), yy = y * Math.cos(tilt) - b * Math.sin(tilt), zz = y * Math.sin(tilt) + b * Math.cos(tilt), k = 1 / (1.35 - zz * 0.32); return [cx + a * R * k * 1.14, cy + yy * R * k * 1.14, zz]; };
        // Each line is cut into short lengths so the far side can fall away.
        const wire = (f, steps, colour, width) => { let was = f(0); for (let i = 1; i <= steps; i++) { const q = f(i / steps), z = (was[2] + q[2]) / 2; g.strokeStyle = colour; g.globalAlpha = A * clamp(0.16 + (z + 1) * 0.42); g.lineWidth = Math.max(0.5, U * width * 0.55 * (0.6 + (z + 1) * 0.45)); g.beginPath(); g.moveTo(was[0], was[1]); g.lineTo(q[0], q[1]); g.stroke(); was = q; } };
        if (look === 0) {
          const lines = 7 + Math.round(detail * 5);
          for (let i = 1; i < lines; i++) { const a = (i / lines) * Math.PI, r = Math.sin(a), y = Math.cos(a); wire((u) => place(Math.cos(u * T) * r, y, Math.sin(u * T) * r), 48, c, 0.0024 + band(i) * 0.003); }
          for (let i = 0; i < lines; i++) { const a = (i / lines) * Math.PI; wire((u) => place(Math.sin(u * T) * Math.cos(a), Math.cos(u * T), Math.sin(u * T) * Math.sin(a)), 60, c, 0.002); }
          for (let s = 0; s < 4; s++) { const lean = 0.5 + s * 0.75, r = 1.22 + s * 0.13, go = t * (0.55 - s * 0.08) + s * 1.9, spot = (a) => place(Math.cos(a) * r, Math.sin(a) * Math.sin(lean) * r, Math.sin(a) * Math.cos(lean) * r); wire((u) => spot(u * T), 60, d, 0.0011); for (let j = 22; j >= 0; j--) { const q = spot(go - j * 0.045); disc(q[0], q[1], U * (j ? 0.0065 * (1 - j / 23) : 0.013 + hit * 0.008), d, j ? (1 - j / 23) * 0.8 : 1); } }
        } else {
          const count = Math.round(16 + detail * 16);
          for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI + t * 0.05, v = band(i % 15), r = 0.62 + 0.4 * Math.abs(Math.sin(a * 2 + t * 0.2)) + v * 0.12; wire((u) => { const b = u * T, x = Math.cos(b) * 1.18, y = Math.sin(b) * r * Math.cos(a), z = Math.sin(b) * r * Math.sin(a); return place(x, y, z); }, 56, i % 4 ? c : d, 0.0018 + v * 0.0026); }
          for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI + t * 0.05, b = t * 0.4 + i * 0.7, r = 0.62 + 0.4 * Math.abs(Math.sin(a * 2 + t * 0.2)), q = place(Math.cos(b) * 1.18, Math.sin(b) * r * Math.cos(a), Math.sin(b) * r * Math.sin(a)); disc(q[0], q[1], U * (0.004 + band(i % 15) * 0.008), d, clamp(0.35 + (q[2] + 1) * 0.35)); }
        }
      }
    } else if (l.shape === 'blobs') {
      const step = U / (frame ? 62 : 44), cols = Math.ceil(W / step), rows = Math.ceil(H / step), balls = (n, from) => Array.from({ length: n }, (_, j) => { const i = j + from, r = U * (0.1 + 0.11 * rnd(i + seed)) * (1 + band(j * 2) * 0.35 + hit * 0.16) * (look === 0 ? 0.82 : 1); return [W * (0.5 + 0.4 * Math.sin(i * 2.4 + seed + t * (0.16 + 0.07 * rnd(i)))), H * (0.5 + 0.38 * Math.cos(i * 1.7 + seed + t * (0.19 + 0.06 * rnd(i + 5)))), r * r]; });
      const fill = (list) => { const f = new Float32Array((cols + 1) * (rows + 1)); for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) { let v = 0; for (const b of list) v += b[2] / ((x * step - b[0]) ** 2 + (y * step - b[1]) ** 2 + 1); f[y * (cols + 1) + x] = v; } return f; };
      if (look === 0) {
        const f = fill(balls(8, 0)), levels = [0.62, 0.78, 1, 1.35, 1.95, 3.1, 5.6];
        levels.forEach((v, i) => { above(g, f, cols, rows, step, v * (1 - 0.05 * Math.sin(t * 0.9 - i * 0.6))); g.fillStyle = tint(c, d, i / (levels.length - 1), i < 3 ? -0.66 + i * 0.2 : i === levels.length - 1 ? 0.35 : -0.12 + i * 0.03); g.globalAlpha = A; g.fill(); });
      } else if (look === 1) {
        for (const [k, main, other] of [[0, c, d], [1, d, c]]) {
          const f = fill(balls(5, k * 11 + 2)); g.save(); g.translate(U * 0.014, U * 0.02); above(g, f, cols, rows, step, 1); g.fillStyle = '#000'; g.globalAlpha = A * 0.32; g.fill(); g.restore();
          above(g, f, cols, rows, step, 1); g.fillStyle = main; g.globalAlpha = A; g.fill(); above(g, f, cols, rows, step, 1.9); g.fillStyle = tint(main, main, 0, -0.32); g.fill(); above(g, f, cols, rows, step, 3.2); g.fillStyle = other; g.fill(); above(g, f, cols, rows, step, 7); g.fillStyle = tint(other, other, 0, 0.4); g.fill();
        }
      } else {
        for (const [k, main] of [[0, c], [1, d], [2, tint(c, d, 0.5, 0.2)]]) {
          const f = fill(balls(4, k * 7 + 5)); above(g, f, cols, rows, step, 1); g.fillStyle = main; g.globalAlpha = A * 0.36; g.fill(); above(g, f, cols, rows, step, 1.12); g.globalAlpha = A * 0.3; g.fill(); above(g, f, cols, rows, step, 2.6); g.fillStyle = '#fff'; g.globalAlpha = A * (0.12 + hit * 0.12); g.fill();
        }
      }
    } else if (l.shape === 'ink') {
      if (look === 2) {
        // Marbling as it is done in a tray: each drop pushes the earlier ones outwards, then a comb is drawn through.
        const drops = [], life = 15, slot = 38, now = t * 1.6 + 40;
        for (let k = 0; k < slot; k++) { const age = fract(now / (slot * 0.62) + k / slot) * life, turn = Math.floor(now / (slot * 0.62) + k / slot), id = k * 13 + turn * 97 + seed; drops.push({ age, id, k, x: W * (0.08 + 0.84 * rnd(id)), y: H * (0.06 + 0.88 * rnd(id + 3)), r: U * (0.06 + 0.15 * rnd(id + 7) ** 1.6) * (1 + (k % 3 ? 0 : push * 0.05)) * ease(age / 1.3) * (1 - ease((age - life + 1.6) / 1.6)) }); }
        drops.sort((a, b) => b.age - a.age); const rings = [];
        for (const q of drops) { if (q.r < 1) continue; const r2 = q.r * q.r; for (const ring of rings) for (const v of ring.pts) { const x = v[0] - q.x, y = v[1] - q.y, s = Math.sqrt(1 + r2 / (x * x + y * y + 0.01)); v[0] = q.x + x * s; v[1] = q.y + y * s; } const n = 108; rings.push({ q, pts: Array.from({ length: n }, (_, i) => [q.x + Math.cos((i / n) * T) * q.r, q.y + Math.sin((i / n) * T) * q.r]) }); }
        const comb = (x, y) => { const a = Math.sin(y / U * 9 + t * 0.12) * U * 0.075 + Math.sin(y / U * 21 - t * 0.09) * U * 0.02, b = Math.sin((x + a) / U * 7 - t * 0.1) * U * 0.085; return [x + a, y + b]; };
        rings.forEach(({ q, pts }) => { const kind = q.k % 5; shape(pts.map(([x, y]) => comb(x, y))); g.globalAlpha = A; g.fillStyle = kind === 0 ? d : kind === 1 ? tint(c, c, 0, -0.62) : kind === 2 ? c : kind === 3 ? tint(d, '#fff6e2', 0.72) : tint(c, c, 0, -0.35); g.fill(); g.strokeStyle = tint(d, '#fff6e2', 0.6); g.globalAlpha = A * 0.3; g.lineWidth = Math.max(0.5, U * 0.0014); g.stroke(); });
      } else if (look === 1) {
        const layers = 8, open = 0.9 + push * 0.06 + hit * 0.05;
        for (let k = 0; k < layers; k++) { const u = k / (layers - 1), petals = 9 - (k % 3), r = U * 0.5 * (1 - u * 0.84) * open, turn = t * (k % 2 ? 0.05 : -0.04) + k * 0.37, pts = Array.from({ length: 181 }, (_, i) => { const a = (i / 180) * T, f = 0.84 + 0.16 * Math.pow(Math.abs(Math.cos((a * petals) / 2)), 0.7) + 0.02 * Math.sin(a * 3 + t * 0.4 + k); return [cx + Math.cos(a + turn) * r * f, cy + Math.sin(a + turn) * r * f]; });
          g.save(); g.translate(U * 0.006, U * 0.011); shape(pts); g.fillStyle = '#000'; g.globalAlpha = A * 0.3; g.fill(); g.restore(); shape(pts); g.globalAlpha = A; g.fillStyle = k === layers - 1 ? tint(d, '#fff6e2', 0.7) : k % 2 ? tint(d, d, 0, -0.22 + u * 0.28) : tint(c, c, 0, -0.34 + u * 0.42); g.fill(); g.strokeStyle = '#fff'; g.globalAlpha = A * 0.16; g.lineWidth = Math.max(0.5, U * 0.0014); g.stroke(); }
      } else {
        // Pigment settles in thin washes and gathers where each one dried.
        for (let b = 0; b < 6; b++) { const age = fract(t / 11 + b / 6), turn = Math.floor(t / 11 + b / 6), id = b * 17 + turn * 53 + seed, x = W * (0.16 + 0.68 * rnd(id)), y = H * (0.18 + 0.64 * rnd(id + 4)), size = U * (0.24 + 0.16 * rnd(id + 8)) * (0.25 + 0.75 * Math.pow(clamp(age / 0.75), 0.5)) * (1 + push * 0.04), show = ease(age / 0.1) * (1 - ease((age - 0.78) / 0.22)), main = b % 3 === 1 ? d : c;
          for (let k = 0; k < 9; k++) { const pts = Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * T, ro = 1 + 0.17 * Math.sin(a * 3 + id + k * 0.5) + 0.1 * Math.sin(a * 7 - id * 2 + k) + 0.045 * Math.sin(a * 17 + k * 3 + id) + 0.02 * Math.sin(a * 39 + k * 5); return [x + Math.cos(a) * size * ro * (1 - k * 0.075), y + Math.sin(a) * size * ro * (1 - k * 0.075)]; }); shape(pts); g.fillStyle = tint(main, k % 3 ? main : b % 3 === 1 ? c : d, k % 3 ? 0 : 0.35, 0.05); g.globalAlpha = A * 0.13 * show; g.fill(); if (k < 4) { g.strokeStyle = tint(main, main, 0, 0.2); g.globalAlpha = A * (0.42 - k * 0.09) * show; g.lineWidth = U * (0.0042 - k * 0.0007); g.stroke(); } }
          for (let k = 0; k < 9; k++) { const a = rnd(id + k * 3) * T, r = size * (1.1 + rnd(id + k) * 0.5); disc(x + Math.cos(a) * r, y + Math.sin(a) * r, U * 0.009 * rnd(id + k * 5), main, 0.5 * show); } }
      }
    } else if (l.shape === 'sparks') {
      if (look === 0) {
        const n = Math.round(90 + density * 130);
        for (let j = 0; j < n; j++) { const z = 0.15 + 0.85 * rnd(j + seed) ** 1.7, warm = j % 4 ? d : c, where = (at) => [W * (rnd(j * 2 + seed) * 1.1 - 0.05) + Math.sin(at * (0.35 + z * 0.3) + j) * U * 0.1 * z + Math.sin(at * 0.9 + j * 2) * U * 0.03, H * (fract(rnd(j + 40) + at * (0.012 + z * 0.02)) * 1.1 - 0.05) + Math.cos(at * 0.7 + j) * U * 0.03], on = Math.pow(0.5 + 0.5 * Math.sin(t * (1.2 + rnd(j + 9)) + j * 2.4), 2) * (0.55 + 0.45 * z) + hit * 0.4 * (j % 3 === 0 ? 1 : 0.3);
          for (let k = 5; k > 0; k--) { const q = where(t - k * 0.09); disc(q[0], q[1], U * 0.0035 * z * (1 - k / 7), warm, on * 0.3 * (1 - k / 6)); }
          const q = where(t); glow(q[0], q[1], U * (0.018 + z * 0.05) * (1 + hit * 0.4), warm, clamp(on * 0.6)); disc(q[0], q[1], U * (0.0022 + z * 0.0052), tint(warm, warm, 0, 0.45), clamp(0.2 + on)); }
      } else if (look === 1) {
        const n = Math.round(150 + density * 220), floor = H * 0.86;
        for (let j = 0; j < n; j++) { const z = 0.2 + 0.8 * rnd(j + seed), speed = 0.5 + z * 0.8, life = fract(rnd(j + 40) + t * speed * 0.42), run = Math.floor(rnd(j + 40) + t * speed * 0.42), ground = floor + (z - 0.6) * H * 0.22, x0 = W * (rnd(j * 2 + run * 7 + seed) * 1.35 - 0.05), fall = life / 0.82, len = U * (0.05 + z * 0.1), y = fall * ground, x = x0 - y * 0.24, colour = j % 5 ? c : d;
          if (fall < 1) { const q = g.createLinearGradient(x + len * 0.24, y - len, x, y); q.addColorStop(0, 'transparent'); q.addColorStop(1, tint(colour, colour, 0, 0.2)); g.strokeStyle = q; g.globalAlpha = A * (0.25 + z * 0.65); g.lineWidth = U * (0.0012 + z * 0.0026); g.beginPath(); g.moveTo(x + len * 0.24, y - len); g.lineTo(x, y); g.stroke(); }
          else { const u = (life - 0.82) / 0.18, px = x0 - ground * 0.24; g.strokeStyle = colour; g.globalAlpha = A * (1 - u) * z; g.lineWidth = U * 0.002; g.beginPath(); g.ellipse(px, ground, U * (0.006 + u * 0.045 * z) * (1 + hit * 0.5), U * (0.002 + u * 0.012 * z), 0, 0, T); g.stroke(); } }
      } else {
        const q = g.createLinearGradient(0, H, 0, H * 0.35); q.addColorStop(0, d); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.globalAlpha = A * (0.2 + push * 0.12 + hit * 0.16); g.fillRect(0, H * 0.35, W, H * 0.65);
        const n = Math.round(150 + density * 200);
        for (let j = 0; j < n; j++) { const z = 0.2 + 0.8 * rnd(j + seed) ** 1.5, rate = 0.07 + z * 0.12, life = fract(rnd(j + 40) + t * rate), run = Math.floor(rnd(j + 40) + t * rate), where = (u) => [W * (rnd(j * 2 + run * 5 + seed) * 1.1 - 0.05) + Math.sin(u * 8 + j) * U * (0.03 + u * 0.09), H * (1.04 - u * (0.55 + 0.6 * rnd(j + 70)))], a = where(life), b = where(Math.max(0, life - 0.02 - z * 0.012)), on = Math.min(1, life * 9) * Math.pow(1 - life, 0.7) * (0.7 + 0.3 * Math.sin(t * 9 + j)) * (1 + hit * 0.4), hot = tint(d, life < 0.35 ? '#fff3c9' : c, life < 0.35 ? 0.65 - life : (life - 0.35) * 0.9);
          glow(a[0], a[1], U * (0.012 + z * 0.03), hot, clamp(on * 0.5)); g.strokeStyle = hot; g.globalAlpha = A * clamp(on); g.lineWidth = U * (0.0016 + z * 0.0042) * (1 - life * 0.6); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(a[0], a[1]); g.stroke(); }
      }
    } else if (l.shape === 'branches') {
      const life = fract(t / 16), grow = clamp(0.72 + life / 0.6) * 9, fade = 1 - ease((life - 0.9) / 0.1), leaves = [];
      const grown = (x, y, len, a, level, id, top) => {
        const reveal = ease(grow - level); if (level > top || reveal <= 0) return;
        const sway = Math.sin(t * 0.5 + id * 0.7 + level * 0.6) * 0.012 * level * (1 + push), aa = a + sway, x2 = x + Math.cos(aa) * len * reveal, y2 = y + Math.sin(aa) * len * reveal, w = U * (look === 1 ? 0.017 : 0.026) * Math.pow(0.68, level), bow = (rnd(id + 3) - 0.5) * len * (look === 1 ? 0 : 0.22);
        g.strokeStyle = tint(look === 0 ? d : c, d, clamp(level / top) * 0.75, look === 1 ? 0.2 * hit : (look === 0 ? -0.42 : -0.18) + level * 0.03); g.globalAlpha = A * fade; g.lineWidth = Math.max(0.6, w); g.beginPath(); g.moveTo(x, y);
        if (look === 1) { const kx = (rnd(id + 5 + Math.floor(t * 3)) - 0.5) * len * 0.3; g.lineTo(x + (x2 - x) * 0.45 - Math.sin(aa) * kx, y + (y2 - y) * 0.45 + Math.cos(aa) * kx); g.lineTo(x2, y2); } else g.quadraticCurveTo((x + x2) / 2 - Math.sin(aa) * bow, (y + y2) / 2 + Math.cos(aa) * bow, x2, y2); g.stroke();
        if (level > top - 3 && reveal > 0.8) leaves.push([x2, y2, aa, id, level]);
        const spread = look === 1 ? 0.44 : look === 2 ? 0.5 : 0.42, n = level === top - 1 || (look === 0 && level === 1) ? 3 : 2;
        for (let k = 0; k < n; k++) { const kid = id * 3.1 + k * 7.7 + 1; grown(x2, y2, len * (0.7 + rnd(kid) * 0.14), aa + (k - (n - 1) / 2) * spread * (n === 3 ? 0.85 : 1.35) + (rnd(kid + 2) - 0.5) * 0.3, level + 1, kid, top); }
      };
      if (look === 2) for (let k = 0; k < 7; k++) grown(W * (0.04 + k * 0.155), H * 1.03, H * (0.13 + 0.07 * rnd(k + seed)), -Math.PI / 2, 0, k * 5 + seed, 6);
      else grown(cx, H * 1.02, H * (look === 1 ? 0.24 : 0.22), -Math.PI / 2, 0, seed, look === 1 ? 8 : 7);
      for (const [x, y, a, id, level] of leaves) {
        const v = push * (0.5 + rnd(id)), r = U * (look === 0 ? 0.015 + rnd(id + 1) * 0.015 : 0.009 + rnd(id + 1) * 0.009) * (0.8 + v * 0.8 + hit * 0.25);
        if (look === 0) { g.save(); g.translate(x, y); g.rotate(a + (rnd(id + 8) - 0.5) * 1.6 + Math.sin(t * 1.3 + id) * 0.12); g.fillStyle = tint(c, d, rnd(id + 4) > 0.82 ? 0.85 : rnd(id + 4) * 0.25, rnd(id + 6) * 0.45 - 0.2); g.globalAlpha = A * fade * 0.95; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 1.1, -r * 0.95, r * 2.4, 0); g.quadraticCurveTo(r * 1.1, r * 0.95, 0, 0); g.fill(); g.restore(); }
        else if (look === 1) { glow(x, y, r * 2.2, d, 0.35 * fade * (0.5 + v)); disc(x, y, r * 0.24, tint(d, d, 0, 0.6), fade); }
        else if (level > 4) { disc(x, y, r * 0.62, tint(d, c, rnd(id) > 0.6 ? 1 : 0, 0.15), 0.95 * fade); disc(x - r * 0.15, y - r * 0.18, r * 0.2, '#fff', 0.5 * fade); }
      }
    }
    g.restore();
  }

  // A river of points: thick in the middle, thinner towards its edges, with a few bright ones carried along.
  function particles(g, l, size, clock) {
    const A = g.globalAlpha, c = g.fillStyle, d = l.secondColour && l.secondColour !== c ? l.secondColour : l.color || '#e5b95d', look = l.substyle === 'angular' ? 1 : l.substyle === 'woven' ? 2 : 0, lanes = look === 2 ? 3 : look === 1 ? 1 : 2, n = Math.round(620 + (l.density ?? 0.5) * 620), wide = l.size > 0.8 ? 1.35 : 1.05, seed = (l.variant || 0) * 0.013;
    g.save();
    for (let i = 0; i < n * lanes; i++) {
      const lane = i % lanes, u = fract(rnd(i * 1.7 + seed) + clock * (0.018 + 0.03 * rnd(i + 3))), spread = (rnd(i + 11) + rnd(i + 23) + rnd(i + 37) - 1.5) / 1.5, z = rnd(i + 51); let x, y, near;
      if (look === 1) { const a = u * T * 3, k = 0.23 + 0.09 * Math.cos((a * 5) / 3 + clock * 0.2) + spread * 0.022, turn = clock * 0.12; x = Math.cos(a + turn) * k * size * 1.35; y = Math.sin(a + turn) * k * size * 0.92; near = 0.5 + 0.5 * Math.sin((a * 5) / 3 + clock * 0.2); }
      else { const phase = u * T * 1.35 + clock * 0.3 + (lane * T) / lanes, swell = 0.55 + 0.45 * Math.sin(u * 7 - clock * 0.22 + lane * 2); x = (u - 0.5) * size * wide; y = Math.sin(phase) * size * (look === 2 ? 0.15 : 0.12) + Math.sin(u * 5 + clock * 0.15 + lane) * size * 0.05 + spread * size * (look === 2 ? 0.026 : 0.075) * swell; near = look === 2 ? 0.5 + 0.5 * Math.cos(phase) : z; }
      const core = 1 - Math.min(1, Math.abs(spread)), twinkle = 0.65 + 0.35 * Math.sin(clock * 3 + i * 1.9), big = i % 41 === 0, r = size * (0.0016 + 0.0034 * near * core + (big ? 0.0044 : 0));
      g.globalAlpha = A * clamp((0.26 + 0.7 * near * core + (big ? 0.4 : 0)) * twinkle); g.fillStyle = (look === 0 ? lane : i % 5 === 0) ? d : c; g.beginPath(); g.arc(x, y, r, 0, T); g.fill();
      if (big) { g.globalAlpha = A * 0.16 * twinkle; g.beginPath(); g.arc(x, y, r * 3.2, 0, T); g.fill(); }
    }
    g.restore(); return true;
  }

  // Planets on real rings: banded worlds, moons with their own small orbits, and a comet's tail behind each.
  function orbits(g, l, size, clock) {
    const A = g.globalAlpha, c = g.strokeStyle, d = l.secondColour || l.color || '#e7b965', look = l.substyle === 'angular' ? 1 : l.substyle === 'woven' ? 2 : 0, R = size * 0.49, count = Math.max(4, l.ringCount || 5), flat = look === 1 ? 0.4 : look === 2 ? 0.34 : 0.92;
    g.save(); g.lineCap = 'round';
    if (look !== 1) for (let i = 0; i < 72; i++) { const a = (i / 72) * T, on = i % 6 === 0; if (look === 2) break; g.strokeStyle = on ? d : c; g.globalAlpha = A * (on ? 0.8 : 0.35); g.lineWidth = Math.max(0.5, size * 0.0018); g.beginPath(); g.moveTo(Math.cos(a) * R * 1.03, Math.sin(a) * R * 1.03 * flat); g.lineTo(Math.cos(a) * R * (on ? 1.085 : 1.06), Math.sin(a) * R * (on ? 1.085 : 1.06) * flat); g.stroke(); }
    for (let k = 1; k <= count; k++) {
      const r = R * (0.3 + (0.7 * k) / count), lean = look === 2 ? (k / count) * Math.PI + clock * 0.05 : look === 1 ? -0.5 : 0, go = clock * (0.42 / Math.sqrt(k)) * (look === 2 && k % 2 ? -1 : 1) + k * 2.2, main = k % 2 ? d : c, spot = (a) => [Math.cos(a) * r, Math.sin(a) * r * flat];
      g.save(); g.rotate(lean); g.strokeStyle = main; g.globalAlpha = A * 0.45; g.lineWidth = Math.max(0.6, size * 0.0026); g.beginPath(); g.ellipse(0, 0, r, r * flat, 0, 0, T); g.stroke();
      if (look === 1) for (let j = 0; j < 40; j++) { const a = (j / 40) * T + go * 0.4, q = spot(a), w = 1 + size * 0.012 / r; g.globalAlpha = A * 0.55; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] * w, q[1] * w); g.stroke(); }
      const way = look === 2 && k % 2 ? 1 : -1; for (let j = 26; j > 0; j--) { const q = spot(go + way * j * 0.032); g.globalAlpha = A * 0.55 * (1 - j / 27); g.fillStyle = main; g.beginPath(); g.arc(q[0], q[1], size * 0.0085 * (1 - j / 30), 0, T); g.fill(); }
      const [x, y] = spot(go), w = size * (0.015 + 0.013 * rnd(k * 7)); g.globalAlpha = A; g.fillStyle = main; g.beginPath(); g.arc(x, y, w, 0, T); g.fill(); g.save(); g.clip(); g.fillStyle = '#000'; g.globalAlpha = A * 0.28; g.beginPath(); g.arc(x + w * 0.5, y + w * 0.4, w * 1.05, 0, T); g.fill(); g.restore();
      const mx = x + Math.cos(clock * 1.3 + k) * w * 1.9, my = y + Math.sin(clock * 1.3 + k) * w * 1.2; g.globalAlpha = A * 0.9; g.fillStyle = k % 2 ? c : d; g.beginPath(); g.arc(mx, my, w * 0.24, 0, T); g.fill(); g.restore();
    }
    g.restore(); return true;
  }

  const api = { draw, wants, particles, orbits, kinds, above };
  if (node) { module.exports = api; return; }
  root.PulseLivingFields = api;
  for (const one of [root.PulseVocabulary, root.PulseFields, root.PulseNewFields]) { const before = one.paint; one.paint = (g, l, p, t, r) => (wants(l, p) ? draw(g, l, p, t, r) : before(g, l, p, t, r)); }
  const old = root.PulseVocabulary.legacy;
  root.PulseVocabulary.legacy = (g, l, size, clock) => (l.redraw && l.shape === 'particles' ? particles(g, l, size, clock) : l.redraw && l.shape === 'rings' && l.family === 'Orbit studies' ? orbits(g, l, size, clock) : old(g, l, size, clock));
})(typeof window !== 'undefined' ? window : globalThis);
