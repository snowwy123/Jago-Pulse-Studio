// SPDX-License-Identifier: MIT
// Visual strength and Beat punch. A film saved before these existed carries neither, and draws exactly as it did.
(function (root) {
  'use strict';
  const Analysis = typeof module !== 'undefined' ? require('./analysis.js') : root.PulseAnalysis;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));
  // How far each drawn look may thicken. Close-set lines need their gaps; soft light only needs the glow.
  const LINES = { trails: 1, filaments: 1.6, aurora: 1, spirals: 2.4, curl: 1.8, branches: 1.2, ripples: 1.6, spectrum: 1.3, scope: 1.8, radial: 1.8, waveform: 1, waves: 1.3, contours: 1.2, horizon: 1.3, particles: 2, lattice: 2, helix: 1.4, corridor: 2.4, sparks: 2, fans: 1.3, tunnel: 0.4, moire: 0.35, discs: 0.35, rings: 0.6, beams: 0, shockwaves: 0, poster: 0, sunburst: 0, lightwall: 0, confetti: 0, leaks: 0, haze: 0, bokeh: 0, bars: 0, attractor: 0, truchet: 0, chladni: 0, packing: 0, sunflower: 0, harmonograph: 0.8, hyperbolic: 0 };
  // Engines whose quieter looks read too dark on a normal screen.
  const DIM = { interference: 0.9, lattice: 0.6, flight: 1, filament: 0.45, ribbon: 0.35, prism: 0.35, sculpture: 0.6, terrain: 0.45, tunnel: 0.3 };
  const OWN_LIGHT = ['chamber', 'flow', 'feedback'];

  function beat(p, time) {
    if (!(p.beatPunch > 0) || !p.analysis?.beats?.length) return 0;
    const at = p.loop && p.duration ? ((time % p.duration) + p.duration) % p.duration : time, song = at + (p.audioStart || 0);
    let grid = null;
    if (p.manualTempo) {
      const period = 60 / p.bpm, since = (((at - (p.beatOffset || 0)) % period) + period) % period;
      grid = { time: song - since, strength: 1 };
    } else grid = Analysis.beatAt(p.analysis, song);
    if (!grid) return 0;
    const since = song - grid.time;
    if (since < 0 || since > 1.2) return 0;

    return p.beatPunch * (1 - (p.restraint || 0) * 0.85) * (0.45 + 0.55 * clamp(grid.strength ?? 1, 0, 1)) * Math.exp(-since * 7) * Math.min(1, since / 0.02 + 0.35);
  }
  const zoom = (hit) => 1 + hit * 0.07;

  const spare = [];
  function surface(i, w, h, boost) {
    let c = spare[i];
    if (!c) {
      c = spare[i] = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h);
      const g = c.getContext('2d'), proto = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(g), 'lineWidth');
      c.boost = 1;
      if (proto?.set) Object.defineProperty(g, 'lineWidth', { configurable: true, get() { return proto.get.call(g); }, set(v) { proto.set.call(g, v * c.boost); } });
    }
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    c.boost = 1;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.filter = 'none';
    g.clearRect(0, 0, w, h);
    g.lineWidth = 1;
    c.boost = boost;
    return c;
  }
  const light = (hex) => { const n = parseInt(String(hex || '#000').slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 130; };

  // Draws one layer through a spare canvas: thicker lines, fuller colour and a glow that opens on the beat.
  function layer(g, p, l, hit, background, draw) {
    const strength = clamp(p.presence, 0, 1), line = l.type === 'shape' && (l.coverage === 'frame' || l.shape === 'particles') && Object.hasOwn(LINES, l.shape) ? LINES[l.shape] : -1;
    if (!(strength > 0 && line >= 0) && !(hit > 0 && l.coverage === 'frame')) return draw(g);
    const k = line < 0 ? 0 : strength, c = surface(0, p.width, p.height, 1 + Math.max(0, line) * k * (1 + hit * 0.9)), alpha = g.globalAlpha;
    draw(c.getContext('2d'));
    g.save();
    g.globalCompositeOperation = l.blend || 'source-over';
    g.drawImage(c, 0, 0);
    const flat = l.shape === 'poster' || l.shape === 'sunburst';
    if (k) {
      g.globalAlpha = alpha * k;
      g.drawImage(c, 0, 0);
      g.globalAlpha = alpha * k * 0.6;
      g.drawImage(c, 0, 0);
      if (flat) { g.restore(); return; }
      const w = Math.max(1, Math.round(p.width / 4)), h = Math.max(1, Math.round(p.height / 4)), glow = surface(1, w, h, 1), q = glow.getContext('2d');
      q.filter = 'blur(' + Math.max(1, (p.width / 4) * 0.011).toFixed(2) + 'px)';
      q.drawImage(c, 0, 0, w, h);
      q.filter = 'none';
      g.globalCompositeOperation = light(background) ? 'source-over' : 'lighter';
      g.globalAlpha = alpha * Math.min(1, k * (0.45 + hit * 1.6));
      g.drawImage(glow, 0, 0, p.width, p.height);
    }
    g.restore();
  }
  // Lifts a finished engine picture. Black stays black.
  function engine(g, p, scene, hit) {
    const kind = scene.experimental?.stack ? '' : scene.experimental?.engine;
    if (!kind || OWN_LIGHT.includes(kind)) return;
    const lift = Math.min(1, (DIM[kind] || 0) * clamp(p.presence, 0, 1) + hit * 0.28);
    if (lift < 0.01) return;
    const c = surface(0, p.width, p.height, 1);
    c.getContext('2d').drawImage(g.canvas, 0, 0);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= lift;
    g.drawImage(c, 0, 0);
    g.restore();
  }
  function normalise(p) {
    for (const key of ['presence', 'beatPunch']) if (p[key] !== undefined) p[key] = clamp(p[key], 0, 1);
  }
  const api = { beat, zoom, layer, engine, normalise, LINES, DIM, defaults: { presence: 0.6, beatPunch: 0.5 } };
  if (typeof module !== 'undefined') module.exports = api;
  else root.PulsePresence = api;
})(typeof window !== 'undefined' ? window : globalThis);
