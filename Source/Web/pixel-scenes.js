// SPDX-License-Identifier: MIT
// Five drawn pixel worlds. Each one is a stage: still artwork on layers, with light, weather, water and
// living things moving between them. Movement repeats a whole number of times per scene, so loops close.
(function (root) {
  'use strict';
  const W = 480, H = 270, TAU = Math.PI * 2;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const threshold = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const surface = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function generator(seed) { let n = 2166136261; for (const c of String(seed)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); n = n >>> 0 || 1; return () => { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; return (n >>> 0) / 4294967296; }; }

  // A small painter with hard edges and ordered dithering, so nothing is ever half a pixel.
  function painter() {
    const data = new Uint8ClampedArray(W * H * 4), known = new Map();
    const colour = (h) => { let v = known.get(h); if (!v) known.set(h, (v = rgb(h))); return v; };
    const px = (x, y, h) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const c = colour(h), i = (y * W + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; };
    const wipe = (x, y) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) data[(y * W + x) * 4 + 3] = 0; };
    const ramp = (x, y, list, v) => { const k = clamp(v) * (list.length - 1), i = Math.floor(k); px(x, y, list[Math.min(list.length - 1, i + (k - i > threshold(Math.round(x), Math.round(y)) ? 1 : 0))]); };
    const rect = (x, y, w, h, c) => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) px(x + a, y + b, c); };
    const shade = (x0, x1, y0, y1, list, f) => { for (let y = Math.round(y0); y < y1; y++) for (let x = Math.round(x0); x < x1; x++) ramp(x, y, list, f(x, y)); };
    const oval = (cx, cy, rx, ry, c) => { for (let y = -Math.ceil(ry); y <= ry; y++) { const s = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); for (let x = -s; x <= s; x++) typeof c === 'function' ? c(cx + x, cy + y, x / rx, y / ry) : px(cx + x, cy + y, c); } };
    const line = (x, y, xx, yy, c) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(xx - x), Math.abs(yy - y)))); for (let i = 0; i <= n; i++) px(x + ((xx - x) * i) / n, y + ((yy - y) * i) / n, c); };
    const poly = (pts, c) => { const ys = pts.map((p) => p[1]); for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) { const cuts = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if (ay <= y + 0.5 !== by <= y + 0.5) cuts.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax)); } cuts.sort((a, b) => a - b); for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.round(cuts[i]); x < cuts[i + 1]; x++) typeof c === 'function' ? c(x, y) : px(x, y, c); } };
    const canvas = () => { const c = surface(); c.getContext('2d').putImageData(new ImageData(data, W, H), 0, 0); return c; };
    return { px, wipe, ramp, rect, shade, oval, line, poly, canvas };
  }
  function noise(rnd, n = 64) { const v = Array.from({ length: n }, rnd); return (x) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return v[((i % n) + n) % n] * (1 - k) + v[(((i + 1) % n) + n) % n] * k; }; }

  /** Mountains lit from one side, with facets that follow the ridge and optional snow. */
  function range(P, rnd, base, height, step, list, snow = 0, light = 1) {
    const a = noise(rnd), b = noise(rnd), c = noise(rnd), top = (x) => base - height * (0.62 * Math.pow(a(x / step), 1.3) + 0.26 * b(x / (step * 0.36)) + 0.12 * c(x / (step * 0.12)));
    for (let x = 0; x < W; x++) { const y0 = top(x); for (let y = Math.round(y0); y <= base; y++) {
      const down = (y - y0) / height, at = x + (y - y0) * 0.55 * light, slope = (top(at + 3) - top(at - 3)) * light / 6;
      let v = 0.42 + slope * 0.55 - down * 0.5 + (b(x / 5 + y / 7) - 0.5) * 0.22;
      if (snow && y - y0 < height * snow * (0.35 + 0.9 * c(x / 6)) && y0 < base - height * 0.36) v = 0.86 + slope * 0.4; else v = Math.min(v, 0.72);
      P.ramp(x, y, list, v);
    } }
  }
  /** One heaped cloud with a flat, shaded underside. */
  function cloud(P, rnd, cx, base, w, h, list) {
    const puffs = Array.from({ length: Math.max(4, Math.round(w / 13)) }, (_, i, all) => { const u = (i + 0.5) / 1 / Math.max(4, Math.round(w / 13)), r = h * (0.32 + 0.5 * Math.sin(u * Math.PI) * (0.6 + 0.6 * rnd())); return [cx + (u - 0.5) * w * 0.86, r]; });
    for (let x = Math.floor(cx - w / 2); x <= cx + w / 2; x++) { let top = 0; for (const [px, r] of puffs) { const d = Math.abs(x - px) / (r * 1.25); if (d < 1) top = Math.max(top, r * Math.sqrt(1 - d * d) * 1.15); } if (top < 1) continue; for (let y = 0; y < top; y++) P.ramp(((x % W) + W) % W, base - y, list, (y / h) * 0.75 + (y / top) * 0.32 - (y > top - 1.6 ? -0.2 : 0)); }
  }
  function pine(P, x, base, h, dark, mid, lit, snow) {
    P.rect(x - 1, base - h * 0.16, 2, h * 0.18, dark);
    for (let y = 0; y < h * 0.9; y++) { const tier = (y / h) * 6.5, saw = tier - Math.floor(tier), half = (y / h) * h * 0.26 * (0.62 + 0.5 * saw) + 0.6; for (let k = -Math.round(half); k <= half; k++) { const u = k / Math.max(1, half); P.px(x + k, base - h + y, snow && saw < 0.3 && u > -0.7 ? snow : u > 0.45 && threshold(x + k, y) < 0.7 ? lit : u > -0.1 ? mid : dark); } }
  }
  function glowing(P, x, y, w, h, frame, warm, bright) { P.rect(x - 1, y - 1, w + 2, h + 2, frame); P.rect(x, y, w, h, warm); P.rect(x, y + Math.floor(h / 2), w, Math.ceil(h / 2), bright); if (w > 3) P.rect(x + Math.floor(w / 2), y, 1, h, frame); }
  function cottage(P, x, y, w, h, tones) {
    const { wall, wallDark, roof, roofLit, dark, warm, bright } = tones, rise = Math.round(h * 0.85);
    P.rect(x + w - 8, y - rise - 1, 4, rise, dark); P.rect(x + w - 9, y - rise - 2, 6, 2, wallDark);
    for (let r = 0; r < h; r++) P.rect(x, y + r, w, 1, r % 4 === 3 ? wallDark : wall);
    P.rect(x + Math.round(w * 0.66), y, w - Math.round(w * 0.66), h, wallDark);
    for (let r = 0; r < rise; r++) { const inset = Math.round((r / rise) * w * 0.24); P.rect(x - 3 + inset, y - r, w + 6 - inset * 2, 1, r === 0 ? dark : r % 4 === 0 ? dark : r > rise - 3 ? roofLit : roof); }
    glowing(P, x + 4, y + Math.round(h * 0.3), 5, 5, dark, warm, bright); glowing(P, x + Math.round(w * 0.72), y + Math.round(h * 0.3), 5, 5, dark, warm, bright);
    P.rect(x + Math.round(w * 0.42), y + h - 9, 6, 9, dark); P.px(x + Math.round(w * 0.42) + 4, y + h - 5, bright);
  }
  function moon(P, x, y, r, list, craters = true) { P.oval(x, y, r, r, (a, b, u, v) => P.ramp(a, b, list, 0.95 - (u * 0.35 + v * 0.45 + 0.25))); if (craters) for (const [a, b, s] of [[-0.4, -0.2, 0.2], [0.2, 0.32, 0.16], [0.1, -0.5, 0.12], [-0.25, 0.5, 0.12], [0.55, -0.05, 0.12]]) P.oval(x + a * r, y + b * r, s * r, s * r * 0.8, list[Math.max(0, list.length - 3)]); }
  const sprinkle = (rnd, n, x, y, w, h, extra = {}) => Array.from({ length: n }, () => ({ x: x + rnd() * w, y: y + rnd() * h, phase: rnd() * TAU, size: rnd(), role: rnd(), ...extra }));

  // ---- Moving parts shared by the worlds ----
  function tools(x) {
    const rect = (a, b, w, h, c, alpha = 1) => { x.globalAlpha = alpha; x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); x.globalAlpha = 1; };
    const line = (a, b, c, d, col, alpha = 1, thick = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(c - a), Math.abs(d - b)))); x.fillStyle = col; x.globalAlpha = alpha; for (let i = 0; i <= n; i++) x.fillRect(Math.round(a + ((c - a) * i) / n), Math.round(b + ((d - b) * i) / n), thick, thick); x.globalAlpha = 1; };
    const glow = (a, b, r, c, alpha) => { for (let k = 3; k > 0; k--) { const s = Math.round((r * k) / 3); x.globalAlpha = alpha * (0.5 - k * 0.12); x.fillStyle = c; for (let yy = -s; yy <= s; yy += 1) { const w = Math.floor(Math.sqrt(s * s - yy * yy)); x.fillRect(Math.round(a) - w, Math.round(b) + yy, w * 2 + 1, 1); } } x.globalAlpha = 1; };
    const ring = (a, b, r, c, alpha, squash = 1) => { x.fillStyle = c; x.globalAlpha = alpha; const n = Math.max(12, Math.round(r * 5)); for (let k = 0; k < n; k++) x.fillRect(Math.round(a + Math.cos((k / n) * TAU) * r), Math.round(b + Math.sin((k / n) * TAU) * r * squash), 1, 1); x.globalAlpha = 1; };
    const slide = (image, by) => { const d = ((Math.round(by) % W) + W) % W; x.drawImage(image, d, 0); if (d) x.drawImage(image, d - W, 0); };
    return { rect, line, glow, ring, slide };
  }
  /** Mirrors what stands above the waterline into the water, row by row, so everything has a living reflection. */
  function reflect(x, canvas, line, bottom, tint, m, strength = 0.5, squash = 1) {
    for (let y = line; y < bottom; y++) { const d = (y - line) / (bottom - line), from = Math.round(line - 1 - (y - line) * squash); if (from < 0) break; const shift = Math.round(Math.sin(y * 0.9 + m.turn(5)) * (0.6 + d * 2.6 + m.bass * 2) + Math.sin(y * 0.33 - m.turn(7)) * d * 2); x.drawImage(canvas, 0, from, W, 1, shift, y, W, 1); if (shift > 0) x.drawImage(canvas, 0, from, shift, 1, 0, y, shift, 1); else if (shift < 0) x.drawImage(canvas, W + shift, from, -shift, 1, W + shift, y, -shift, 1); x.globalAlpha = 1 - strength * (1 - d * 0.55); x.fillStyle = tint; x.fillRect(0, y, W, 1); x.globalAlpha = 1; }
  }
  function twinkle(D, stars, m, c) { for (const s of stars) D.rect(s.x, s.y, s.size > 0.92 ? 2 : 1, 1, c, 0.25 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(m.turn(2 + s.size * 4) + s.phase), 2)); }
  function glitter(D, list, m, line, c, cx, near) { for (const r of list) { const d = (r.y - line) / (H - line), wave = Math.sin(m.turn(2.5 + r.role * 2) + r.phase); if (wave < 0.35 - m.treble * 0.5) continue; const close = Math.abs(r.x - cx) < 6 + d * 46; D.rect(r.x + Math.sin(m.turn(6) + r.phase) * 2, r.y, 1 + r.size * 4 * (0.5 + d), 1, close ? near : c, close ? 0.8 : 0.28 + 0.2 * d); } }

  const worlds = {
    // 0 · A lighthouse on its rock, sweeping the bay.
    lighthouse(p, cols, tall) {
      const rnd = generator(p.seed + ':lighthouse'), back = painter(), sky1 = painter(), sky2 = painter(), mid = painter(), front = painter(), boat = painter();
      const T = (c, k, a = 0.2) => mix(c, cols[k], a), sea = 188, lx = 302, moonX = tall ? 256 : 148;
      const sky = [T('#0a1130', 2, 0.1), T('#13204a', 2, 0.12), T('#213a68', 2, 0.16), T('#3f6184', 2, 0.2), T('#8c8f97', 1, 0.3), T('#e2ab79', 1, 0.4)], gold = T('#ffd98a', 1, 0.3), cream = T('#fff3cf', 0, 0.3), coral = T('#d9604f', 1, 0.22), night = '#081022';
      back.shade(0, W, 0, sea, sky, (x, y) => Math.pow(y / sea, 1.35) + 0.1 * Math.exp(-(((x - moonX) ** 2 + (y - 58) ** 2) / 2600)));
      moon(back, moonX, 58, 19, [T('#c9a46f', 1), T('#ecd09a', 1), cream, '#fffbea'], true);
      range(back, rnd, sea, 34, 52, [T('#1b2f55', 2), T('#2a4a70', 2), T('#466c88', 2)], 0, -1);
      for (const [x, y, w, h] of [[60, 96, 120, 20], [226, 74, 92, 15], [420, 104, 150, 24]]) cloud(sky1, rnd, x, y, w, h, [T('#22355f', 2), T('#3d5a82', 2), T('#8a98a8', 0), T('#e8c7a0', 1)]);
      for (const [x, y, w, h] of [[20, 150, 170, 22], [190, 158, 130, 15], [380, 148, 190, 25], [480, 156, 120, 20]]) cloud(sky2, rnd, x, y, w, h, [T('#2c4570', 2), T('#5f7994', 2), T('#c7a892', 1), T('#ffdcaa', 1)]);
      // The rock: a broad stack with lit ledges, then the light, the keeper's house and the steps.
      const n1 = noise(rnd), n2 = noise(rnd), rockTop = (x) => 158 + Math.pow(Math.abs(x - 312) / 84, 3.2) * 32 + (n1(x / 9) - 0.5) * 5, stone = [night, T('#17233d', 2), T('#2c3f5a', 2), T('#5b6c7c', 0), T('#a79a88', 1)];
      for (let x = 222; x < 404; x++) { const y0 = rockTop(x); if (y0 > sea + 9) continue; const y1 = sea + 8 + Math.round(4 * Math.sin((x - 222) / 58) * 1.5 + n2(x / 5) * 3); for (let y = Math.round(y0); y < y1; y++) { const crack = n2(x / 7 + y / 19), ledge = Math.abs((y + n1(x / 14) * 9) % 11) < 1.2; mid.ramp(x, y, stone, 0.66 - (x - 262) / 260 - (y - y0) / 90 + (crack - 0.5) * 0.5 - (ledge ? 0.28 : 0)); } if (y0 < sea - 6) { mid.px(x, y0, T('#6f8a62', 2, 0.35)); mid.px(x, y0 + 1, T('#3d5a4e', 2, 0.3)); if (n2(x / 2.3) > 0.62) mid.px(x, y0 - 1, T('#8faa72', 2, 0.35)); } }
      cottage(mid, 326, 143, 32, 17, { wall: T('#cfc6b4', 0), wallDark: T('#7f8593', 0), roof: T('#873f43', 1, 0.15), roofLit: coral, dark: night, warm: gold, bright: cream });
      for (let y = 74; y < 161; y++) { const u = (y - 74) / 87, half = 6.5 + u * 5; for (let x = Math.ceil(lx - half); x <= lx + half; x++) { const k = (x - lx) / half, band = Math.floor(u * 5) % 2; mid.ramp(x, y, band ? [T('#5d2430', 1, 0.12), coral, T('#f39a78', 1)] : [T('#59657e', 0), T('#cfd0c8', 0), cream], 0.62 - k * 0.7); } }
      mid.rect(lx - 10, 72, 21, 2, night); mid.rect(lx - 10, 69, 21, 1, T('#8a93a0', 0)); for (let k = -10; k <= 10; k += 4) mid.rect(lx + k, 69, 1, 3, T('#8a93a0', 0)); mid.rect(lx - 5, 60, 11, 12, night); mid.rect(lx - 4, 61, 9, 9, gold); mid.poly([[lx - 7, 60], [lx + 8, 60], [lx + 1, 51]], coral); mid.rect(lx, 46, 1, 6, cream); for (const y of [92, 116]) glowing(mid, lx - 1, y, 3, 5, night, gold, cream); mid.rect(lx - 3, 151, 6, 9, night);
      for (let k = 0; k < 9; k++) mid.rect(276 - k * 5, 163 + k * 3, 7, 1, T('#d6c6a4', 1)); mid.rect(214, 188, 24, 2, T('#6c5a4e', 1)); for (const x of [216, 224, 233]) mid.rect(x, 190, 1, 6, night);
      boat.poly([[0, 20], [30, 20], [25, 27], [5, 27]], T('#7a3d3c', 1)); boat.rect(0, 19, 31, 1, cream); boat.rect(14, 0, 1, 20, T('#d8c7a4', 0)); boat.poly([[16, 1], [16, 17], [28, 17]], T('#e9e0c8', 0)); boat.poly([[13, 4], [13, 17], [5, 17]], T('#b9b5b0', 0)); boat.rect(25, 16, 2, 2, gold);
      const hx = noise(rnd), hill = (x) => 232 + Math.pow(clamp(x / 210), 1.5) * 52 - hx(x / 26) * 9, hill2 = (x) => 246 + Math.pow(clamp((W - x) / 150), 1.6) * 40 - hx(x / 22 + 9) * 8;
      for (let x = 0; x < W; x++) { const y0 = Math.min(hill(x), hill2(x)); for (let y = Math.round(y0); y < H; y++) front.ramp(x, y, [night, T('#0f1d30', 2), T('#1d3a41', 2)], 0.75 - (y - y0) / 20); if (y0 < H) for (let k = 0; k < 2; k++) { const h = 2 + rnd() * 7, lean = (rnd() - 0.4) * 4; front.line(x, y0, x + lean, y0 - h, rnd() > 0.72 ? T('#3f6b5a', 2) : night); } }
      for (const [x, y] of [[46, 226], [58, 229], [92, 233], [430, 239]]) { front.line(x, y + 6, x + 1, y - 6, night); front.oval(x + 1, y - 7, 2, 2, coral); front.px(x, y - 8, T('#ffb48a', 1)); }
      const art = { bg: back.canvas(), a: sky1.canvas(), b: sky2.canvas(), mid: mid.canvas(), boat: boat.canvas(), fg: front.canvas() }, stars = sprinkle(rnd, 70, 0, 4, W, 90), waves = sprinkle(rnd, 230, 0, sea + 2, W, H - sea), gulls = sprinkle(rnd, 5, 0, 0, 1, 1), tint = T('#0f2546', 2);
      return { focus: 302, art, draw(x, D, m) {
        x.drawImage(art.bg, 0, 0); twinkle(D, stars.filter((s) => Math.hypot(s.x - moonX, s.y - 58) > 26), m, cream); D.glow(moonX, 58, 40, gold, 0.16);
        D.slide(art.a, m.sway(16)); D.slide(art.b, m.sway(-9));
        // One turn of the lamp. It lengthens as it swings side on, and flares as it faces you.
        const turn = m.turn(9), side = Math.cos(turn), face = Math.max(0, Math.sin(turn)), power = 0.16 + 0.2 * m.beat;
        for (const way of [side, -side]) { const reach = Math.abs(way) * 330, dir = way < 0 ? -1 : 1; for (let k = 0; k < reach; k += 5) { const h = 2 + k * 0.085; D.rect(lx + dir * (5 + k) - (dir < 0 ? 4 : 0), 65 - h / 2 + k * 0.03, 5, h, gold, power * (1 - k / Math.max(1, reach))); D.rect(lx + dir * (5 + k) - (dir < 0 ? 4 : 0), 65 - h / 5 + k * 0.03, 5, h * 0.4, cream, power * (1 - k / Math.max(1, reach))); } }
        x.drawImage(art.mid, 0, 0); D.glow(lx, 65, 10 + face * 16 + m.beat * 6, gold, 0.5 + 0.5 * face); D.rect(lx - 3, 62, 7, 7, cream, 0.6 + 0.4 * face);
        for (const [i, g] of gulls.entries()) { const a = m.turn(16 + i * 3) + g.phase, gx = lx + Math.cos(a) * (46 + i * 13), gy = 98 + Math.sin(a) * 12 + i * 5, up = Math.sin(m.turn(0.9) + g.phase) > 0 ? -1 : 1; D.rect(gx - 2, gy + up, 2, 1, cream, 0.85); D.rect(gx, gy, 1, 1, cream, 0.85); D.rect(gx + 1, gy + up, 2, 1, cream, 0.85); }
        reflect(x, m.canvas, sea, H, tint, m, 0.62); x.drawImage(art.mid, 0, sea, W, 14, 0, sea, W, 14); glitter(D, waves, m, sea, T('#7fa2b8', 2), moonX, gold);
        for (let k = 0; k < 46; k++) { const fx = 226 + k * 3.8, wash = Math.sin(m.turn(3.5) + k * 0.7); if (wash > -0.2 - m.bass) D.rect(fx, sea + 9 + Math.sin((fx - 222) / 58) * 6 + wash * 1.5, 3, 1, cream, 0.75); }
        const by = 203 + Math.sin(m.turn(4)) * 1.6, bx = (tall ? 236 : 96) + m.sway(10); x.globalAlpha = 0.28; x.save(); x.translate(Math.round(bx), Math.round(by) + 54); x.scale(1, -1); x.drawImage(art.boat, 0, 0, 32, 28, 0, 0, 32, 28); x.restore(); x.globalAlpha = 1; x.drawImage(art.boat, 0, 0, 32, 28, Math.round(bx), Math.round(by), 32, 28); D.glow(bx + 26, by + 17, 5, gold, 0.6);
        x.drawImage(art.fg, 0, 0);
      } };
    },

    // 1 · Islands adrift above a sea of cloud.
    islands(p, cols, tall) {
      const rnd = generator(p.seed + ':islands'), back = painter(), banks = [painter(), painter(), painter()], T = (c, k, a = 0.2) => mix(c, cols[k], a);
      const night = '#130f2b', gold = T('#ffd48a', 1, 0.28), cream = T('#fff1d6', 0, 0.3), leaf = [T('#1d3b46', 2), T('#2f6a5c', 2, 0.3), T('#5da071', 2, 0.35), T('#c3d58a', 1, 0.3)], stone = [night, T('#2c2650', 2, 0.1), T('#54477a', 0, 0.12), T('#92719a', 1, 0.12), T('#d9a393', 1)];
      back.shade(0, W, 0, H, [T('#161238', 2, 0.08), T('#2b2560', 2, 0.1), T('#57407f', 0, 0.08), T('#a05f8b', 1, 0.12), T('#e8967f', 1, 0.2), T('#ffcf96', 1, 0.3)], (x, y) => Math.pow(y / 225, 1.15));
      const wx = tall ? 262 : 118, wy = 62; back.oval(wx, wy, 34, 34, (x, y, u, v) => back.ramp(x, y, [T('#3a2f6b', 0, 0.1), T('#7c5a94', 0, 0.12), T('#d48f92', 1), T('#ffd9b0', 1)], 0.55 - u * 0.5 - v * 0.25 + 0.12 * Math.sin(v * 13 + u * 2)));
      for (let k = 0; k < 900; k++) { const a = (k / 900) * TAU; for (let r = 46; r < 62; r += 1) { if (r > 53 && r < 55) continue; const x = wx + Math.cos(a) * r, y = wy + Math.sin(a) * r * 0.22 + Math.cos(a) * r * 0.2; if (Math.sin(a) < 0 && Math.hypot(x - wx, y - wy) < 34.5) continue; back.ramp(x, y, [T('#6e5088', 0, 0.1), T('#c98c9a', 1), cream], 0.3 + 0.35 * Math.sin(r * 1.7) + 0.2 * Math.cos(a)); } }
      const tones = [[T('#7b4f86', 0, 0.1), T('#c97f8f', 1), T('#ffc79c', 1), cream], [T('#5b4180', 0, 0.1), T('#a9688c', 1, 0.14), T('#f0a78e', 1), T('#ffe2ba', 1)], [T('#3b2f66', 2, 0.08), T('#734b80', 0, 0.1), T('#c98290', 1), T('#ffcfa6', 1)]];
      banks.forEach((P, i) => { for (let k = 0; k < 9; k++) cloud(P, rnd, k * 53.3 + rnd() * 26, 222 + i * 24, 96 + rnd() * 50, 22 + rnd() * 14, tones[i]); P.rect(0, 222 + i * 24, W, H, tones[i][0]); });
      // Each island hangs in its own layer, so it can float by itself.
      function island(cx, cy, rx, ry, depth, dress) {
        const P = painter(), n = noise(rnd), m = noise(rnd);
        for (let x = Math.ceil(cx - rx); x < cx + rx; x++) { const u = (x - cx) / rx, lip = Math.sqrt(Math.max(0, 1 - u * u)) * ry, hang = depth * Math.pow(1 - u * u, 0.8) * (0.42 + 0.75 * n(x / 7)) + 3; for (let y = 0; y < hang; y++) P.ramp(x, cy + lip * 0.8 + y, stone, 0.72 - u * 0.34 - (y / depth) * 0.72 + (m(x / 4 + y / 11) - 0.5) * 0.55); }
        P.oval(cx, cy, rx, ry, (x, y, u, v) => P.ramp(x, y, leaf, 0.56 + u * -0.1 + v * -0.18 + (m(x / 6 + y * 1.7) - 0.5) * 0.45)); for (let x = Math.ceil(cx - rx); x < cx + rx; x++) { const lip = Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)) * ry; for (let k = 0; k < 2 + rnd() * 5; k++) P.px(x, cy + lip + k, k < 2 ? leaf[1] : leaf[0]); if (rnd() > 0.93) for (let k = 0; k < 8 + rnd() * 16; k++) P.px(x + Math.sin(k * 0.5), cy + lip + k, leaf[k % 4 ? 1 : 2]); }
        dress(P); return { image: P.canvas(), x: cx, y: cy, phase: rnd() * TAU };
      }
      const blossom = [T('#6b2f5c', 0, 0.08), T('#b65c80', 1, 0.12), T('#f09aa0', 1, 0.18), T('#ffd6c8', 0, 0.2)];
      function tree(P, x, y, s, list) { for (let k = 0; k < 22 * s; k++) P.rect(x + Math.sin(k * 0.13) * 2 - 2 * s, y - k, 3 * s, 1, k % 5 ? night : T('#5c3c55', 1)); for (const [dx, dy, r] of [[-13, -24, 11], [12, -25, 12], [0, -34, 14], [-5, -22, 10], [18, -18, 7], [-20, -17, 7]]) P.oval(x + dx * s, y + dy * s, r * s, r * s * 0.75, (a, b, u, v) => { if (u * u + v * v > 0.82 && rnd() > 0.55) return; P.ramp(a, b, list, 0.55 - u * 0.24 - v * 0.42 + (rnd() - 0.5) * 0.3); }); }
      const main = island(300, 138, 84, 15, 62, (P) => { cottage(P, 318, 116, 30, 17, { wall: T('#ead8b8', 0), wallDark: T('#a98a90', 0), roof: T('#51417e', 0, 0.08), roofLit: T('#8f78ac', 0), dark: night, warm: gold, bright: cream }); tree(P, 268, 136, 1.25, blossom); P.oval(292, 145, 15, 4, T('#79c0c6', 2)); P.oval(290, 144, 10, 2, T('#c9eee2', 2)); for (let k = 0; k < 8; k++) P.rect(322 - k * 4, 136 + (k % 3), 3, 1, cream); P.rect(352, 126, 1, 10, night); P.rect(351, 124, 3, 3, gold); });
      const west = island(tall ? -200 : 104, tall ? 196 : 158, 38, 8, 34, (P) => { const x = tall ? -200 : 104, y = tall ? 194 : 156; P.poly([[x - 7, y], [x + 7, y], [x + 4, y - 27], [x - 4, y - 27]], T('#dcc9ae', 0)); P.poly([[x + 1, y], [x + 7, y], [x + 4, y - 27], [x + 1, y - 27]], T('#9a7f8d', 0)); P.poly([[x - 6, y - 26], [x + 7, y - 26], [x, y - 35]], T('#a04c5e', 1)); glowing(P, x - 2, y - 14, 3, 4, night, gold, cream); });
      const east = island(tall ? 352 : 428, tall ? 70 : 92, 30, 7, 28, (P) => { tree(P, tall ? 352 : 428, tall ? 69 : 91, 0.75, leaf); });
      const art = { bg: back.canvas(), main: main.image, west: west.image, east: east.image, fg: banks[2].canvas(), b0: banks[0].canvas(), b1: banks[1].canvas() }, stars = sprinkle(rnd, 90, 0, 2, W, 100), lamps = sprinkle(rnd, 15, 0, 0, W, 240), birds = sprinkle(rnd, 7, 0, 0, 30, 14), petals = sprinkle(rnd, 26, 232, 104, 90, 1);
      return { focus: 300, art, draw(x, D, m) {
        x.drawImage(art.bg, 0, 0); twinkle(D, stars.filter((s) => Math.hypot(s.x - wx, s.y - wy) > 62), m, cream);
        D.slide(art.b0, m.sway(20)); const lift = (i, a) => Math.round(Math.sin(m.turn(8 + i * 2) + i * 2) * a - m.bass * 2);
        const flock = m.along(26); for (const [i, b] of birds.entries()) { const bx = -40 + flock * (W + 90) + (i % 2 ? -1 : 1) * i * 5, by = 84 + i * 2.5 + Math.sin(m.turn(6) + b.phase) * 2, up = Math.sin(m.turn(0.8) + b.phase) > 0 ? -1 : 1; D.rect(bx - 2, by + up, 2, 1, night); D.rect(bx, by, 1, 1, night); D.rect(bx + 1, by + up, 2, 1, night); }
        x.drawImage(art.east, 0, lift(2, 3)); const wl = lift(1, 3); x.drawImage(art.west, 0, wl); const hub = [west.x, west.y - 28 + wl], spin = m.turn(7); for (let k = 0; k < 4; k++) { const a = spin + (k * TAU) / 4; D.line(hub[0], hub[1], hub[0] + Math.cos(a) * 15, hub[1] + Math.sin(a) * 15, cream); D.line(hub[0] + Math.cos(a) * 6 - Math.sin(a) * 2, hub[1] + Math.sin(a) * 6 + Math.cos(a) * 2, hub[0] + Math.cos(a) * 15 - Math.sin(a) * 2, hub[1] + Math.sin(a) * 15 + Math.cos(a) * 2, T('#d59aa0', 1), 0.9); }
        const ml = lift(0, 3); x.drawImage(art.main, 0, ml);
        // The pond spills over the edge and breaks into mist.
        for (let k = 0; k < 66; k++) { const d = k / 66, y = 150 + ml + k; for (let j = 0; j < 7; j++) { const wave = Math.sin(k * 0.55 - m.turn(1.1) + j * 1.9); if (d < 0.6 || (j * 7 + k * 3) % 10 > (d - 0.6) * 24) D.rect(289 + j + Math.sin(k * 0.12 + m.turn(5)) * d * 2, y, 1, 1, wave > 0.35 ? cream : T('#8fcfd4', 2), 0.95 - d * 0.45); } }
        D.glow(292, 214 + ml, 14 + m.bass * 6, cream, 0.35);
        for (const f of petals) { const u = m.along(9 + f.role * 5, f.phase / TAU); D.rect(f.x + u * 46 + Math.sin(u * 14 + f.phase) * 5, f.y + u * 96, 2, 1, f.role > 0.5 ? blossom[2] : blossom[3], 1 - u); }
        D.slide(art.b1, m.sway(-15));
        for (const l of lamps) { const u = m.along(18 + l.role * 12, l.phase / TAU), ly = 262 - u * 270, lx = l.x + Math.sin(u * 9 + l.phase) * 9, on = 0.55 + 0.45 * m.level(Math.floor(l.role * 14)); D.glow(lx, ly, 6, gold, on * 0.7); D.rect(lx - 1, ly - 2, 3, 4, gold, 0.95); D.rect(lx, ly - 1, 1, 2, cream); }
        D.slide(art.fg, m.sway(11));
      } };
    },

    // 2 · A wet causeway into a city that plays the spectrum.
    causeway(p, cols, tall) {
      const rnd = generator(p.seed + ':causeway'), back = painter(), front = painter(), car = painter(), T = (c, k, a = 0.2) => mix(c, cols[k], a), hy = 150, vx = 240;
      const night = '#0b0718', pink = T('#ff4f9a', 1, 0.16), gold = T('#ffc06a', 1, 0.3), cyan = T('#54e0e6', 2, 0.35), cream = T('#fff0dc', 0, 0.25);
      back.shade(0, W, 0, hy, [T('#0f0b2b', 2, 0.06), T('#251650', 2, 0.06), T('#572069', 1, 0.05), T('#a53377', 1, 0.08), T('#f0697a', 1, 0.12), T('#ffb173', 1, 0.2)], (x, y) => Math.pow(y / hy, 1.25));
      back.oval(vx, 112, 45, 45, (x, y, u, v) => { if (y > hy) return; const cut = v > -0.1 && (y - 108) % 7 < 1 + (y - 108) / 9; if (!cut) back.ramp(x, y, [T('#ff4a86', 1, 0.12), T('#ff8a63', 1, 0.15), T('#ffd27a', 1, 0.2), T('#fff0b0', 1, 0.2)], 0.52 - v * 0.72); });
      for (let x = 0; x < W; x++) { const h = 10 + 9 * Math.sin(x * 0.021 + 1) + 5 * Math.sin(x * 0.07); for (let y = hy - h; y < hy; y++) back.px(x, y, T('#4a1f5e', 2, 0.08)); }
      const towers = [], n = noise(rnd); for (const far of [1, 0]) for (let x = -6; x < W; ) { const w = Math.round(far ? 9 + rnd() * 10 : 14 + rnd() * 17), away = Math.abs(x + w / 2 - vx) / 240; if (!far && away < 0.17) { x += w; continue; } const h = Math.round((far ? 16 + 40 * n(x / 30) : 22 + 62 * n(x / 24 + 7)) * (0.65 + away * 0.7)), body = far ? T('#3a1b57', 2, 0.08) : T('#170d30', 2, 0.05), y = hy - h; back.rect(x, y, w - 1, h, body); back.rect(x + w - 2, y, 1, h, far ? T('#8c3a78', 1, 0.1) : T('#5a2a6c', 1, 0.1)); back.rect(x, y, w - 1, 1, far ? T('#a84a80', 1, 0.1) : T('#7c3a86', 1, 0.12)); if (rnd() > 0.55) { back.rect(x + Math.floor(w / 2), y - 9, 1, 9, body); towers.push({ mast: [x + Math.floor(w / 2), y - 10], phase: rnd() * TAU }); } if (!far) towers.push({ x: x + 2, y: y + 4, w: w - 5, h: h - 7, band: Math.floor(rnd() * 14), phase: rnd() * TAU, tone: rnd(), sign: rnd() > 0.6 && h > 40 }); x += w + (far ? 0 : Math.round(rnd() * 5)); }
      // Palms on both shoulders frame the drive.
      function palm(x, y, h, lean) { for (let k = 0; k < h; k++) front.rect(x + lean * Math.pow(k / h, 2), y - k, k < h * 0.5 ? 4 : 3, 1, k % 5 === 0 ? T('#3a1a4a', 1, 0.08) : night); const tx = x + lean + 1, ty = y - h; for (let f = 0; f < 9; f++) { const a = -Math.PI * (0.02 + f / 8 * 0.96), len = h * (0.34 + 0.1 * Math.sin(f * 2.4)); for (let k = 0; k < len; k++) { const u = k / len, px = tx + Math.cos(a) * k, py = ty + Math.sin(a) * k * 0.55 + u * u * len * 0.62; front.px(px, py, night); for (let q = 0; q < 6 * Math.sin(Math.PI * Math.min(1, u + 0.12)); q++) front.px(px + (Math.cos(a) > 0 ? -q * 0.25 : q * 0.25), py + q, q === 0 && f % 2 ? T('#5a2766', 1, 0.1) : night); } } }
      if (tall) { palm(166, 270, 128, 4); palm(311, 270, 142, -4); } else { palm(34, 270, 150, 16); palm(4, 270, 104, -6); palm(W - 44, 270, 164, -18); palm(W - 10, 270, 112, 7); }
      car.poly([[7, 9], [13, 1], [33, 1], [39, 9]], T('#2a1540', 2, 0.08)); car.poly([[11, 8], [15, 3], [31, 3], [35, 8]], T('#ff8f7a', 1, 0.15)); car.poly([[2, 11], [6, 8], [40, 8], [44, 11], [44, 20], [2, 20]], T('#2b1240', 2, 0.06)); car.rect(3, 9, 40, 1, pink); car.rect(4, 12, 11, 3, '#ff315e'); car.rect(31, 12, 11, 3, '#ff315e'); car.rect(18, 13, 10, 4, T('#e9d9c0', 0)); car.rect(4, 20, 8, 4, '#05030c'); car.rect(34, 20, 8, 4, '#05030c'); car.rect(4, 17, 38, 1, T('#6d3279', 1, 0.1));
      const art = { bg: back.canvas(), car: car.canvas(), fg: front.canvas() }, stars = sprinkle(rnd, 70, 0, 2, W, 60), waves = sprinkle(rnd, 170, 0, hy + 3, W, H - hy), tint = T('#1a0d38', 2, 0.08);
      return { focus: 240, art, draw(x, D, m) {
        x.drawImage(art.bg, 0, 0); twinkle(D, stars, m, cream); D.glow(vx, 112, 62 + m.bass * 10, pink, 0.16 + m.bass * 0.16);
        for (const b of towers) { if (b.mast) { D.rect(b.mast[0], b.mast[1], 1, 1, '#ff315e', 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(m.turn(2) + b.phase), 4)); continue; } const rows = Math.floor(b.h / 4), lit = 0.25 + 0.75 * m.level(b.band); for (let r = 0; r < rows; r++) for (let c = 0; c < b.w; c += 3) { const up = (rows - r) / rows <= lit, home = Math.sin(r * 12.9 + c * 7.7 + b.phase * 9) > 0.35; if (up) D.rect(b.x + c, b.y + r * 4, 2, 2, r === Math.ceil(rows * (1 - lit)) ? cream : b.tone > 0.5 ? cyan : pink, 0.92); else if (home) D.rect(b.x + c, b.y + r * 4, 2, 2, gold, 0.4); } if (b.sign) D.rect(b.x + b.w + 1, b.y, 2, 14, b.tone > 0.5 ? pink : cyan, Math.sin(m.turn(3) + b.phase) > -0.8 ? 0.95 : 0.25); }
        reflect(x, m.canvas, hy, H, tint, m, 0.55, 0.9); glitter(D, waves, m, hy, pink, vx, gold);
        // The road runs toward you: planks, lane lights and lamp posts share one depth.
        const half = (y) => 5 + (y - hy) * 1.42; for (let y = hy; y < H; y++) { const w = half(y), z = 60 / (y - hy + 1), stripe = Math.floor(z * 5 + m.along(1.1) * 2) % 2; D.rect(vx - w, y, w * 2, 1, stripe ? '#120a24' : '#170d2e'); D.rect(vx - w, y, Math.max(1, w * 0.02), 1, cyan); D.rect(vx + w - Math.max(1, w * 0.02), y, Math.max(1, w * 0.02), 1, pink); const shine = Math.exp(-((y - hy) / 50)); const flick = 0.1 + 0.13 * (0.5 + 0.5 * Math.sin(y * 1.7 + m.turn(1.4))) * (0.6 + shine); D.rect(vx - w * flick, y, w * flick * 2, 1, pink, 0.08 + shine * 0.5); if (Math.floor(z * 9 + m.along(1.1) * 4) % 2 === 0) D.rect(vx - Math.max(0.5, w * 0.012), y, Math.max(1, w * 0.024), 1, cream, 0.85); }
        const step = m.along(1.6), count = 9; for (let k = count; k >= 0; k--) { const z = (k + 1 - step) * 0.62 + 0.36, s = 1 / z, y = hy + 38 * s; if (y > 330) continue; for (const side of [-1, 1]) { const px = vx + side * (half(hy + 38 * s) + 4 * s), h = 34 * s, c = side < 0 ? cyan : pink; D.rect(px, y - h, Math.max(1, 1.2 * s), h, night); D.rect(px - side * 9 * s, y - h, 10 * s, Math.max(1, s), night); D.rect(px - side * 9 * s - s, y - h + s, 4 * s, Math.max(1, s), c, 0.95); D.glow(px - side * 8 * s, y - h + 2 * s, 7 * s * (1 + m.beat * 0.5), c, 0.32 + 0.4 * m.beat); D.rect(px - side * 10 * s, y + 1, 7 * s, 1, c, 0.35); } }
        const cx = Math.round(vx - 23 + Math.sin(m.turn(7)) * 13), cy = 217 + Math.round(Math.sin(m.turn(0.7)) * 0.7 - m.bass); D.rect(cx + 4, cy + 22, 38, 3, '#05030c', 0.7); x.drawImage(art.car, 0, 0, 46, 26, cx, cy, 46, 26); for (const lamp of [9, 36]) { D.glow(cx + lamp, cy + 13, 9 + m.beat * 7, '#ff315e', 0.55); D.rect(cx + lamp - 5, cy + 26, 10, 12, '#ff315e', 0.16); }
        x.drawImage(art.fg, 0, 0);
      } };
    },

    // 3 · A radio cabin in the snow, under the northern lights.
    signal(p, cols, tall) {
      const rnd = generator(p.seed + ':signal'), back = painter(), land = painter(), mid = painter(), front = painter(), T = (c, k, a = 0.2) => mix(c, cols[k], a), lake = 194;
      const night = '#071021', gold = T('#ffcf7d', 1, 0.28), cream = T('#fff4da', 0, 0.25), snow = [T('#1c3557', 2, 0.12), T('#41648a', 2, 0.14), T('#8fb0c6', 2, 0.14), T('#dbe9ec', 0, 0.12), '#fafcf4'], aurora = [T('#4de0a8', 2, 0.3), T('#59b6e8', 2, 0.25), T('#b07ae0', 1, 0.15)];
      back.shade(0, W, 0, lake, [T('#050b20', 2, 0.05), T('#0a1836', 2, 0.08), T('#143050', 2, 0.12), T('#24546a', 2, 0.18), T('#4f8a8c', 2, 0.24)], (x, y) => Math.pow(y / lake, 1.6));
      range(land, rnd, 186, 96, 62, [T('#0f2440', 2, 0.1), T('#1f3f60', 2, 0.12), T('#40698a', 2, 0.15), T('#a9c6d2', 2, 0.15), '#eef6f2'], 0.62, 1); range(land, rnd, lake, 40, 34, [T('#0b1c33', 2, 0.08), T('#17324d', 2, 0.1), T('#2f5670', 2, 0.14), T('#7fa3b4', 2, 0.15)], 0.3, 1);
      for (let x = -4; x < W; x += 4 + rnd() * 5) pine(land, x, lake + 1, 9 + rnd() * 15, night, T('#10283a', 2, 0.1), T('#1f4650', 2, 0.15), null);
      const n1 = noise(rnd), bank = (x) => 196 - 22 * Math.exp(-(((x - 316) / 74) ** 2)) + (n1(x / 16) - 0.5) * 4 + Math.max(0, 246 - x) * 0.42 + Math.max(0, x - 396) * 0.6, shore = (x) => 208 + 5 * Math.sin((x - 210) / 40) + n1(x / 9) * 3;
      for (let x = 212; x < 424; x++) for (let y = Math.round(bank(x)); y < shore(x); y++) mid.ramp(x, y, snow, 0.92 - (y - bank(x)) / 34 - Math.max(0, x - 330) / 260 + (n1(x / 11 + y / 6) - 0.5) * 0.25);
      for (const [x, y, h] of [[246, 188, 50], [232, 196, 34], [262, 184, 40], [394, 190, 58], [410, 198, 40], [378, 186, 36]]) pine(mid, x, y, h, night, T('#14343f', 2, 0.12), T('#2b5f5e', 2, 0.2), snow[3]);
      cottage(mid, 290, 158, 40, 21, { wall: T('#8a5f48', 1, 0.12), wallDark: T('#513a3c', 1, 0.1), roof: snow[3], roofLit: snow[4], dark: T('#2a1f2d', 1, 0.08), warm: gold, bright: cream }); for (let x = 286; x < 334; x += 3) mid.rect(x, 159, 1, 1 + rnd() * 4, snow[3]); mid.rect(286, 157, 48, 2, snow[4]);
      const mx = 352, mt = 74; for (let y = mt; y < 178; y++) { const w = 1 + ((y - mt) / 104) * 7; mid.px(mx - w, y, T('#6d8294', 0)); mid.px(mx + w, y, T('#a9b6bb', 0)); const k = ((y - mt) % 12) / 12; mid.px(mx - w + 2 * w * k, y, T('#57697c', 0)); mid.px(mx + w - 2 * w * k, y, T('#57697c', 0)); } mid.rect(mx, mt - 12, 1, 12, T('#a9b6bb', 0)); mid.oval(mx - 7, 100, 4, 5, T('#c6d2d4', 0)); mid.rect(mx - 8, 98, 2, 4, night);
      for (let k = 0; k < 16; k++) { mid.rect(308 - k * 2.4, 181 + k * 1.7, 3, 1, snow[1]); }
      const n2 = noise(rnd), drift = (x) => 244 - 26 * Math.pow(clamp((180 - x) / 180), 1.4) - 34 * Math.pow(clamp((x - 340) / 140), 1.5) + n2(x / 30) * 8; for (let x = 0; x < W; x++) for (let y = Math.round(drift(x)); y < H; y++) front.ramp(x, y, snow.slice(0, 4), 0.86 - (y - drift(x)) / 26 + (n2(x / 9 + y / 5) - 0.5) * 0.3);
      const shift = tall ? 178 : 0; for (const [x, y, h] of [[28 + shift * 1.12, 284, 148], [72 + shift, 278, 90], [452 - shift * 0.42, 284, 162], [412 - shift * 0.3, 280, 84]]) pine(front, x, y, h, '#050c18', T('#0c2030', 2, 0.08), T('#1b4149', 2, 0.16), snow[2]);
      for (let k = 0; k < 9; k++) { front.rect(150 + (k % 2) * 4 + k * 3, 262 - k * 3, 2, 1, snow[0]); }
      const art = { bg: back.canvas(), land: land.canvas(), mid: mid.canvas(), fg: front.canvas() }, stars = sprinkle(rnd, 130, 0, 2, W, 120), flakes = sprinkle(rnd, 120, 0, 0, W, H), ice = sprinkle(rnd, 120, 0, lake + 3, W, H - lake), tint = T('#0c2440', 2, 0.1);
      return { focus: 312, art, draw(x, D, m) {
        x.drawImage(art.bg, 0, 0); twinkle(D, stars, m, cream);
        // Curtains of light: each column hangs from a folding hem and brightens with its own band.
        for (let c = 0; c < 3; c++) for (let k = 0; k < W; k += 2) { const u = k / W, fold = Math.sin(u * 7 + m.turn(17) + c * 2) + 0.5 * Math.sin(u * 17 - m.turn(11) + c), y = 58 + c * 12 + fold * 13, on = Math.pow(0.5 + 0.5 * Math.sin(u * 9 + c * 2.2 + m.turn(23)), 1.6) * (0.75 + 0.25 * Math.sin(k * 0.9 + c)) * (0.55 + 0.75 * m.blend(u * 9 + c * 2)), h = 26 + 24 * on; D.rect(k, y - 2, 2, 3, aurora[c], 0.75 * on); D.rect(k, y - h * 0.35, 2, h * 0.35, aurora[c], 0.4 * on); D.rect(k, y - h * 0.7, 2, h * 0.36, aurora[(c + 1) % 3], 0.24 * on); D.rect(k, y - h, 2, h * 0.32, aurora[2], 0.12 * on); }
        x.drawImage(art.land, 0, 0);
        for (const [age, power] of m.hits(2.4)) D.ring(mx, mt - 12, 5 + age * 62, gold, (1 - age) * 0.8 * power);
        x.drawImage(art.mid, 0, 0);
        for (let k = 0; k < 15; k++) { const u = m.along(6, k / 15); D.glow(324 + u * 22 + Math.sin(u * 6 + k) * 4, 137 - u * 58, 2 + u * 6, snow[2], (1 - u) * 0.4); }
        D.glow(296, 168, 12, gold, 0.5); D.glow(322, 168, 11, gold, 0.4); D.rect(290, 181, 14, 1, gold, 0.5); D.rect(mx - 1, mt - 14, 3, 3, '#ff4a4a', 0.35 + 0.65 * m.beat); D.glow(mx, mt - 13, 4 + 9 * m.beat, '#ff4a4a', 0.35 + 0.6 * m.beat);
        reflect(x, m.canvas, lake, H, tint, m, 0.58, 1); x.drawImage(art.mid, 0, lake, W, 24, 0, lake, W, 24); glitter(D, ice, m, lake, snow[2], 300, gold);
        x.drawImage(art.fg, 0, 0); for (const f of flakes) { const near = f.size > 0.75 ? 2 : 1, u = m.along(near === 2 ? 7 : 12 + f.role * 7, f.y / H); D.rect((f.x + Math.sin(u * 8 + f.phase) * 9 + u * 26) % W, u * H, near, near, '#ffffff', near === 2 ? 0.85 : 0.55); }
      } };
    },

    // 4 · Below the surface: reef, ruins, jellyfish and a passing whale.
    undertow(p, cols, tall) {
      const rnd = generator(p.seed + ':undertow'), back = painter(), mid = painter(), front = painter(), whale = painter(), T = (c, k, a = 0.2) => mix(c, cols[k], a);
      const night = '#04101f', gold = T('#ffcb7a', 1, 0.28), cream = T('#eafff2', 0, 0.2), coral = [T('#4c1f42', 1, 0.08), T('#a13f5c', 1, 0.12), T('#f0776b', 1, 0.18), T('#ffc79a', 1, 0.2)], sea = [T('#04142a', 2, 0.08), T('#08284a', 2, 0.1), T('#0f4a6c', 2, 0.14), T('#1f7f94', 2, 0.2), T('#5cc0b8', 2, 0.26), T('#c4f0d4', 2, 0.24)];
      back.shade(0, W, 0, H, sea, (x, y) => 0.98 * Math.pow(1 - y / H, 1.7) + 0.16 * Math.exp(-(((x - 250) / 120) ** 2)) * (1 - y / 200));
      const far = (P, base, amp, step, list) => { const n = noise(rnd), m = noise(rnd); for (let x = 0; x < W; x++) { const y0 = base - amp * n(x / step) - amp * 0.3 * m(x / (step * 0.3)); for (let y = Math.round(y0); y < H; y++) P.ramp(x, y, list, 0.8 - (y - y0) / (amp * 1.3) + (m(x / 5 + y / 6) - 0.5) * 0.25); } };
      far(back, 216, 74, 46, [sea[1], T('#0d3a5a', 2, 0.1), T('#17607a', 2, 0.14)]);
      // A sunken colonnade, half taken back by the reef.
      const stone = [night, T('#0f3346', 2, 0.1), T('#2a6470', 2, 0.14), T('#79a89a', 0, 0.12), T('#d5dcb4', 1, 0.15)]; for (const [x, top, w] of [[196, 118, 13], [234, 118, 14], [274, 116, 14], [314, 146, 13]]) { for (let y = top; y < 236; y++) for (let k = 0; k < w; k++) mid.ramp(x + k, y, stone, 0.78 - (k / w) * 0.62 - (y - top) / 260 - (k % 4 === 3 ? 0.18 : 0)); if (top < 140) { mid.rect(x - 3, top - 5, w + 6, 5, stone[2]); mid.rect(x - 3, top - 5, w + 4, 1, stone[4]); } }
      mid.poly([[190, 113], [292, 109], [292, 101], [190, 105]], (x, y) => mid.ramp(x, y, stone, 0.66 - (y - 101) / 24)); mid.poly([[196, 104], [286, 100], [242, 78]], (x, y) => mid.ramp(x, y, stone, 0.72 - Math.abs(x - 236) / 130)); mid.oval(241, 95, 5, 5, stone[1]);
      far(mid, 242, 22, 40, [T('#0a2a3e', 2, 0.08), T('#28586a', 2, 0.12), T('#7d9f8a', 1, 0.14), T('#d9cf9c', 1, 0.2)]);
      function branch(P, x, y, a, len, list, k = 0) { if (len < 3) { P.oval(x, y, 1, 1, list[3]); return; } for (let i = 0; i < len; i++) { P.rect(x + Math.cos(a) * i - 1, y + Math.sin(a) * i, k < 2 ? 3 : 2, 1, list[Math.min(3, k + (i % 3 === 0 ? 1 : 0))]); } const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; branch(P, ex, ey, a - 0.35 - rnd() * 0.3, len * 0.72, list, k + 1); branch(P, ex, ey, a + 0.3 + rnd() * 0.35, len * 0.7, list, k + 1); }
      const violet = [T('#26204e', 2, 0.08), T('#5a4595', 0, 0.08), T('#9f7fd0', 0, 0.12), T('#e6c4ee', 0, 0.15)]; const inset = tall ? 160 : 0;
      for (const [x, y, s, list] of [[178, 238, 12, coral], [338, 236, 14, violet], [372, 242, 10, coral], [130, 240, 11, violet]]) branch(mid, x, y, -Math.PI / 2, s, list);
      const nb = noise(rnd), bed = (x) => 262 - 34 * Math.pow(clamp((inset + 130 - x) / 130), 1.2) - 40 * Math.pow(clamp((x - (W - inset - 130)) / 130), 1.2) - nb(x / 14) * 7; for (let x = 0; x < W; x++) for (let y = Math.round(bed(x)); y < H; y++) front.ramp(x, y, [night, T('#0a2234', 2, 0.08), T('#174656', 2, 0.12)], 0.8 - (y - bed(x)) / 16);
      for (const [x, s, list] of [[inset + 22, 21, coral], [inset + 62, 15, violet], [W - inset - 26, 23, coral], [W - inset - 66, 14, violet]]) branch(front, x, bed(x) + 2, -Math.PI / 2, s, list); for (const x of [inset + 44, W - inset - 46]) { const y = bed(x); for (let r = 11; r > 0; r--) front.oval(x, y, r, r * 0.8, coral[(r >> 1) % 2 ? 2 : 1]); }
      whale.poly([[2, 22], [20, 9], [52, 5], [84, 10], [108, 20], [122, 14], [130, 6], [131, 16], [126, 23], [133, 31], [120, 29], [104, 27], [78, 34], [44, 36], [14, 31]], T('#0e3c5a', 2, 0.1)); whale.poly([[4, 25], [40, 30], [74, 30], [44, 36], [14, 31]], T('#2f7088', 2, 0.14)); whale.poly([[46, 31], [62, 31], [58, 45], [50, 43]], T('#0b3049', 2, 0.1)); whale.rect(18, 21, 2, 1, cream); for (let k = 0; k < 6; k++) whale.line(12 + k * 5, 27 + k * 0.6, 20 + k * 6, 31 + k * 0.5, T('#1b5a74', 2, 0.1));
      const art = { bg: back.canvas(), mid: mid.canvas(), whale: whale.canvas(), fg: front.canvas() }, bubbles = sprinkle(rnd, 44, 0, 0, W, H), motes = sprinkle(rnd, 70, 0, 0, W, H), fish = sprinkle(rnd, 34, 0, 0, 74, 34), jelly = (tall ? [[212, 90, 1], [284, 60, 0.8], [262, 158, 0.65]] : [[106, 96, 1.15], [374, 74, 1], [420, 150, 0.75], [58, 164, 0.7]]).map(([x, y, s]) => ({ x, y, s, phase: rnd() * TAU })), kelp = (tall ? [180, 190, 292, 302] : [16, 30, 88, 104, 392, 446, 462]).map((x) => ({ x, h: 70 + rnd() * 80, phase: rnd() * TAU }));
      return { focus: 240, art, draw(x, D, m) {
        x.drawImage(art.bg, 0, 0); for (let k = 0; k < 6; k++) { const top = 90 + k * 58 + Math.sin(m.turn(19) + k * 1.7) * 18, on = (0.05 + 0.06 * m.level(k * 2)) * (0.6 + 0.4 * Math.sin(m.turn(7) + k * 2.1)); for (let y = 0; y < 220; y += 2) D.rect(top + (y - 30) * 0.32 - 7 - y * 0.05, y, 14 + y * 0.1, 2, cream, Math.max(0, on * (1 - y / 230))); }
        const u = m.along(40), wx = W + 20 - u * (W + 170), wy = 58 + Math.sin(m.turn(10)) * 5; x.globalAlpha = 0.72; x.drawImage(art.whale, 0, 0, 136, 48, Math.round(wx), Math.round(wy), 136, 48); x.globalAlpha = 1;
        x.drawImage(art.mid, 0, 0); const dir = m.turn(21); for (const [i, f] of fish.entries()) { const a = dir + f.phase * 0.12, right = Math.cos(a) < 0 ? 1 : -1, fx = 240 - Math.sin(a) * 150 + (f.x - 37) * 1.1 + Math.sin(m.turn(5) + f.phase) * 3, fy = 146 + Math.cos(a * 2) * 24 + f.y - 17 + Math.sin(m.turn(3) + f.phase) * 2, wag = Math.sin(m.turn(0.8) + f.phase) > 0 ? 1 : 0, c = i % 4 ? gold : coral[2]; D.rect(fx - 2, fy, 5, 2, c); D.rect(fx - 1, fy - 1, 3, 1, c, 0.8); D.rect(right > 0 ? fx - 4 : fx + 3, fy - wag, 2, 3, c, 0.9); D.rect(right > 0 ? fx + 2 : fx - 2, fy, 1, 1, night); }
        for (const j of jelly) { const beat = Math.sin(m.turn(3.2) + j.phase), r = (13 + beat * 2 + m.bass * 5) * j.s, y = j.y - beat * 4 + Math.sin(m.turn(13) + j.phase) * 8, jx = j.x + Math.sin(m.turn(17) + j.phase) * 9, c = j.s > 0.9 ? violet : coral; D.glow(jx, y, r * 2, c[2], 0.3 + 0.4 * m.bass); for (let k = -r; k <= 0; k++) { const w = Math.sqrt(1 - (k / r) ** 2) * r * 1.1; D.rect(jx - w, y + k * 0.8, w * 2, 1, k < -r * 0.62 ? c[3] : c[2], 0.8); } for (let t = -3; t <= 3; t++) for (let q = 0; q < 26 * j.s; q++) D.rect(jx + t * r * 0.27 + Math.sin(q * 0.28 - m.turn(3.2) + t) * (1 + q * 0.09), y + q, 1, 1, t % 2 ? c[3] : c[2], 0.75 - q / (36 * j.s)); }
        for (const s of kelp) for (let k = 0; k < s.h; k++) { const sway = Math.sin(k * 0.045 + m.turn(6) + s.phase) * k * 0.11, kx = s.x + sway, y = 262 - k; D.rect(kx, y, 2, 1, T('#1d6a58', 2, 0.15)); if (k % 7 === 0) { const side = (k / 7) % 2 ? 1 : -1; D.rect(side > 0 ? kx + 2 : kx - 6, y - 1, 6, 1, T('#5bb27c', 2, 0.18)); D.rect(side > 0 ? kx + 2 : kx - 5, y, 5, 1, T('#2f8a6b', 2, 0.18)); } }
        for (const b of bubbles) { const v = m.along(6 + b.role * 9, b.phase / TAU), on = 0.35 + 0.65 * m.treble; D.ring(b.x + Math.sin(v * 15 + b.phase) * 4, H - v * (H + 10), 1 + b.size * 2.4, cream, on * (0.4 + 0.5 * b.role)); }
        for (const f of motes) D.rect((f.x + m.along(34, f.phase / TAU) * 60) % W, f.y + Math.sin(m.turn(9) + f.phase) * 5, 1, 1, cream, 0.3); x.drawImage(art.fg, 0, 0);
      } };
    },
  };
  const order = ['lighthouse', 'islands', 'causeway', 'signal', 'undertow'];

  /** Time, music and repeats for one frame. Every rate becomes a whole number of turns per scene. */
  function motion(p, travelled, span, audioTime, signals, reaction, canvas, speed = 1) {
    // Speed changes how many turns fit in the scene, never where the scene ends, so the loop always closes.
    const clock = speed > 0.01 ? travelled / speed : 0, at = ((clock % span) + span) % span / span, turns = (period) => Math.max(1, Math.round((span * speed) / period));
    const time = p.loop ? ((audioTime % span) + span) % span : audioTime, V = root.PulseVocabulary, song = time + (p.audioStart || 0);
    return {
      canvas, bass: clamp(signals.bass * reaction), beat: clamp(signals.beat * reaction), treble: clamp(signals.treble * reaction),
      turn: (period) => at * turns(period) * TAU, along: (period, offset = 0) => (at * turns(period) + offset) % 1,
      sway: (amount) => Math.sin(at * TAU * turns(48)) * amount,
      level: (band) => clamp(p.analysis || root.PulseLiveSpectrum?.() ? V.spectrum(p, song, band % 16) * (0.4 + reaction) : 0.45 + 0.4 * Math.sin(at * TAU * turns(2.6 + (band % 5) * 0.7) + band * 1.9) * clamp(reaction * 1.6, 0.15, 1)),
      blend(v) { const i = Math.floor(v), f = v - i; return this.level(i) * (1 - f) + this.level(i + 1) * f; },
      hits(life) {
        const beats = p.analysis?.beats; if (beats?.length) return beats.filter((b) => b.time <= song && b.time > song - life).slice(-5).map((b) => [(song - b.time) / life, 0.4 + 0.6 * (b.strength ?? 1)]);
        const n = turns(life); return [0, 0.5].map((o) => [(at * n + o) % 1, 0.8]);
      },
    };
  }
  root.PulsePixelScenes = { order, make: (look, p, cols, aspect) => worlds[order[look]](p, cols, aspect < 1), motion, tools };
})(globalThis);
