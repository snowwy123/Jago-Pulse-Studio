// SPDX-License-Identifier: MIT
// Video clips as artwork. A clip is kept as packed still pictures inside the film, so any moment can be drawn exactly,
// in exports and wallpapers alike. The asset's own picture is its first frame, which is what an older Pulse shows.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', clamp = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));
  const Beat = node ? require('./beat-fields.js') : root.PulseBeatFields;
  const plays = { film: 'Carry on through the film', scene: 'Start again with each scene', bounce: 'Back and forth', once: 'Play once, then hold', beat: 'Jump on the beat', step: 'Move on with each beat' };
  const LIMITS = { frames: 900, data: 60e6, edge: 1920 };

  /* ---------- What is saved ---------- */
  function normalise(v) {
    if (!v || typeof v !== 'object') return undefined;
    const sizes = v.sizes, whole = (n, max) => Number.isInteger(n) && n > 0 && n <= max;
    if (!Array.isArray(sizes) || sizes.length < 2 || sizes.length > LIMITS.frames || !sizes.every((n) => whole(n, 2e7)) || !whole(v.width, LIMITS.edge) || !whole(v.height, LIMITS.edge) || !(v.seconds >= 0.04 && v.seconds <= 600)) throw Error('A clip in this film is damaged.');
    if (typeof v.data !== 'string' || v.data.length > LIMITS.data * 1.4 || v.data.length !== Math.ceil(sizes.reduce((a, b) => a + b, 0) / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v.data.slice(0, 4000)) || !/^[A-Za-z0-9+/]+={0,2}$/.test(v.data.slice(-4000))) throw Error('A clip in this film is damaged.');
    const out = { width: v.width, height: v.height, seconds: v.seconds, sizes: sizes.slice(), data: v.data };
    if (['image/webp', 'image/png', 'image/jpeg'].includes(v.type)) out.type = v.type; else out.type = 'image/webp';
    if (v.pixel === true) out.pixel = true;
    return out;
  }
  // On a layer: how the clip plays, where it starts (as a part of its length) and its speed.
  function settings(v) {
    if (!v || typeof v !== 'object') return undefined;
    return { play: Object.hasOwn(plays, v.play) ? v.play : 'film', from: clamp(v.from, 0, 0.999), speed: clamp(v.speed ?? 1, 0.1, 4), ...(v.reverse === true && { reverse: true }) };
  }

  /* ---------- Which frame belongs to a moment ---------- */
  const wrap = (v, n) => ((v % n) + n) % n, hash = (v) => { const x = Math.sin(v * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // local is time within the scene, song is time along the music.
  function index(clip, l, p, local, song) {
    const count = clip.sizes.length, rate = count / clip.seconds, o = settings(l?.clip) || { play: 'scene', from: 0, speed: 1 }, start = o.from * count, still = l?.bypass?.motion;
    const t = still ? 0 : o.play === 'film' ? Math.max(0, (song ?? local) - (p?.audioStart || 0)) : Math.max(0, local), run = t * rate * o.speed;
    let at;
    if (o.play === 'once') at = Math.min(count - 1, start + run);
    else if (o.play === 'bounce') { const span = Math.max(1, 2 * count - 2), v = wrap(start + run, span); at = v < count ? v : span - v; }
    else if ((o.play === 'beat' || o.play === 'step') && p && song !== undefined && !still && !l?.bypass?.music) {
      const beat = Beat.recent(p, song, 8)[0] || { index: 0, age: Math.max(0, local) }, on = beat.age * rate * o.speed;
      // A jump lands somewhere new and plays on from there; a step moves a short way with each beat and settles.
      at = o.play === 'beat' ? wrap(start + hash(beat.index + 1) * count + on, count) : wrap(start + (beat.index + 1 - Math.exp(-beat.age * 9)) * Math.max(1, rate * 0.5 * o.speed), count);
    } else at = wrap(start + run, count);
    at = clamp(Math.floor(at + 1e-6), 0, count - 1);
    return o.reverse ? count - 1 - at : at;
  }

  /* ---------- Frames in memory ---------- */
  const BUDGET = 260e6, live = new Set(); let held = 0, clock = 0, asked = null, waiting = 0;
  function unpack(clip) { const text = atob(clip.data), bytes = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i); let at = 0; const parts = clip.sizes.map((n) => [at, (at += n)]); return { bytes, parts }; }
  function pack(blobs) { return new Blob(blobs).arrayBuffer().then((b) => { const a = new Uint8Array(b), out = []; for (let i = 0; i < a.length; i += 0x6000) out.push(String.fromCharCode.apply(null, a.subarray(i, i + 0x6000))); return { data: btoa(out.join('')), sizes: blobs.map((x) => x.size) }; }); }
  function attach(im, asset) {
    release(im); if (!asset.clip) return;
    im.pulseClip = { clip: asset.clip, ...unpack(asset.clip), ready: new Map(), coming: new Map(), failed: new Set() };
    live.add(im);
  }
  function release(im) { const c = im?.pulseClip; if (!c) return; for (const f of c.ready.values()) { f.image.close(); held -= f.size; } c.ready.clear(); c.gone = true; live.delete(im); delete im.pulseClip; }
  // Drops every clip that is no longer part of the film.
  const keep = (images) => { const now = new Set(images); for (const im of [...live]) if (!now.has(im)) release(im); };
  function room() {
    if (held <= BUDGET) return;
    const all = []; for (const im of live) for (const [i, f] of im.pulseClip.ready) all.push([f.used, im.pulseClip, i, f]);
    all.sort((a, b) => a[0] - b[0]);
    for (const [used, c, i, f] of all) { if (held <= BUDGET * 0.85 || used >= clock - 2) break; f.image.close(); c.ready.delete(i); held -= f.size; }
  }
  function decode(c, i) {
    if (c.ready.has(i) || c.failed.has(i) || i < 0 || i >= c.parts.length) return Promise.resolve();
    if (c.coming.has(i)) return c.coming.get(i);
    waiting++;
    const [a, b] = c.parts[i], job = createImageBitmap(new Blob([c.bytes.subarray(a, b)], { type: c.clip.type })).then((image) => {
      if (c.gone) return image.close();
      const size = image.width * image.height * 4; c.ready.set(i, { image, size, used: clock }); held += size; room();
    }, () => { c.failed.add(i); }).finally(() => { waiting--; c.coming.delete(i); });
    c.coming.set(i, job); return job;
  }
  let nudge = 0;
  const arrived = () => { if (nudge || typeof requestAnimationFrame === 'undefined') return; nudge = requestAnimationFrame(() => { nudge = 0; api.onready?.(); }); };
  // The picture to draw now. If its frame is still being unpacked, the nearest one stands in and a redraw follows.
  function frame(im, local, l, p, song) {
    const c = im?.pulseClip; if (!c) return im;
    const i = index(c.clip, l, p, local, song); clock++;
    if (asked) { asked.push([c, i]); return im; }
    const got = c.ready.get(i);
    const ahead = l?.clip?.reverse ? -1 : 1, n = c.parts.length; for (let k = 1; k <= 8 && waiting < 10; k++) decode(c, wrap(i + k * ahead, n));
    if (got) { got.used = clock; got.image.pulseClear = im.pulseClear; return got.image; }
    decode(c, i).then(arrived);
    let best = null, far = Infinity; for (const [k, f] of c.ready) { const d = Math.min(Math.abs(k - i), n - Math.abs(k - i)); if (d < far) { far = d; best = f; } }
    if (best) best.used = clock;
    return best?.image || im;
  }
  // Before an exact frame: ask a tiny copy of the film which clip frames it would draw, then wait for those.
  let slate = null;
  async function prepare(p, time, images) {
    const clips = [...images.values()].filter((im) => im.pulseClip); if (!clips.length) return;
    const ids = new Set([...images].filter(([, im]) => im.pulseClip).map(([id]) => id)), scale = 32 / Math.max(p.width, p.height), lab = [];
    const small = { ...p, width: Math.max(8, Math.round(p.width * scale)), height: Math.max(8, Math.round(p.height * scale)), captions: [], overlays: [], grade: undefined, scenes: p.scenes.map((s) => { if (s.experimental && [...ids].some((id) => JSON.stringify(s.experimental).includes(id))) lab.push(s); return { ...s, experimental: null, overlays: [], layers: s.layers.filter((l) => l.type === 'image' && ids.has(l.assetId)).map((l) => ({ ...l, maskId: undefined, maskOnly: false })) }; }) };
    slate ||= document.createElement('canvas'); asked = [];
    let list; try { root.Pulse.render(slate, small, time, images, null); } finally { list = asked; asked = null; }
    // Clips inside a drawn visual follow that visual's own clock, so the whole clip is unpacked.
    if (lab.length && lab.includes(root.Pulse.at(p, time)?.scene)) for (const c of clips.map((im) => im.pulseClip)) if (c.clip.width * c.clip.height * 4 * c.parts.length < BUDGET) for (let i = 0; i < c.parts.length; i++) list.push([c, i]);
    clock++; for (const [c, i] of list) { const f = c.ready.get(i); if (f) f.used = clock + 2; }
    await Promise.all(list.map(([c, i]) => decode(c, i)));
    for (const [c, i] of list) if (c.failed.has(i)) throw Error('Part of a clip could not be read. Import it again.');
  }
  const wrapLab = (E) => { if (!E) return; const before = E.prepareFrame; E.prepareFrame = async (target, p, time, images, ...rest) => { await prepare(p, time, images); return before?.(target, p, time, images, ...rest); }; };

  const api = { plays, LIMITS, normalise, settings, index, pack, attach, release, keep, frame, prepare, get held() { return held; } };
  if (node) module.exports = api;
  else { root.PulseClips = api; root.PulseMedia = { frame }; wrapLab(root.PulseExperimental); }
})(typeof window !== 'undefined' ? window : globalThis);
