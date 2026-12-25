// SPDX-License-Identifier: MIT
// Natural systems: what each one is called, which controls it has and where they start. Drawing lives in nature-renderer.js and living-renderer.js.
(function (root) {
  'use strict';
  const families = { fire: 'Living fire', gravity: 'Bent light', clouds: 'Cloud flight', land: 'Rain-carved land', ink: 'Ink & smoke', colony: 'Living networks' };
  // Each look carries its own starting values, in the order of its engine's controls.
  const controls = {
    fire: [['height', 'Flame height'], ['spread', 'Width'], ['wild', 'Wildness'], ['wind', 'Wind'], ['sparks', 'Sparks'], ['smoke', 'Smoke']],
    gravity: [['tilt', 'Look down on it'], ['near', 'How close'], ['disc', 'Glowing disc'], ['spin', 'Disc speed'], ['stars', 'Stars'], ['dust', 'Star dust']],
    clouds: [['cover', 'How much cloud'], ['altitude', 'Flying height'], ['sun', 'Sun height'], ['puff', 'Billows'], ['haze', 'Haze'], ['travel', 'Flying speed']],
    land: [['relief', 'Height'], ['carve', 'Worn by rain'], ['snow', 'Snow'], ['water', 'Water level'], ['sun', 'Sun height'], ['travel', 'Flying speed']],
    ink: [['amount', 'How much ink'], ['force', 'Push'], ['swirl', 'Swirl'], ['fade', 'How long it lasts'], ['rise', 'Sinks or rises'], ['depth', 'Raised edges']],
    colony: [['reach', 'Reach'], ['turn', 'Curl'], ['fade', 'How long trails last'], ['crowd', 'Crowd'], ['wander', 'Wander'], ['depth', 'Raised edges']],
  };
  const looks = {
    fire: [['Bonfire', [.78, .72, .5, .5, .7, .4], 0], ['Spectrum of flame', [.6, .8, .45, .5, .45, .2], 0], ['Ring of fire', [.5, .55, .5, .5, .6, .15], .15], ['Spirit flame', [.8, .4, .6, .5, .3, .1], 1]],
    gravity: [['Event horizon', [.12, .5, .8, .5, .5, .4], .25], ['Above the disc', [.62, .42, .9, .5, .4, .3], .5], ['Wandering lens', [.3, .55, 0, .5, .8, 1], .3], ['Hungry giant', [.24, .85, 1, .7, .3, .2], .5]],
    clouds: [['Above the clouds', [.55, .72, .22, .5, .4, .4], .2], ['Thunderhead', [.72, .5, .3, .7, .3, .12], .35], ['Cloud canyon', [.62, .34, .5, .6, .3, .5], .1], ['Painted sky', [.5, .55, .2, .55, .45, .35], 1]],
    land: [['Snowline', [.62, .85, .72, .12, .32, .35], .1], ['Canyon country', [.55, 1, 0, .12, .28, .35], .1], ['Drowned valleys', [.55, .75, .12, .55, .16, .35], .25], ['Night contours', [.65, .9, 0, .2, .5, .35], 1]],
    ink: [['Ink in water', [.6, .45, .5, .72, .36, .2], 1], ['Smoke plumes', [.5, .4, .6, .5, .8, .08], 1], ['Marbled oil', [.7, .45, .4, .9, .5, .7], 1], ['Colliding jets', [.6, .7, .5, .45, .5, .12], 1], ['Melting picture', [.5, .55, .5, .5, .5, .3], 1]],
    colony: [['Golden veins', [.45, .4, .55, .6, .25, .6], 1], ['Rival colonies', [.5, .45, .55, .7, .25, .4], 1], ['Coral lace', [.48, .82, .12, 1, .25, .8], 1], ['Star roads', [.8, .22, .7, .35, .1, .2], 1]],
  };
  const names = Object.fromEntries(Object.entries(looks).map(([k, v]) => [k, v.map((l) => l[0])]));
  const purposes = {
    fire: 'Flames built up in depth. Bass lifts them, beats throw sparks. Spectrum of flame makes a flame for each part of the sound.',
    gravity: 'Every ray of light is bent on its way past, so you see the back of the disc over the top. Beats send light around it.',
    clouds: 'Fly through solid cloud lit by one sun. Beats set off lightning inside the Thunderhead.',
    land: 'Mountains worn down by tens of thousands of raindrops. The rain can carry on carving through the scene.',
    ink: 'A real liquid: colour pours in and mixes. Beats push it. Melting picture stirs your own image, then lets it settle.',
    colony: 'A hundred thousand tiny travellers follow each other’s trails and grow roads. Beats scatter them.',
  };
  const has = (e) => Object.hasOwn(families, e), living = (e) => e === 'ink' || e === 'colony', clamp = (v, a, b, f) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : f));
  function normalise(v, engine, look) {
    v = v && typeof v === 'object' ? v : {};
    const of = engine + ':' + look; // Settings belong to the look they were made for; a different look starts from its own.
    if (v.of && v.of !== of) v = { seed: v.seed, asset: v.asset };
    const preset = looks[engine][Math.min(look, looks[engine].length - 1)], out = { of };
    controls[engine].forEach(([k], i) => { out[k] = clamp(v[k], 0, 1, preset[1][i]); });
    out.tint = clamp(v.tint, 0, 1, preset[2]);
    out.seed = String(v.seed ?? 'first').slice(0, 80);
    if (engine === 'land') out.growing = v.growing === true;
    if (living(engine)) out.asset = String(v.asset || '').slice(0, 120);
    if (engine === 'ink') out.paper = v.paper === undefined ? look === 0 : v.paper === true;
    return out;
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const api = { families, controls, looks: names, purposes, normalise, has, living, hash, random };
  if (typeof module !== 'undefined') module.exports = api; else root.PulseNature = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
