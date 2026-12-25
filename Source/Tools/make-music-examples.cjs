// SPDX-License-Identifier: MIT
// Builds the films that follow a song: each section of the arrangement gets its own place, colours and cutting speed.
// The music, its analysis and its drum hits are read from Examples/Music demos; only the pictures are written here.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), web = (f) => require(path.join(root, 'Web', f));
const P = web('core.js'), E = web('experimental.js'), D = web('design-engine.js'), Catalogue = web('catalogue.js'), Composition = web('composition.js'), Analysis = web('analysis.js');
const demos = path.join(root, '../Examples/Music demos'), controls = path.join(root, '../Examples/Music controls');
const byLook = {}; for (const [engine, looks] of Object.entries(E.looks)) looks.forEach((n, i) => { byLook[engine + '/' + n] = [engine, i]; });

// One shot: a look, how many bars it holds, and how it arrives.
function shot(p, i, [family, look, bars, extra = {}], sec, bar) {
  const duration = bars * bar, base = P.create(); let s;
  Object.assign(base, { width: p.width, height: p.height, duration, count: 1, textMode: 'none', musicCuts: false, presence: p.presence, beatPunch: p.beatPunch });
  if (Catalogue.byName[family]) {
    const variant = Catalogue.byName[family].looks.find((l) => l.name === look); if (!variant) throw Error('No look ' + family + ' / ' + look);
    s = P.generate(Object.assign(base, { recipe: family, familyVariant: variant.id }), p.name + family + look).scenes[0];
    Composition.remapScene(s, 0, i); s.layers.forEach((l, k) => { l.color = sec.colours[k % 3]; });
  } else {
    s = P.generate(base, p.name + i).scenes[0]; s.layers = [];
    const common = { colour: 'palette', replace: true, speed: 1, reaction: 0.7, ...extra.settings };
    if (family === 'workshop') { const v = Object.values(D.starters).find((d) => d.name === look); if (!v) throw Error('No starter ' + look); s.experimental = E.normalise({ ...common, engine: 'design', design: { parts: v.parts, stage: v.stage } }); }
    else { const found = byLook[family + '/' + look]; if (!found) throw Error('No look ' + family + ' / ' + look); s.experimental = E.normalise({ ...common, engine: found[0], look: found[1] }); }
  }
  return Object.assign(s, { id: 'shot-' + i, name: sec.name + ' · ' + look, duration, background: sec.background, transition: { type: extra.arrive || 'cut', duration: extra.over || Math.min(1.2, duration * 0.4), ease: 'smooth', colour: '#080b14' } });
}
function film(p, plan) {
  const bar = 240 / p.bpm, m = p.musicControls, scenes = []; let at = 0;
  for (const [k, sec] of plan.entries()) {
    const real = m.sections[k], bars = Math.round((real.end - real.start) / bar), used = sec.shots.reduce((n, v) => n + v[2], 0);
    if (Math.abs(bars - used) > 1e-6) throw Error(p.name + ' · ' + real.name + ' has ' + bars + ' bars but the shots fill ' + used);
    Object.assign(real, { feel: sec.feel, palette: sec.colours, family: '', motif: '', cutBeats: -1, motion: sec.motion ?? 1, reaction: sec.reaction ?? 1, density: sec.density ?? 1 });
    for (const v of sec.shots) { scenes.push(shot(p, scenes.length, v, { ...sec, name: real.name }, bar)); at += v[2] * bar; }
  }
  scenes[scenes.length - 1].duration += p.duration - at;
  Object.assign(p, { scenes, count: scenes.length, palette: 4, rolePalette: { background: plan[0].background, primary: plan[0].colours[0], secondary: plan[0].colours[1], highlight: plan[0].colours[2] } });
  return P.validate(p);
}
const looks = { presence: 0.75, beatPunch: 0.45, width: 1280, height: 720, transition: 'cut', transitionLength: 0.9, textMode: 'none', effects: [] };
const bright = { settings: { glow: 0.9, reaction: 1, speed: 1.3 } };
const night = { background: '#070a1c', colours: ['#5f8dff', '#9a6bff', '#dfe7ff'] };

// ---- Afterglow drive: dusk, out onto the road, into the city, and home again. It loops, so the last shot meets the first.
const dusk = { background: '#2a1433', colours: ['#ffe3bd', '#ff8a5c', '#d8508a'] }, city = { background: '#0b0a22', colours: ['#fff0d0', '#ff4fa3', '#36d6ff'] }, rain = { background: '#0a1826', colours: ['#e4f2ff', '#4fa9d8', '#7d78e8'] };
function afterglow(p) {
  return film(Object.assign(p, looks), [
    { ...dusk, feel: 'inherit', motion: 0.7, shots: [['water', 'Sunset swell', 1]] },
    { ...dusk, feel: 'verse', motion: 1.3, reaction: 1.4, shots: [['road', 'Palm coast', 2, { arrive: 'dissolve' }]] },
    { ...city, feel: 'chorus', shots: [['road', 'Neon circuit', 1, bright], ['Light wall', 'Level wall', 0.5], ['Sunburst', 'Corner rays', 0.5]] },
    { ...rain, feel: 'verse', motion: 1.3, reaction: 1.3, shots: [['road', 'Midnight city', 1, { arrive: 'dissolve' }], ['Soft light', 'Defocused lights', 1, { arrive: 'dissolve' }]] },
    { ...city, feel: 'chorus', shots: [['road', 'Neon circuit', 1, bright], ['Optical tunnel', 'Endless frames', 0.5], ['Shockwaves', 'Hex impact', 0.5], ['workshop', 'Ring meter', 1], ['Prismatic beams', 'Stage fan', 0.5], ['Sunburst', 'Rising sun', 0.5]] },
    { ...dusk, feel: 'outro', motion: 1.4, shots: [['road', 'Palm coast', 1, { arrive: 'dissolve' }]] },
  ]);
}
// ---- Window seat: rain on the glass, the country opening up, the sun coming out, and lights as the train gets in.
const morning = { background: '#2a2430', colours: ['#f3b98c', '#f6e6cf', '#7f9fb0'] };
const wet = { background: '#17252b', colours: ['#e9efe8', '#6fa3a3', '#c9a27c'] }, green = { background: '#1c2b26', colours: ['#f3ead0', '#7fb08a', '#dda15e'] }, sun = { background: '#3a2027', colours: ['#fff0cf', '#f2b04e', '#e2725b'] }, late = { background: '#141a2e', colours: ['#ffe9c4', '#e0a15a', '#7c8fc9'] };
function windowSeat(p) {
  return film(Object.assign(p, looks, { beatPunch: 0.2, transition: 'dissolve', transitionLength: 1.1 }), [
    { ...wet, feel: 'inherit', motion: 0.8, shots: [['flight', 'Light rain', 1]] },
    { ...morning, feel: 'verse', motion: 1.3, reaction: 1.3, shots: [['Contour horizon', 'Distant hills', 1, { arrive: 'dissolve' }]] },
    { ...green, feel: 'inherit', shots: [['Paper garden', 'Wild meadow', 1, { arrive: 'dissolve' }]] },
    { ...green, feel: 'build', motion: 1.1, shots: [['strata', 'Layered peaks', 1, { arrive: 'dissolve' }], ['Waveform ribbons', 'Amplitude silk', 1, { arrive: 'dissolve' }], ['Sunflower spirals', 'Petal spiral', 1, { arrive: 'dissolve' }]] },
    { ...sun, feel: 'chorus', shots: [['workshop', 'Opening bloom', 1, { arrive: 'dissolve' }]] },
    { ...late, feel: 'outro', motion: 1.2, shots: [['Soft light', 'Defocused lights', 1, { arrive: 'dissolve' }]] },
  ]);
}
// ---- Long way up: a black hole, a road, mountains falling away into cloud, a climb that keeps tightening, and the sun.
const wide = { settings: { quality: 960 } };
const lilac = { background: '#1a1838', colours: ['#f4eaff', '#b69bff', '#7fd0e8'] }, climb = { background: '#0a0714', colours: ['#fff2d8', '#ff5a4f', '#a03bff'] }, noon = { background: '#2b0d2e', colours: ['#fff3c9', '#ffb224', '#ff3f86'] }, dawn = { background: '#2c1b3a', colours: ['#ffeccb', '#ff9d6b', '#c46bb0'] }, teal = { background: '#04191f', colours: ['#e8fff4', '#19d3b0', '#4b8bff'] };
function longWayUp(p) {
  return film(Object.assign(p, looks, { beatPunch: 0.6, transitionLength: 1.4 }), [
    { ...night, feel: 'inherit', shots: [['gravity', 'Event horizon', 3, wide], ['Aurora curtains', 'Veil', 2, { arrive: 'dissolve' }]] },
    { ...teal, feel: 'verse', motion: 1.4, reaction: 1.5, density: 1.3, shots: [['road', 'Neon circuit', 2, bright], ['lattice', 'Pulse columns', 1], ['ink', 'Smoke plumes', 2, wide], ['Living tiles', 'Quarter-circle dance', 1], ['workshop', 'Mirrored tide', 1]] },
    { ...lilac, feel: 'breakdown', motion: 1.6, reaction: 1.8, density: 1.6, shots: [['land', 'Snowline', 2, { arrive: 'dissolve', settings: { quality: 960, nature: { tint: 0.12, travel: 0.5 } } }], ['clouds', 'Above the clouds', 3, { arrive: 'dissolve', settings: { quality: 960, roleColours: ['#7fb0e8', '#b69bff', '#ffe9d0'], nature: { tint: 0.45, travel: 0.6 } } }]] },
    { ...climb, feel: 'build', motion: 1.1, shots: [['workshop', 'Warp gate', 2, { arrive: 'dissolve' }], ['fire', 'Spectrum of flame', 1, wide], ['Optical tunnel', 'Endless frames', 0.5], ['Optical tunnel', 'Offset portals', 0.5], ['Prismatic beams', 'Interlaced rays', 0.25], ['Kaleidoscope', 'Prism facets', 0.25], ['Shockwaves', 'Hex impact', 0.25], ['space', 'Constellation sea', 0.25]] },
    { ...noon, feel: 'drop', shots: [['Sunburst', 'Rising sun', 1], ['Shockwaves', 'Drum rings', 0.5], ['Beat confetti', 'Dot burst', 0.5], ['workshop', 'Ring meter', 1], ['fire', 'Ring of fire', 1, wide], ['Light wall', 'Level wall', 0.5], ['Poster shapes', 'Round cuts', 0.5], ['workshop', 'Cut-glass kaleidoscope', 1], ['colony', 'Rival colonies', 1, wide], ['Sunburst', 'Strobe wheel', 0.5], ['Beat confetti', 'Cut-paper pops', 0.5], ['Sunburst', 'Rising sun', 1]] },
    { ...dawn, feel: 'outro', motion: 1.5, reaction: 1.4, shots: [['water', 'Sunset swell', 3, { arrive: 'dissolve' }]] },
  ]);
}
// ---- Verse and returning chorus: no recording, only its authored hits, so it stays a plain lesson in section controls.
function lesson(p) {
  return film(Object.assign(p, looks), [
    { ...wet, feel: 'verse', motion: 1.4, reaction: 1.4, density: 1.3, shots: [['Contour horizon', 'Mountain ridges', 2], ['Aurora curtains', 'Veil', 2, { arrive: 'dissolve' }]] },
    { ...city, feel: 'chorus', shots: [['road', 'Neon circuit', 1, bright], ['Shockwaves', 'Drum rings', 1], ['Light wall', 'Checker flash', 1], ['Sunburst', 'Rising sun', 1]] },
    { ...city, feel: 'chorus', shots: [['road', 'Neon circuit', 1, bright], ['Shockwaves', 'Drum rings', 1], ['Light wall', 'Checker flash', 1], ['Sunburst', 'Rising sun', 1]] },
  ]);
}

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), write = (f, p) => fs.writeFileSync(f, JSON.stringify(p));
const js = (value) => '// SPDX-License-Identifier: MIT\n{const demos=' + JSON.stringify(value) + ';for(const v of demos){PulseExamples[v.name]=v.project;document.getElementById("examples").add(new Option(v.name,v.name));}}\n';
const file = (n) => path.join(demos, n);

// The minute-long song is assembled once from its arrangement, its drum hits and a compact recording.
if (process.argv[2] === 'import') {
  const id = 'long-way-up', song = read(file(id + '.jagomusic')), hits = read(process.argv[3]), wav = fs.readFileSync(file(id + '.wav')), donor = read(file('afterglow-drive.jagopulse')), channels = wav.readUInt16LE(22), rate = wav.readUInt32LE(24), n = Math.floor((wav.length - 44) / 2 / channels), samples = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = 0; for (let c = 0; c < channels; c++) v += wav.readInt16LE(44 + (i * channels + c) * 2) / 32768; samples[i] = v / channels; }
  let at = 0; const bar = 240 / song.tempo, sections = song.sections.map((s) => { const start = at; at += s.bars * bar; return { id: s.id, name: s.name, start, end: at }; });
  const p = Object.assign(donor, { name: 'Sound + Pulse / Long way up', seed: 'long-way-up', duration: at, bpm: song.tempo, loop: false, beatOffset: 0, analysis: Analysis.analyse(samples, rate), audio: { name: 'Long way up · Sound demo.webm', data: 'data:audio/webm;base64,' + fs.readFileSync(file(id + '-playback.webm')).toString('base64') } });
  p.analysis.beats = Array.from({ length: Math.round(at / (60 / song.tempo)) }, (_, i) => ({ time: i * 60 / song.tempo, strength: 0.8 }));
  p.musicControls.sections = sections.map((s) => ({ feel: 'inherit', motion: 1, reaction: 1, density: 1, cutBeats: -1, family: '', motif: '', estimated: false, similarity: 0, ...s }));
  p.musicControls.cues = hits.map((h, i) => ({ id: 'sound-note-' + i, kind: h.pitch === 36 ? 'kick' : h.pitch === 38 ? 'snare' : 'custom', time: h.time, end: h.time, lane: 'hats-and-percussion', strength: Math.min(1, h.velocity), estimated: false }));
  p.sourceProvenance = { ...p.sourceProvenance, encoding: 'Compact 128kbps Opus playback; original 44.1kHz stereo WAV supplied separately', example: id };
  p.scenes = [P.generate(P.create(), 'start').scenes[0]]; write(file(id + '.jagopulse'), p);
}
const built = [['long-way-up', longWayUp], ['afterglow-drive', afterglow], ['window-seat', windowSeat]].map(([id, make]) => { const p = make(read(file(id + '.jagopulse'))); write(file(id + '.jagopulse'), p); return { name: p.name, project: p }; });
fs.writeFileSync(path.join(root, 'Web/sound-music-examples.js'), js(built));
const taught = path.join(controls, 'Verse-and-returning-chorus.jagopulse'), l = lesson(read(taught)); write(taught, l);
fs.writeFileSync(path.join(root, 'Web/music-controls-examples.js'), js([{ name: l.name, project: l }]));
console.log(built.map((b) => b.name + ': ' + b.project.scenes.length + ' shots, ' + b.project.duration.toFixed(1) + ' s').join('\n'));
