// SPDX-License-Identifier: MIT
// Builds every drawn example. Each film shows something the gallery previews cannot: how looks work together with words, pictures and music.
const fs = require('fs'), path = require('path');
const P = require('./Web/core.js'), Catalogue = require('./Web/catalogue.js'), Composition = require('./Web/composition.js'), Direction = require('./Web/direction.js'), Picture = require('./Web/picture-fx.js');
const out = path.join(__dirname, '../Examples'), examples = {};
const save = (p) => { P.validate(p); examples[p.name] = p; fs.writeFileSync(path.join(out, p.name + '.jagopulse'), JSON.stringify(p, null, 2)); };
for (const old of fs.readdirSync(out)) if (old.endsWith('.jagopulse')) fs.unlinkSync(path.join(out, old));

// One scene of a named look, in a named palette.
function scene(p, i, family, look, palette, words, duration) {
  const q = P.create(), entry = Catalogue.byName[family], variant = entry.looks.find((l) => l.name === look);
  if (!variant) throw Error('No look called ' + look + ' in ' + family);
  Object.assign(q, { recipe: family, palette, textMode: 'none', familyVariant: variant.id, width: p.width, height: p.height, duration, count: 1, musicCuts: false, presence: p.presence, beatPunch: p.beatPunch });
  const s = P.generate(q, p.name + i).scenes[0], ink = P.palettes[palette][1];
  Composition.remapScene(s, 0, i);
  Object.assign(s, { id: 's' + i, name: look, duration });
  if (words) s.layers.push(P.layer('s' + i + '-words', 'text', { name: 'Headline', text: words, font: p.exampleFont || 'Arial Black', color: ink, size: p.exampleSize || 0.15, x: 0.5, y: 0.5, motion: 'rise', react: 'accent', reactTarget: 'scale', reactAmount: 0.18, textWrap: true, textWidth: 0.86 }));
  return s;
}
function film(name, looks, options = {}) {
  const p = P.create(), { font, size, seconds = 4, ...rest } = options;
  Object.assign(p, { name, textMode: 'none', width: 1280, height: 720, presence: 0.7, beatPunch: 0.6, exampleFont: font, exampleSize: size, transition: 'cut', ...rest });
  p.recipe = looks[0][0];
  p.scenes = looks.map(([family, look, palette, words], i) => scene(p, i, family, look, palette, words, seconds));
  p.duration = looks.length * seconds; p.count = looks.length;
  delete p.exampleFont; delete p.exampleSize;
  save(p);
}

// Made for a beat
film('Four on the floor', [['Shockwaves', 'Drum rings', 4], ['Light wall', 'Level wall', 4], ['Poster shapes', 'Round cuts', 4], ['Beat confetti', 'Dot burst', 4], ['Optical tunnel', 'Endless frames', 4], ['Sunburst', 'Strobe wheel', 4]]);
film('Paper party', [['Poster shapes', 'Sharp cuts', 2], ['Beat confetti', 'Cut-paper pops', 2], ['Living tiles', 'Quarter-circle dance', 2], ['Paper garden', 'Layered rosette', 2], ['Poster shapes', 'Arc stacks', 2], ['Sunburst', 'Rising sun', 2]]);
film('Low end', [['Spectral landscape', 'Spectral waterfall', 7], ['Light trails', 'Electric threads', 7], ['Resonant bars', 'Mirrored reeds', 7], ['Contour horizon', 'Layered horizon', 7]], { seconds: 6, transition: 'dissolve', beatPunch: 0.4 });
film('Acid lines', [['Moiré interference', 'Circular interference', 6], ['Light wall', 'Signal scroll', 6], ['Optical tunnel', 'Offset portals', 6], ['Tessellated prisms', 'Isometric city', 6], ['Shockwaves', 'Hex impact', 6], ['Kaleidoscope', 'Prism facets', 6]]);
film('Warm strobes', [['Sunburst', 'Corner rays', 5], ['Beat confetti', 'Paper cannons', 5], ['Prismatic beams', 'Stage fan', 5], ['Light wall', 'Checker flash', 5], ['Soft light', 'Glass planes', 5], ['Shockwaves', 'Wandering hits', 5]]);
film('Endless floor', [['Truchet paths', 'Looping pipes', 4], ['Packed circles', 'Record crate', 4], ['Endless tilings', 'Circle limit', 4], ['Truchet paths', 'Triple track', 4], ['Packed circles', 'Planets', 4], ['Endless tilings', 'Unrolled strip', 4]]);


// Slow and ambient
film('Sand and string', [['Chladni plates', 'Sand on brass', 5], ['Harmonograph', 'Rotary figure', 5], ['Strange attractors', 'Drifting silk', 5], ['Sunflower spirals', 'Seed head', 5], ['Chladni plates', 'Round plate', 5], ['Strange attractors', 'Butterfly', 5]], { seconds: 8, transition: 'dissolve', transitionLength: 1.2, beatPunch: 0.25 });
film('Afterglow', [['Soft light', 'Defocused lights', 5], ['Light leaks', 'Warm exposure', 5], ['Soft light', 'Luminous rings', 5]], { seconds: 6, transition: 'dissolve', transitionLength: 1.5, loop: true, loopBlend: 1, beatPunch: 0.15 });
film('Tide and drift', [['Aurora curtains', 'Veil', 6], ['Waveform ribbons', 'Amplitude silk', 6], ['Ink blooms', 'Watercolour bloom', 6], ['Ribbon helix', 'Braided helix', 6]], { seconds: 6, transition: 'dissolve', transitionLength: 1.5, beatPunch: 0.15 });

// Words and posters
film('Out tonight', [['Shockwaves', 'Drum rings', 2, 'OUT\nTONIGHT'], ['Sunburst', 'Rising sun', 2, 'DOORS\nAT NINE'], ['Optical tunnel', 'Endless frames', 2, 'BRING\nEVERYONE']], { width: 720, height: 1280, size: 0.17 });
film('Loud words', [['Shockwaves', 'Drum rings', 4, 'TURN\nIT UP'], ['Halftone drift', 'Dot tide', 7, 'ONE MORE\nTIME'], ['Interference discs', 'Twin circles', 5, 'STAY\nLOUD'], ['Optical tunnel', 'Circular descent', 6, 'GO\nAGAIN']], { size: 0.2 });

// The six direction recipes, at full strength
for (const spec of require('./Web/styles.js').specs) {
  let p = P.create();
  require('./Web/styles.js').configure(p, spec.id);
  Object.assign(p, { name: spec.name, duration: 24, count: 6, autoCount: false, width: 1280, height: 720, seed: 'collection-' + spec.id });
  save(P.generate(p, p.seed));
}
for (const spec of require('./Web/film.js').recipes.filter((s) => ['journey', 'groove'].includes(s.id) || /journey|groove/i.test(s.name))) {
  let p = P.create();
  require('./Web/film.js').recipe(p, spec.id);
  Object.assign(p, { name: spec.name, duration: 32, count: 8, autoCount: false, width: 1280, height: 720, seed: 'recipe-study-' + spec.id, palette: 4 });
  p = P.generate(p, p.seed);
  if (spec.id === 'groove') {
    const bank = require('./Web/directions.js');
    bank.add(p, bank.capture(p, 'First graphic direction', 'graphic-first'));
    bank.add(p, bank.capture(P.generate(p, 'graphic-alternative'), 'Another way through', 'graphic-second'));
  }
  save(p);
}
{
  let p = P.create();
  Direction.applyBrief(p, 'poster');
  Object.assign(p, { name: 'Make room', recipe: 'Kinetic type', palette: 2, duration: 12, count: 3, seed: 'make-room', textMode: 'headlines' });
  p = P.generate(p, p.seed);
  p.scenes.forEach((s, i) => { for (const l of s.layers) if (l.name === 'Headline') l.text = ['MAKE ROOM\nFOR IDEAS', 'A LITTLE\nMOTION', 'GO YOUR\nOWN WAY'][i]; });
  save(p);
}
{
  let p = P.create();
  Object.assign(p, { name: 'Words in motion', recipe: 'Aurora curtains', duration: 12, count: 3, textMode: 'none', palette: 4, seed: 'words-in-motion', captionStyle: 'karaoke', captionFont: 'Georgia', captionSize: 0.085, captionY: 0.5, captionWidth: 0.8, captionMotion: 'fade', captionColour: '#fff4da', captionHighlight: '#ffc53a', captionBackdrop: 0.25, captionOutline: 0.07, captions: [{ start: 0.4, end: 3.5, text: 'LET THE COLOUR FIND ITS WAY' }, { start: 4, end: 7.5, text: 'MAKE A LITTLE ROOM TO PLAY' }, { start: 8, end: 11.7, text: 'AND LET THE LAST LIGHT STAY' }] });
  p = P.generate(p, p.seed);
  for (const c of p.captions) { c.words = require('./Web/lyrics.js').words(c); c.wordTiming = 'estimated'; }
  save(p);
}

// Pictures: an original drawing, treated to the beat.
const svg = (body, w, h) => 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + body + '</svg>').toString('base64');
{
  const hill = (y, a, c, k) => { let d = 'M0 900V' + y; for (let x = 0; x <= 1600; x += 40) d += 'L' + x + ' ' + (y - Math.sin(x / 210 + k) * a - Math.sin(x / 83 + k * 3) * a * 0.35).toFixed(0); return '<path d="' + d + 'V900Z" fill="' + c + '"/>'; };
  const rays = Array.from({ length: 18 }, (_, i) => '<path d="M800 430L' + (800 + Math.cos((i / 18) * 6.283) * 1400).toFixed(0) + ' ' + (430 + Math.sin((i / 18) * 6.283) * 1400).toFixed(0) + 'L' + (800 + Math.cos(((i + 0.5) / 18) * 6.283) * 1400).toFixed(0) + ' ' + (430 + Math.sin(((i + 0.5) / 18) * 6.283) * 1400).toFixed(0) + 'Z" fill="#f7b267" opacity=".55"/>').join('');
  const birds = [[420, 220, 1], [500, 180, 0.7], [1130, 250, 0.9], [1220, 200, 0.6]].map(([x, y, s]) => '<path d="M' + (x - 34 * s) + ' ' + (y - 10 * s) + 'Q' + (x - 14 * s) + ' ' + (y - 22 * s) + ' ' + x + ' ' + y + 'Q' + (x + 14 * s) + ' ' + (y - 22 * s) + ' ' + (x + 34 * s) + ' ' + (y - 10 * s) + '" fill="none" stroke="#2b1b3d" stroke-width="' + 7 * s + '" stroke-linecap="round"/>').join('');
  const art = svg('<rect width="1600" height="900" fill="#f4845f"/>' + rays + '<circle cx="800" cy="430" r="210" fill="#ffe8c2"/>' + birds + hill(560, 46, '#d1495b', 0.4) + hill(650, 40, '#8f2d56', 2) + hill(740, 34, '#4a2545', 3.6) + hill(830, 24, '#2b1b3d', 5), 1600, 900);
  const p = P.create(), pictures = [{ id: 'evening-hills', name: 'Evening hills', width: 1600, height: 900, clear: false }];
  Object.assign(p, { name: 'One picture, six ways', duration: 24, width: 1280, height: 720, textMode: 'none', presence: 0.7, beatPunch: 0.6, assets: [{ id: 'evening-hills', kind: 'image', name: 'Evening hills.svg', data: art }] });
  p.scenes = Picture.scenes(p, pictures, 'evening', P.layer, ['#ffe8c2', '#f4845f', '#2b1b3d']);
  save(p);
}
{
  const eyes = Array.from({ length: 4 }, (_, i) => { const op = [18, 9, 1, 9][i]; return '<g transform="translate(' + i * 120 + ',0)"><ellipse cx="60" cy="40" rx="40" ry="' + op + '" fill="#f6ecd0"/><ellipse cx="60" cy="40" rx="' + Math.min(12, op) + '" ry="' + Math.min(16, op) + '" fill="#142b30"/></g>'; }).join('');
  const p = P.create();
  Object.assign(p, { name: 'Sideways glances', duration: 12, width: 1280, height: 720, loop: true, loopBlend: 0.4, recipe: 'Staggered motifs', textMode: 'none', assets: [{ id: 'eye-sheet', kind: 'image', name: 'Original blinking eye sheet.svg', data: svg(eyes, 480, 80) }], scenes: [{ id: 'eyes', name: 'Sliding eyes', duration: 12, background: '#142b30', layers: [P.layer('eyes', 'image', { name: 'Blinking repeat · slides left', assetId: 'eye-sheet', x: 0.5, y: 0.5, w: 1, h: 1, motion: 'still', react: 'none', fit: 'contain', sheet: { cols: 4, rows: 1, frames: 4, fps: 4 }, repeat: { cols: 8, rows: 5, stagger: 0.04 }, drift: { mode: 'pan', angle: 180, rate: 1 / 30, amount: 0.15, continuous: true } })] }] });
  save(p);
}

// Every family once, three seconds each: the quick tour.
{
  const p = P.create(), families = Catalogue.families.map((f) => f.name);
  Object.assign(p, { name: 'Pulse sampler', width: 1280, height: 720, textMode: 'none', transition: 'cut', count: families.length, duration: families.length * 3 });
  p.scenes = families.map((family, i) => { const s = scene(p, i, family, Catalogue.byName[family].looks[i % 3].name, (i * 3 + 4) % 8, '', 3); s.name = family; return s; });
  save(p);
}
fs.writeFileSync(path.join(__dirname, 'Web/examples.js'), '// SPDX-License-Identifier: MIT\nwindow.PulseExamples=' + JSON.stringify(examples) + ';');

// Extended experimental examples share the same source as the in-app gallery.
{
  const folder = path.join(out, 'Experimental instruments');
  fs.mkdirSync(folder, { recursive: true });
  for (const { name, project } of require('./Web/style-examples.js').create(P, require('./Web/experimental.js'), require('./Web/design-engine.js'))) fs.writeFileSync(path.join(folder, name.replace(/[^a-z0-9]+/gi, '-') + '.jagopulse'), JSON.stringify(project, null, 2));
}
console.log(Object.keys(examples).length + ' examples: ' + Object.keys(examples).join(', '));
