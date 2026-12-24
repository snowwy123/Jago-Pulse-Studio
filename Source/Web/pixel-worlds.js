// SPDX-License-Identifier: MIT
// Pixel worlds: drawn once at 480 by 270, then lit, moved and reflected frame by frame.
(function (root) {
  'use strict';
  const names = ['Tidal circuit', 'Orbital reef', 'Neon causeway', 'Quiet signal', 'Chromatic undertow', 'Night garden'], cache = new WeakMap();
  const W = 480, H = 270;
  let builds = 0;
  const surface = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // Slow colour journeys move in small steps, so scenery is only redrawn when a colour really changes.
  const settle = (h) => '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) / 8) * 8).toString(16).padStart(2, '0')).join('');

  function garden(p, cols, aspect) {
    const art = root.PulsePixelArt.garden(p, cols, aspect), secondary = cols[1], TAU = Math.PI * 2;
    const petals = Array.from({ length: 22 }, (_, i) => ({ x: 40 + ((i * 97) % 400), phase: (i * 0.618) % 1, drift: (i * 0.37) % 1 }));
    return { focus: art.focus, art: { bg: art.bg, fg: art.fg }, draw(x, D, m) {
      x.drawImage(art.bg, 0, 0);
      for (const s of art.stars) D.rect(s.x, s.y, s.size, 1, secondary, 0.25 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(m.turn(3 + (s.phase % 1) * 4) + s.phase), 2));
      for (const r of art.ripples) { const d = (r.y - art.waterY) / (H - art.waterY), wave = Math.sin(m.turn(3.5) + r.phase); if (wave < 0.2 - m.treble * 0.5) continue; const near = Math.abs(r.x - art.reflectionX) < 5 + d * 45; D.rect(r.x + Math.sin(m.turn(7) + r.phase) * 2, r.y, r.size * (1 + d * 1.6), 1, near ? '#eddbab' : '#5f8f8c', near ? 0.75 : 0.3 + m.bass * 0.3); }
      for (const [age, power] of m.hits(3)) D.ring(art.reflectionX, 196, 6 + age * 58, '#8fb5a6', (1 - age) * 0.5 * power, 0.22);
      x.drawImage(art.fg, 0, 0);
      const swing = 0.4 + 0.25 * Math.sin(m.turn(4)) + 0.5 * m.beat; D.glow(209, 178, 15 + m.beat * 6, '#e8b765', swing);
      for (const f of art.fireflies) D.rect(f.x + Math.sin(m.turn(9) + f.phase) * 7, f.y + Math.cos(m.turn(7) + f.phase * 2) * 4, 1, 1, '#f6e4a0', 0.15 + 0.85 * Math.pow(0.5 + 0.5 * Math.sin(m.turn(3 + (f.phase % 1) * 2) + f.phase), 3));
      for (const f of petals) { const u = m.along(11 + f.drift * 6, f.phase); D.rect(f.x + u * 40 + Math.sin(u * TAU * 2 + f.phase * 9) * 7, 30 + u * 215, 2, 1, cols[2], 0.75 * Math.sin(u * Math.PI)); }
    } };
  }

  function render(g, p, t, s) {
    const E = root.PulseExperimental, S = root.PulsePixelScenes, look = ((s.look % 6) + 6) % 6, span = p._experimentalSceneDuration || p.duration, aspect = p.width / p.height;
    const cols = E.colours(p, t, s).map(settle), key = [p.seed, look, aspect < 1, look === 5 ? aspect : '', ...cols].join('|');
    let state = cache.get(g.canvas);
    if (!state || state.key !== key) { builds++; state = { key, world: look === 5 ? garden(p, cols, aspect) : S.make(look, p, cols, aspect), frame: state?.frame || surface(), large: state?.large || surface(1, 1) }; cache.set(g.canvas, state); }
    const { world, frame, large } = state, x = frame.getContext('2d'), heard = p.loop ? ((t % span) + span) % span : t;
    x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.clearRect(0, 0, W, H);
    world.draw(x, S.tools(x), S.motion(p, E.travel(p, t, s), span, t, E.signals(p, heard, s), s.reaction, frame, s.speed)); x.globalAlpha = 1;
    // Pixels are enlarged by a whole number first and only then fitted, so every one keeps the same size.
    const sh = Math.min(H, W / aspect), sw = sh * aspect, sx = Math.max(0, Math.min(W - sw, world.focus - sw / 2)), sy = Math.max(0, (H - sh) / 2), by = Math.max(1, Math.min(8, Math.ceil(p.width / sw - 0.001)));
    const lw = Math.round(sw * by), lh = Math.round(sh * by); if (large.width !== lw || large.height !== lh) { large.width = lw; large.height = lh; }
    const l = large.getContext('2d'); l.imageSmoothingEnabled = false; l.clearRect(0, 0, lw, lh); l.drawImage(frame, sx, sy, sw, sh, 0, 0, lw, lh);
    g.save(); g.imageSmoothingEnabled = lw !== p.width || lh !== p.height; g.imageSmoothingQuality = 'high'; g.drawImage(large, 0, 0, p.width, p.height); g.restore();
    return true;
  }
  root.PulsePixel = { render, names, sources(canvas) { const s = cache.get(canvas); if (!s) throw Error('Render this pixel scene first.'); return [{ name: 'Scenery', canvas: s.world.art.bg }, { name: 'Foreground', canvas: s.world.art.fg }, { name: 'Animated accents', canvas: s.frame }]; }, diagnostics: () => ({ sceneryBuilds: builds }) };
})(globalThis);
