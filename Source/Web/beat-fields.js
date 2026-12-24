// SPDX-License-Identifier: MIT
// Looks built from the beats themselves. Every picture depends only on the track, the time and the layer, so replay is exact.
(function (root) {
  'use strict';
  const T = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), fract = (v) => v - Math.floor(v);
  const rnd = (v) => fract(Math.sin(v * 127.1 + 311.7) * 43758.5453);
  const out = (v) => 1 - Math.pow(1 - clamp(v), 3);
  const kinds = ['shockwaves', 'lightwall', 'poster', 'sunburst', 'confetti'];

  // Beats that landed in the last `life` seconds, newest first. Without music the film's own tempo is the beat.
  function recent(p, song, life, bypass) {
    const start = p.audioStart || 0, list = bypass || p.manualTempo ? null : p.analysis?.beats, found = [];
    const gather = (at, shift) => {
      if (list?.length) {
        let lo = 0, hi = list.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].time <= at) lo = mid + 1; else hi = mid; }
        for (let i = lo - 1; i >= 0 && at - list[i].time < life; i--) found.push({ index: i, age: at - list[i].time, strength: clamp(list[i].strength ?? 1, 0.25, 1) });
      } else {
        const period = 60 / (p.bpm || 120), first = start + (p.beatOffset || 0);
        for (let i = Math.floor((at - first) / period + 1e-6); i >= 0 && at - first - i * period < life; i--) found.push({ index: i, age: Math.max(0, at - first - i * period), strength: i % 4 ? 0.7 : 1 });
      }
      return shift;
    };
    gather(song, 0);
    // A looping film carries the end of its last bar over the join.
    if (p.loop && p.duration && song - start < life) {
      const from = found.length, wrapped = song + p.duration;
      gather(wrapped, 1);
      const seen = new Set(found.slice(0, from).map((b) => b.index));
      for (let i = found.length - 1; i >= from; i--) if (seen.has(found[i].index)) found.splice(i, 1);
    }
    return found;
  }
  function level(p, at, band) {
    const a = p.analysis;
    if (!a?.step) return 0.35 + 0.3 * Math.sin(at * 2.1 + band * 0.7) * Math.sin(at * 0.9 + band * 1.9);
    const i = clamp(Math.floor(at / a.step), 0, 1e7), row = a.spectrum?.[Math.min(i, a.spectrum.length - 1)];
    if (row) return clamp(row[band % row.length] || 0);
    const from = band < 5 ? a.bass : band > 10 ? a.treble : a.energy;
    return clamp(from?.[Math.min(i, from.length - 1)] || 0);
  }

  function paint(g, l, p, time) {
    const frame = l.coverage === 'frame', W = frame ? p.width : l.size * p.width, H = frame ? p.height : W * 0.75, U = Math.min(W, H), R = Math.hypot(W, H) / 2;
    const still = l.bypass?.motion ? 0 : 1, calm = 1 - (p.restraint || 0) * 0.75, t = time * (l.flow ?? 1) * (p.motionSpeed || 1) * calm * still;
    const song = l.absoluteClock ?? time + (p.audioStart || 0), look = l.substyle === 'angular' ? 1 : l.substyle === 'woven' ? 2 : 0;
    const A = g.globalAlpha, c = l.color, d = l.secondColour || c, seed = (l.variant || 0) * 0.013 + 1, density = l.density ?? 0.5, detail = l.detail ?? 0.5;
    const cx = W * (l.perspectiveX ?? 0.5), cy = H * (l.perspectiveY ?? 0.5), beats = (life) => recent(p, song, life, l.bypass?.music);
    const last = beats(4)[0] || { index: 0, age: 4, strength: 0.5 }, hit = last.strength * Math.exp(-last.age * 6) * calm, step = out(last.age / 0.28);
    const fill = (colour, alpha) => { g.fillStyle = colour; g.globalAlpha = A * clamp(alpha); };
    g.save();
    if (!frame) g.translate(-W / 2, -H / 2);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();

    if (l.shape === 'shockwaves') {
      const life = 1.5 + (1 - density) * 1.6;
      const outline = (x, y, r, turn) => {
        g.beginPath();
        if (look === 1) for (let k = 0; k <= 6; k++) { const a = (k / 6) * T + turn; k ? g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        else g.arc(x, y, r, 0, T);
        g.closePath();
      };
      const origin = (b) => (look === 2 ? [W * (0.18 + 0.64 * rnd(b.index * 3 + seed)), H * (0.2 + 0.6 * rnd(b.index * 5 + seed + 9))] : [cx, cy]);
      for (const b of beats(life).reverse()) {
        const u = b.age / life, [x, y] = origin(b), r = U * 0.09 + out(u) * R * (look === 2 ? 0.75 : 1.15), turn = b.index * 0.26 + t * 0.1, colour = b.index % 2 ? d : c;
        fill(colour, (1 - u) ** 3 * 0.16); outline(x, y, r, turn); g.fill();
        g.lineWidth = Math.max(0.6, U * (0.004 + 0.075 * b.strength * (1 - u) ** 2.2));
        g.strokeStyle = colour; g.globalAlpha = A * (1 - u) ** 0.8; g.stroke();
        const echoes = Math.round(detail * 3);
        for (let e = 1; e <= echoes; e++) { const inner = r - U * 0.045 * e * (0.5 + u); if (inner < U * 0.06) break; g.lineWidth = Math.max(0.5, U * 0.004 * (1 - u)); g.globalAlpha = A * (1 - u) * 0.5; outline(x, y, inner, turn - e * 0.06); g.stroke(); }
      }
      if (look !== 2) { fill(c, 0.95); outline(cx, cy, U * (0.085 + 0.05 * hit), last.index * 0.26 + step * 0.26); g.fill(); fill(d, 1); outline(cx, cy, U * (0.035 + 0.03 * hit), -t * 0.2); g.fill(); }
    } else if (l.shape === 'lightwall') {
      const cols = look === 2 ? 26 : look === 1 ? 14 : 16, cell = W / cols, rows = Math.max(3, Math.ceil(H / cell)), top = (H - rows * cell) / 2, gap = cell * 0.09;
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const id = col + row * 61, fromMiddle = Math.abs(row - (rows - 1) / 2) / (rows / 2);
        let on, colour;
        if (look === 1) {
          const b = beats(1.6)[0] || last, picked = (col + row + b.index) % 2 === 0, big = rnd(id + b.index * 17 + seed) > 0.72;
          on = (picked ? 0.95 : big ? 0.7 : 0) * Math.exp(-b.age * 3.2) * (0.5 + 0.5 * b.strength); colour = big ? d : c;
        } else if (look === 2) {
          const away = Math.abs(col - (cols - 1) / 2) / (cols / 2), band = Math.floor((1 - (row + 0.5) / rows) * 15);
          on = Math.pow(level(p, Math.max(0, song - away * 1.4), band), 1.6) * (1.15 - away * 0.6); colour = band > 9 ? d : c;
        } else {
          const band = Math.floor(Math.abs(col - (cols - 1) / 2) * 1.9), v = level(p, song, band);
          on = clamp((v * 1.12 - fromMiddle) * 4 + 0.12 * v) * (1 - fromMiddle * 0.25); colour = fromMiddle > 0.62 ? d : c;
        }
        const s = cell - gap * 2, grow = 0.72 + 0.28 * clamp(on * 1.4);
        fill(c, 0.07); g.beginPath(); g.roundRect(col * cell + gap, top + row * cell + gap, s, s, s * 0.14); g.fill();
        if (on > 0.02) { fill(colour, on); const z = s * grow; g.beginPath(); g.roundRect((col + 0.5) * cell - z / 2, top + (row + 0.5) * cell - z / 2, z, z, z * (look === 2 ? 0.5 : 0.14)); g.fill(); }
      }
    } else if (l.shape === 'poster') {
      // A sheet of large cut shapes. Each beat turns a few of them to a new cut.
      const cols = density > 0.62 ? 6 : 4, cell = W / cols, rows = Math.ceil(H / cell), top = (H - rows * cell) / 2;
      const choice = (id, k) => { let at = k; while (at > 0 && rnd(id * 7.3 + at * 13.1 + seed) > 0.34) at--; return { at, shape: Math.floor(rnd(id * 3.7 + at * 5.9 + seed) * 6), turn: Math.floor(rnd(id * 9.1 + at * 2.3 + seed) * 4), swap: rnd(id * 1.9 + at * 8.7 + seed) > 0.5, plain: rnd(id * 4.1 + at * 6.7 + seed) } };
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const id = col + row * 17, now = choice(id, last.index), fresh = now.at === last.index ? step : 1, s = cell, front = now.swap ? d : c, back = now.swap ? c : d;
        g.save(); g.translate((col + 0.5) * cell, top + (row + 0.5) * cell);
        g.beginPath(); g.rect(-s / 2, -s / 2, s + 0.6, s + 0.6); g.clip();
        if (now.plain > 0.55) { fill(back, 1); g.fillRect(-s / 2, -s / 2, s + 1, s + 1); }
        const colour = now.plain > 0.55 ? front : now.plain > 0.28 ? front : back;
        g.rotate((now.turn - 1 + fresh) * (Math.PI / 2)); g.scale(0.4 + 0.6 * fresh, 0.4 + 0.6 * fresh); fill(colour, 1); g.beginPath();
        const h = s / 2;
        if (look === 1) {
          if (now.shape < 2) { g.moveTo(-h, -h); g.lineTo(h, -h); g.lineTo(-h, h); }
          else if (now.shape === 2) { g.moveTo(-h, h); g.lineTo(0, -h); g.lineTo(h, h); }
          else if (now.shape === 3) { g.moveTo(0, -h); g.lineTo(h, 0); g.lineTo(0, h); g.lineTo(-h, 0); }
          else if (now.shape === 4) for (let k = 0; k < 4; k++) g.rect(-h, -h + (k * s) / 4, s, s / 8);
          else g.rect(-h, -h, s, h);
        } else if (look === 2) {
          for (let k = 4; k > 0; k--) { const r = (s * k) / 4; fill(k % 2 ? colour : now.plain > 0.55 ? back : front, 1); g.beginPath(); if (now.shape < 3) { g.moveTo(-h, -h); g.arc(-h, -h, r, 0, Math.PI / 2); } else { g.moveTo(0, h); g.arc(0, h, r / 2, Math.PI, T); } g.closePath(); if (now.plain > 0.55 || k % 2) g.fill(); else { g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.fill(); g.restore(); } }
          g.beginPath();
        } else {
          if (now.shape < 2) { g.moveTo(-h, -h); g.arc(-h, -h, s, 0, Math.PI / 2); }
          else if (now.shape === 2) g.arc(0, 0, h * 0.86, 0, T);
          else if (now.shape === 3) { g.arc(-h, 0, h, -Math.PI / 2, Math.PI / 2); g.arc(0, 0, h, -Math.PI / 2, Math.PI / 2); g.lineTo(0, h); g.arc(-h, 0, 0, 0, 0.01); }
          else if (now.shape === 4) { g.moveTo(-h, 0); g.arc(0, 0, h, Math.PI, T); }
          else { g.moveTo(-h, -h); g.arc(-h, -h, s, 0, Math.PI / 2); g.moveTo(h, h); g.arc(h, h, h * 0.5, Math.PI, T); }
        }
        g.closePath(); g.fill(); g.restore();
      }
    } else if (l.shape === 'sunburst') {
      const rays = (look === 1 ? 10 : look === 2 ? 14 : 12) + Math.round(density * 6) * 2, x = look === 2 ? W * 0.12 : cx, y = look === 0 ? H * 0.86 : look === 2 ? H * 0.9 : cy, reach = Math.hypot(W, H) * 1.1, wedge = T / rays;
      const turn = (last.index + step) * wedge * 0.5 + t * 0.03, sun = U * (look === 1 ? 0.2 : look === 2 ? 0.3 : 0.3) * (1 + 0.16 * hit);
      const ring = (from, to, angle, colour, alpha) => { fill(colour, alpha); for (let k = 0; k < rays; k += 1) { if (k % 2) continue; const wide = look === 2 ? 0.35 + 0.65 * rnd(k + seed) : 1, a = k * wedge + angle; g.beginPath(); g.arc(x, y, to, a, a + wedge * wide * (1 + 0.3 * hit)); g.arc(x, y, from, a + wedge * wide * (1 + 0.3 * hit), a, true); g.closePath(); g.fill(); } };
      ring(sun * 1.12, reach, turn, d, 0.5 + 0.45 * hit + 0.1 * detail);
      if (look === 1) { ring(sun * 1.12, sun * 2.1, -turn + wedge, c, 0.95); ring(sun * 3, sun * 3.7, -turn, c, 0.55 + 0.4 * hit); }
      if (look === 2) ring(sun * 1.12, reach, -turn * 0.7, c, 0.28 + 0.3 * hit);
      fill(c, 1); g.beginPath(); g.arc(x, y, sun, 0, T); g.fill();
      if (look === 1) { fill(d, 1); g.beginPath(); g.arc(x, y, sun * (0.45 + 0.25 * hit), 0, T); g.fill(); }
    } else if (l.shape === 'confetti') {
      const life = 2.6, each = Math.round(26 + density * 60);
      for (const b of beats(life).reverse()) for (let i = 0; i < each * (0.4 + 0.6 * b.strength); i++) {
        const id = i * 1.37 + b.index * 91.7 + seed, side = (b.index + i) % 2, spread = rnd(id), force = 0.55 + 0.75 * rnd(id + 3), a = b.age;
        let x, y, vx, vy;
        if (look === 1) { x = side ? W : 0; y = H; const angle = (side ? Math.PI : 0) + (side ? 1 : -1) * (0.55 + spread * 0.75); vx = Math.cos(angle) * force * 1.25; vy = Math.sin(angle) * force * 1.35; }
        else { x = look === 2 ? W * (0.15 + 0.7 * rnd(b.index * 7 + seed)) : cx; y = look === 2 ? H * (0.2 + 0.45 * rnd(b.index * 11 + seed)) : cy; const angle = spread * T; vx = Math.cos(angle) * force; vy = Math.sin(angle) * force - 0.18; }
        const travel = (1 - Math.exp(-a * 2.4)) / 2.4, px = x + vx * travel * U * 1.75, py = y + vy * travel * U * 1.75 + a * a * U * (look === 0 ? 0.05 : 0.16), fade = clamp((life - a) / 0.8), size = U * (0.012 + 0.02 * rnd(id + 5)) * (0.7 + detail * 0.6);
        fill(i % 3 ? c : d, fade);
        if (look === 0) { g.beginPath(); g.arc(px, py, size * (0.75 + 0.5 * Math.exp(-a * 5)), 0, T); g.fill(); continue; }
        g.save(); g.translate(px, py); g.rotate(id + a * (2 + 5 * rnd(id + 8))); g.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(a * (4 + 5 * rnd(id + 9)))));
        if (look === 1) g.fillRect(-size * 1.4, -size * 0.55, size * 2.8, size * 1.1);
        else { g.beginPath(); const sides = 3 + (i % 3); for (let k = 0; k < sides; k++) { const q = (k / sides) * T; k ? g.lineTo(Math.cos(q) * size * 1.5, Math.sin(q) * size * 1.5) : g.moveTo(size * 1.5, 0); } g.closePath(); g.fill(); }
        g.restore();
      }
    }
    g.restore();
  }
  const api = { paint, kinds, recent };
  if (typeof module !== 'undefined') module.exports = api;
  else root.PulseBeatFields = api;
})(typeof window !== 'undefined' ? window : globalThis);
