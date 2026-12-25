// SPDX-License-Identifier: MIT
// Drop a picture on the window and it plays to the music. Everything made here is an ordinary editable film.
(function () {
  'use strict';
  const X = PulsePicture, by = (id) => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const button = (text, run, cls) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = run; return b; };
  const isPicture = (f) => /\.(png|apng|gif|jpe?g|webp|svg)$/i.test(f.name) || /^image\//.test(f.type), isClip = PulseClipImport.isVideo, isFilm = (f) => /\.jagopulse$/i.test(f.name);
  const picker = el('input'); picker.type = 'file'; picker.multiple = true; picker.accept = '.apng,image/gif,image/png,image/jpeg,image/webp,image/svg+xml,video/*,.mp4,.m4v,.mov,.webm,.mkv,audio/*'; picker.hidden = true; picker.id = 'pictureFiles';

  /* ---------- Making the film ---------- */
  function read(asset) {
    const im = images.get(asset.id), c = document.createElement('canvas'); c.width = c.height = 48;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 48, 48);
    const px = g.getImageData(0, 0, 48, 48).data; let empty = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 40) empty++;
    return { id: asset.id, name: asset.name, width: im.naturalWidth || im.width, height: im.naturalHeight || im.height, clear: empty > 230, clip: !!asset.clip, depth: !!asset.depth, px };
  }
  function pictureFilm(ids, seed = 'picture-' + Math.random().toString(36).slice(2, 9)) {
    const pictures = project.assets.filter((a) => ids.includes(a.id) && images.get(a.id)).map(read);
    if (!pictures.length) return;
    change(() => {
      let colours = null;
      if (by('pictureColours').checked) try { colours = PulsePalette.extract(pictures[0].px); } catch {}
      const c = colours || PulsePalette.get(project), locked = project.scenes.some((s) => s.locked);
      if (locked) throw Error('Unlock the kept scenes first, or add the picture to one scene.');
      project.scenes = X.scenes(project, pictures, seed, Pulse.layer, [c.secondary, c.highlight, pictures[0].clear ? c.background : '#08080c']);
      if (colours) { project.rolePalette = { ...colours }; project.cycleColours = [colours.secondary, colours.highlight, colours.primary, colours.background]; }
      Object.assign(project, { ...Pulse.create && { presence: project.presence || 0.6, beatPunch: Math.min(project.beatPunch || 0.3, 0.3) }, transition: 'cut' });
      time = 0; sceneIndex = 0; selected = null;
    }, true);
    status(project.audio ? 'Your picture is playing to the music. Try another mix, or select it to change how it moves.' : 'Your picture moves to ' + project.bpm + ' BPM. Add music and it follows the track.');
    taskUI?.open?.('create'); refresh();
  }
  const used = () => [...new Set(project.scenes.flatMap((s) => s.layers.filter((l) => l.type === 'image' && l.pictureFx && l.pictureFx.kind !== 'soft').map((l) => l.assetId)))];
  function addHere(ids) {
    change(() => {
      if (scene().layers.length + ids.length > 40) throw Error('This scene is full. Remove something first.');
      ids.forEach((id, i) => { const pic = read(project.assets.find((a) => a.id === id)), box = Math.min(1, (pic.width / pic.height) * (project.height / project.width) || 1), l = Pulse.layer('manual-' + crypto.randomUUID(), 'image', { assetId: id, name: pic.name.slice(0, 80), x: 0.5 + (i % 3) * 0.04, y: 0.5 + (i % 3) * 0.04, w: 0.6 * Math.max(0.3, box), h: 0.6, size: 0.2, motion: 'still', fit: 'contain', aboveVisual: true, pictureFx: { kind: 'zoom', amount: 0.6, seed: i }, ...(pic.clip && { clip: { play: 'film', from: 0, speed: 1 } }), ...(pic.depth && { apart: { amount: 0.6, move: 'sway', on: 'all' } }) }); scene().layers.push(l); selected = l.id; });
    }, true);
    status('Added to this scene. Style has the ways it can move with the music.');
  }

  /* ---------- Bringing files in ---------- */
  const ask = el('dialog'); ask.id = 'pictureDialog'; ask.setAttribute('aria-labelledby', 'pictureTitle');
  let waiting = [];
  const title = el('h2'), strip = el('div', '', 'pictureStrip'), words = el('p', '', 'help'); title.id = 'pictureTitle';
  const make = button('Make a film from it', () => { ask.close(); pictureFilm(waiting); }, 'primary'), place = button('Add to this scene', () => { ask.close(); addHere(waiting); }), later = button('Just keep it in Artwork', () => ask.close());
  const deep = button('Paint its depth first…', async () => { ask.close(); const [one] = waiting; await PulseDepthEditor.edit(one); waiting = [one]; offer(); }); deep.id = 'pictureDeep';
  make.id = 'pictureMake'; place.id = 'picturePlace'; later.id = 'pictureLater';
  const row = el('div', '', 'pictureChoices'); row.append(make, place, deep, later); ask.append(title, strip, words, row); document.body.append(ask, picker);
  const quiet = () => new Promise((done) => { const look = () => (document.querySelector('dialog[open]') ? setTimeout(look, 200) : done()); look(); });
  async function bring(files, direct) {
    if (exporting) return;
    const before = new Set(project.assets.map((a) => a.id)); await importFiles(files);
    const ids = project.assets.filter((a) => a.kind === 'image' && !before.has(a.id)).map((a) => a.id);
    if (!ids.length) return;
    await quiet();
    if (direct) return pictureFilm(ids);
    waiting = ids; offer();
  }
  function offer() {
    const ids = waiting, many = ids.length > 1, all = ids.map((id) => project.assets.find((a) => a.id === id)), clips = all.filter((a) => a.clip).length, word = clips === ids.length ? 'clip' : 'picture';
    title.textContent = many ? ids.length + ' ' + word + 's added' : word[0].toUpperCase() + word.slice(1) + ' added'; deep.hidden = many || clips > 0 || !!images.get(ids[0])?.pulseFrames; make.textContent = many ? 'Make a film from them' : 'Make a film from it'; later.textContent = many ? 'Just keep them in Artwork' : 'Just keep it in Artwork';
    words.textContent = 'A new film replaces the scenes you have now. Undo brings them back.';
    strip.replaceChildren(...ids.slice(0, 4).map((id) => { const im = el('img'); im.src = project.assets.find((a) => a.id === id).data; im.alt = ''; return im; }));
    ask.showModal(); make.focus();
  }
  picker.onchange = async () => { const files = [...picker.files]; picker.value = ''; if (files.length) await bring(files, true); };
  const veil = el('div', '', 'pictureVeil'); veil.hidden = true; veil.append(el('strong', 'Drop it here'), el('span', 'Pictures, video clips, music, fonts or a Pulse project')); document.body.append(veil);
  let depth = 0; const carries = (e) => [...(e.dataTransfer?.items || [])].some((i) => i.kind === 'file');
  addEventListener('dragenter', (e) => { if (!carries(e) || document.querySelector('dialog[open]')) return; depth++; veil.hidden = false; });
  addEventListener('dragleave', (e) => { if (!carries(e)) return; depth = Math.max(0, depth - 1); if (!depth) veil.hidden = true; });
  addEventListener('dragover', (e) => { if (carries(e)) e.preventDefault(); });
  addEventListener('drop', async (e) => {
    depth = 0; veil.hidden = true;
    const files = [...(e.dataTransfer?.files || [])]; if (!files.length || e.defaultPrevented) return;
    e.preventDefault(); if (document.querySelector('dialog[open]')) return;
    const film = files.find(isFilm);
    if (film) { const list = new DataTransfer(); list.items.add(film); by('projectFile').files = list.files; by('projectFile').dispatchEvent(new Event('change', { bubbles: true })); return; }
    await bring(files, false);
  });

  /* ---------- Create ---------- */
  const card = el('details', '', 'card'); card.id = 'pictureCard'; card.open = true;
  const start = button('Start from a picture or clip…', () => picker.click()), again = button('Try another mix', () => pictureFilm(used())), colours = el('label', '', 'check'), tick = el('input');
  start.id = 'pictureStart'; again.id = 'pictureAgain'; tick.type = 'checkbox'; tick.checked = true; tick.id = 'pictureColours'; colours.append(tick, ' Take the colours from it');
  card.append(el('summary', 'Your pictures'), el('p', 'Choose pictures or video clips, or drop them anywhere on the window. They move with your music straight away.', 'help'), start, again, colours);
  const track = [...document.querySelectorAll('details.card>summary')].find((s) => s.textContent === 'Track and length')?.parentElement; track?.before(card);

  /* ---------- One picture ---------- */
  const panel = el('section'); panel.id = 'pictureMotion'; const pick = el('select'), much = el('input'), pickLabel = el('label', 'With the music'), muchLabel = el('label', 'Strength');
  pick.id = 'pictureKind'; much.id = 'pictureAmount'; much.type = 'range'; much.min = 0; much.max = 1; much.step = 0.01; for (const [k, name] of Object.entries(X.kinds)) pick.add(new Option(name, k));
  pickLabel.append(pick); muchLabel.append(much); panel.append(pickLabel, muchLabel);
  // How a clip plays.
  const choice = (id, label, list) => { const s = el('select'), l = el('label', label); s.id = id; for (const [k, n] of Object.entries(list)) s.add(new Option(n, k)); l.append(s); return [l, s]; }, slide = (id, label, min, max, step) => { const s = el('input'), l = el('label', label); Object.assign(s, { id, type: 'range', min, max, step }); l.append(s); return [l, s]; };
  const clips = el('section'), [playL, playS] = choice('clipPlay', 'Clip plays', PulseClips.plays), [fromL, fromS] = slide('clipStart', 'Start from', 0, 0.99, 0.01), [speedL, speedS] = slide('clipSpeed', 'Clip speed', 0.1, 4, 0.05), backL = el('label', '', 'check'), backS = el('input');
  clips.id = 'clipMotion'; backS.type = 'checkbox'; backS.id = 'clipBack'; backL.append(backS, ' Play backwards'); clips.append(playL, fromL, speedL, backL);
  // How a painted picture comes apart.
  const deepBox = el('section'), paintIt = button('Paint its depth…', async () => { const l = layer(); if (l?.type === 'image') await PulseDepthEditor.edit(l.assetId); }, 'wide'), [amountL, amountS] = slide('depthAmount', 'Depth', 0, 1, 0.01), [moveL, moveS] = choice('depthMove', 'Depth moves', PulseDepthPaint.moves), [onL, onS] = choice('depthOn', 'Music treats', PulseDepthPaint.targets);
  deepBox.id = 'depthMotion'; paintIt.id = 'depthPaint'; deepBox.append(amountL, moveL, onL, paintIt); panel.append(clips, deepBox); by('imageSizing').before(panel);
  const edit = (patch, rebuild) => { const l = layer(); if (l?.type !== 'image' || l.locked) return status('Unlock this picture first.'); const next = X.normalise({ seed: 0, amount: 0.6, ...l.pictureFx, ...patch }); if (next) l.pictureFx = next; else delete l.pictureFx; };
  pick.onchange = () => { change(() => edit({ kind: pick.value })); refresh(); };
  let held = false; much.onpointerdown = () => (held = false);
  much.oninput = () => { if (!held) { checkpoint(); held = true; } edit({ kind: pick.value, amount: +much.value }); mark(); draw(); }; much.onchange = () => (held = false);
  const alter = (key, base, norm) => (patch) => { const l = layer(); if (l?.type !== 'image' || l.locked) return status('Unlock this picture first.'); const next = norm({ ...base, ...l[key], ...patch }); if (next) l[key] = next; else delete l[key]; };
  const clipSet = alter('clip', { play: 'scene', from: 0, speed: 1 }, PulseClips.settings), depthSet = alter('apart', { amount: 0.6, move: 'sway', on: 'all' }, PulseDepthPaint.normalise);
  const slides = (input, run) => { let on = false; input.onpointerdown = () => (on = false); input.oninput = () => { if (!on) { checkpoint(); on = true; } run(+input.value); mark(); draw(); }; input.onchange = () => { on = false; refresh(); }; };
  playS.onchange = () => { change(() => clipSet({ play: playS.value })); refresh(); }; backS.onchange = () => change(() => clipSet({ reverse: backS.checked })); slides(fromS, (v) => clipSet({ from: v })); slides(speedS, (v) => clipSet({ speed: v }));
  moveS.onchange = () => change(() => depthSet({ move: moveS.value })); onS.onchange = () => change(() => depthSet({ on: onS.value })); slides(amountS, (v) => depthSet({ amount: v }));
  function refresh() {
    const l = layer(), on = l?.type === 'image'; panel.hidden = !on; again.hidden = !used().length; start.classList.toggle('wide', again.hidden);
    if (!on) return;
    pick.value = l.pictureFx?.kind || 'none'; if (document.activeElement !== much || !held) much.value = l.pictureFx?.amount ?? 0.6; muchLabel.hidden = pick.value === 'none'; pick.disabled = much.disabled = !!l.locked || !!l.sheet;
    const asset = project.assets.find((a) => a.id === l.assetId), c = PulseClips.settings(l.clip) || { play: 'scene', from: 0, speed: 1 }, d = PulseDepthPaint.normalise(l.apart), still = !asset?.clip && !images.get(l.assetId)?.pulseFrames && !l.sheet;
    clips.hidden = !asset?.clip || !!l.sheet; playS.value = c.play; backS.checked = !!c.reverse; if (document.activeElement !== fromS) fromS.value = c.from; if (document.activeElement !== speedS) speedS.value = c.speed; for (const f of [playS, backS, fromS, speedS, moveS, onS, amountS, paintIt]) f.disabled = !!l.locked;
    deepBox.hidden = !still; paintIt.textContent = asset?.depth ? 'Change its depth…' : 'Paint its depth…'; for (const f of [amountL, moveL, onL]) f.hidden = !asset?.depth; if (document.activeElement !== amountS) amountS.value = d?.amount ?? 0; moveS.value = d?.move || 'sway'; onS.value = d?.on || 'all'; moveL.hidden ||= !d; onL.hidden ||= !d || !l.pictureFx;
    pick.title = l.sheet ? 'Sprite sheets play their own frames.' : '';
  }
  const inspectBefore = inspect; inspect = function () { inspectBefore(); refresh(); };
  const syncBefore = syncExtended; syncExtended = function () { syncBefore(); refresh(); };
  refresh();
  window.PulsePictures = { film: pictureFilm, bring };
})();
