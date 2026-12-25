// SPDX-License-Identifier: MIT
// Painted depth. A picture keeps two hand-painted shapes, front and middle; each moves by its own amount over a filled-in background.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, Number(v) || 0));
  const moves = { sway: 'Side to side', push: 'In and out', orbit: 'Slow circle' }, targets = { all: 'Whole picture', back: 'Background only', front: 'Front only' };
  const SHAPE = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, EDGE = 1600;

  // On a layer: how far the planes part, how they travel, and what the music treatment touches.
  function normalise(v) {
    if (!v || typeof v !== 'object' || !(v.amount > 0)) return undefined;
    return { amount: clamp(v.amount), move: Object.hasOwn(moves, v.move) ? v.move : 'sway', on: Object.hasOwn(targets, v.on) ? v.on : 'all' };
  }
  // On a picture: the painted shapes themselves.
  function shapes(v) {
    if (!v || typeof v !== 'object') return undefined;
    const out = {};
    for (const key of ['front', 'middle']) if (typeof v[key] === 'string' && v[key].length < 3e6 && SHAPE.test(v[key])) out[key] = v[key];
    return out.front || out.middle ? out : undefined;
  }

  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Fill what the front shapes cover with the colours around them: shrink until the hole closes, then lay each size under the last.
  function fill(c) {
    const steps = [c];
    while (Math.max(steps.at(-1).width, steps.at(-1).height) > 2) { const a = steps.at(-1), b = canvasOf(a.width / 2, a.height / 2), g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, b.width, b.height); steps.push(b); }
    for (let i = steps.length - 2; i >= 0; i--) { const g = steps[i].getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.imageSmoothingQuality = 'high'; for (let n = 0; n < (i ? 1 : 2); n++) g.drawImage(steps[i + 1], 0, 0, steps[i].width, steps[i].height); g.globalCompositeOperation = 'source-over'; }
    return c;
  }
  function build(im, front, middle) {
    const w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, k = Math.min(1, EDGE / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k)), soft = Math.max(1, Math.max(w, h) / 500);
    const whole = () => { const c = canvasOf(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); return c; };
    const cut = (mask) => { const c = whole(), g = c.getContext('2d'); g.globalCompositeOperation = 'destination-in'; g.filter = 'blur(' + (soft * 0.6).toFixed(1) + 'px)'; g.drawImage(mask, 0, 0, w, h); return c; };
    // Clear a little beyond the painted edge, so no rim of the subject stays behind in the background.
    const without = (masks, keep) => {
      const c = whole(), g = c.getContext('2d'), reach = soft * 3.5; g.globalCompositeOperation = 'destination-out';
      for (const mask of masks) for (let i = 0; i <= 12; i++) g.drawImage(mask, i < 12 ? Math.cos((i * Math.PI) / 6) * reach : 0, i < 12 ? Math.sin((i * Math.PI) / 6) * reach : 0, w, h);
      if (keep) { g.globalCompositeOperation = 'destination-in'; g.drawImage(keep, 0, 0, w, h); }
      fill(c);
      // A middle shape continues behind the front one, and nowhere else.
      if (keep) { const both = canvasOf(w, h), q = both.getContext('2d'); q.drawImage(keep, 0, 0, w, h); for (const mask of masks) q.drawImage(mask, 0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.filter = 'blur(' + (soft * 0.6).toFixed(1) + 'px)'; g.drawImage(both, 0, 0); g.filter = 'none'; }
      return c;
    };
    const planes = { back: without([front, middle].filter(Boolean)) };
    if (middle) planes.middle = front ? without([front], middle) : cut(middle);
    if (front) planes.front = cut(front);
    return planes;
  }
  const load = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
  // Called once a picture has loaded, in the studio and in wallpapers.
  async function attach(im, asset) {
    delete im.pulseDepth;
    const s = shapes(asset.depth); if (!s || asset.clip) return;
    const [front, middle] = await Promise.all([s.front && load(s.front), s.middle && load(s.middle)]);
    im.pulseDepth = build(im, front, middle);
  }

  // Where each plane sits at this moment. far is 1 for the front, 0 for the middle and -1 for the background.
  function place(d, s, t, U, far) {
    const k = d.amount, reach = U * 0.075 * k; let x = 0, y = 0, near = 0;
    if (d.move === 'sway') { x = Math.sin(t * 0.7); y = Math.sin(t * 0.43) * 0.25; near = 0.25; }
    else if (d.move === 'orbit') { x = Math.sin(t * 0.8) * 0.85; y = Math.cos(t * 0.8) * 0.5; near = 0.25; }
    else { near = 0.55 + 0.45 * Math.sin(t * 0.55); y = 0.1 * Math.sin(t * 0.4); }
    const lift = far > 0 ? 1 : far < 0 ? 0 : 0.45;
    return { x: x * reach * far, y: y * reach * far, zoom: 1 + 0.17 * k * near * lift + k * lift * (0.12 * s.hit + 0.05 * s.bass) - (far < 0 ? 0.02 * k * s.hit : 0) };
  }

  /* ---------- A first guess at the subject ---------- */
  // Colours near the top and sides are taken as background; what differs, near the centre, as the subject. Meant to be corrected by hand.
  function guess(px, w, h) {
    const N = w * h, bin = (i) => ((px[i * 4] >> 4) << 8) | ((px[i * 4 + 1] >> 4) << 4) | (px[i * 4 + 2] >> 4), out = new Float32Array(N), prior = new Float32Array(N), spread = (hist) => {
      const a = new Float32Array(4096); let total = 0;
      for (let r = 0; r < 16; r++) for (let g = 0; g < 16; g++) for (let b = 0; b < 16; b++) { const v = hist[(r << 8) | (g << 4) | b]; if (!v) continue; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const rr = r + x, gg = g + y, bb = b + z; if (rr < 0 || gg < 0 || bb < 0 || rr > 15 || gg > 15 || bb > 15) continue; a[(rr << 8) | (gg << 4) | bb] += v / (1 + 2 * (Math.abs(x) + Math.abs(y) + Math.abs(z))); } }
      for (const v of a) total += v; for (let i = 0; i < 4096; i++) a[i] = (a[i] + total * 1e-6) / (total || 1); return a;
    };
    let empty = 0; for (let i = 0; i < N; i++) if (px[i * 4 + 3] < 40) empty++;
    if (empty > N * 0.04) { for (let i = 0; i < N; i++) out[i] = px[i * 4 + 3] / 255; return out; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x / w - 0.5) / 0.36, v = (y / h - 0.56) / 0.46, edge = x < w * 0.06 || x > w * 0.94 || y < h * 0.06; prior[y * w + x] = edge ? 0.03 : clamp(0.78 * Math.exp(-0.7 * (u * u + v * v)), 0.06, 0.8); }
    out.set(prior);
    for (let turn = 0; turn < 5; turn++) {
      const f = new Float32Array(4096), b = new Float32Array(4096); for (let i = 0; i < N; i++) { f[bin(i)] += out[i] * out[i]; b[bin(i)] += (1 - out[i]) * (1 - out[i]); }
      const F = spread(f), B = spread(b); for (let i = 0; i < N; i++) { const a = F[bin(i)] * prior[i], z = B[bin(i)] * (1 - prior[i]); out[i] = a / (a + z || 1); }
      smooth(out, w, h, Math.max(1, Math.round(w / 90)));
    }
    // Keep the largest piece and close holes inside it.
    const solid = Uint8Array.from(out, (v) => v > 0.5 ? 1 : 0), main = pieces(solid, w, h); if (!main) return new Float32Array(N);
    const outside = Uint8Array.from(main, (v) => 1 - v), holes = flood(outside, w, h);
    for (let i = 0; i < N; i++) out[i] = main[i] ? out[i] : holes[i] ? 0 : 1;
    return out;
  }
  function smooth(a, w, h, r) {
    const t = new Float32Array(a.length), n = 2 * r + 1;
    for (let y = 0; y < h; y++) { let sum = 0; for (let x = -r; x <= r; x++) sum += a[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[y * w + x] = sum / n; sum += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let sum = 0; for (let y = -r; y <= r; y++) sum += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = sum / n; sum += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
  }
  function pieces(on, w, h) {
    const seen = new Uint8Array(on.length); let best = null;
    for (let i = 0; i < on.length; i++) { if (!on[i] || seen[i]) continue; const list = [i]; seen[i] = 1; for (let q = 0; q < list.length; q++) { const at = list[q], x = at % w; for (const j of [x ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w]) if (j >= 0 && j < on.length && on[j] && !seen[j]) { seen[j] = 1; list.push(j); } } if (!best || list.length > best.length) best = list; }
    if (!best) return null; const out = new Uint8Array(on.length); for (const i of best) out[i] = 1; return out;
  }
  // Everything reachable from the edges, so gaps inside the subject can be told from the background.
  function flood(on, w, h) {
    const seen = new Uint8Array(on.length), list = [], add = (i) => { if (i >= 0 && i < on.length && on[i] && !seen[i]) { seen[i] = 1; list.push(i); } };
    for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); } for (let y = 0; y < h; y++) { add(y * w); add(y * w + w - 1); }
    for (let q = 0; q < list.length; q++) { const at = list[q], x = at % w; if (x) add(at - 1); if (x < w - 1) add(at + 1); add(at - w); add(at + w); }
    return seen;
  }
  // The part of a round brush that joins the point under it without crossing into a different colour.
  function grab(px, w, h, cx, cy, r, keen = 0.5) {
    const x0 = Math.max(0, Math.floor(cx - r)), y0 = Math.max(0, Math.floor(cy - r)), x1 = Math.min(w - 1, Math.ceil(cx + r)), y1 = Math.min(h - 1, Math.ceil(cy + r)), list = [], seen = new Set(), at = clamp(Math.round(cy), 0, h - 1) * w + clamp(Math.round(cx), 0, w - 1);
    let R = 0, G = 0, B = 0, n = 0; const near = Math.max(1, Math.round(r * 0.18));
    for (let y = -near; y <= near; y++) for (let x = -near; x <= near; x++) { const i = (clamp(Math.round(cy) + y, 0, h - 1) * w + clamp(Math.round(cx) + x, 0, w - 1)) * 4; R += px[i]; G += px[i + 1]; B += px[i + 2]; n++; }
    R /= n; G /= n; B /= n; const limit = 95 - 70 * keen, step = 40 - 26 * keen, off = (i) => Math.hypot(px[i * 4] - R, px[i * 4 + 1] - G, px[i * 4 + 2] - B);
    seen.add(at); list.push(at);
    for (let q = 0; q < list.length; q++) { const i = list[q], x = i % w, y = (i / w) | 0; for (const [xx, yy] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (xx < x0 || yy < y0 || xx > x1 || yy > y1 || (xx - cx) ** 2 + (yy - cy) ** 2 > r * r) continue; const j = yy * w + xx; if (seen.has(j)) continue; seen.add(j); if (off(j) < limit && Math.hypot(px[j * 4] - px[i * 4], px[j * 4 + 1] - px[i * 4 + 1], px[j * 4 + 2] - px[i * 4 + 2]) < step) list.push(j); } }
    return list;
  }

  const api = { moves, targets, normalise, shapes, build, attach, place, guess, grab, smooth };
  if (node) module.exports = api;
  else root.PulseDepthPaint = api;
})(typeof window !== 'undefined' ? window : globalThis);
