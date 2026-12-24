// SPDX-License-Identifier: MIT
// The working surface: reading order of the panel, the layer rail, scene pictures, the timeline and Find.
// It presents controls owned by the other modules and never keeps a second copy of a setting.
(() => {
  'use strict';
  const { all, own, flash, choose } = JagoLook;
  const by = (id) => document.getElementById(id);
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const svg = (d) => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;

  /* ---------- Reading order ---------- */
  // Modules create their own controls; this is where each group sits. The shell test fails on a missing name.
  const missing = (window.PulseShellMissing = []);
  function find(q) {
    const e = typeof q === 'string' ? (/^[.#]/.test(q) ? document.querySelector(q) : by(q)) : q;
    if (!e) missing.push(String(q));
    return e;
  }
  const row = (q) => {
    const e = find(q);
    return e?.matches?.('input,select,textarea') ? e.closest('label') || e : e;
  };
  function card(host, title, items, open = false) {
    const d = make('details', 'card');
    d.open = open;
    d.append(make('summary', '', title), ...items.map(row).filter(Boolean));
    host.append(d);
    return d;
  }
  // Takes a wrapper apart once its contents have a better home.
  const loose = (q) => {
    const e = find(q);
    if (!e) return document.createDocumentFragment();
    const inside = document.createDocumentFragment();
    inside.append(...[...e.childNodes].filter((n) => !/^(SUMMARY|H2|H3)$/.test(n.nodeName)));
    e.remove();
    return inside;
  };
  const rename = (q, text) => {
    const e = find(q);
    if (e) (e.matches('details') ? e.querySelector('summary') : e).textContent = text;
  };
  const labelText = (id, text) => {
    const l = find(id)?.closest('label'),
      n = l && [...l.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (n) n.textContent = text;
  };
  const { create, music, colour, finish, lyrics, assets } = taskUI.panes;

  const pair = (...items) => {
    const p = make('div', 'pair');
    p.append(...items.map(row).filter(Boolean));
    return p;
  };
  const note = (text) => make('p', 'help', text);
  // A module's own <details> or titled section, shown as a card under a plainer name.
  function adopt(q, title, open = false) {
    let e = find(q);
    if (!e) return null;
    if (e.tagName !== 'DETAILS') {
      const d = make('details');
      d.id = e.id;
      e.removeAttribute('id');
      d.append(make('summary'), loose(e));
      e = d;
    }
    e.classList.add('card');
    e.open = open;
    if (title) e.querySelector(':scope>summary').textContent = title;
    return e;
  }
  const holding = (id) => by(id)?.closest('details');
  const relabel = (list) => Object.entries(list).forEach(([id, text]) => labelText(id, text));
  const say = (list) => Object.entries(list).forEach(([id, text]) => find(id) && (by(id).textContent = text));

  /* Create */
  const intent = find('generationIntent'),
    report = find('quickSongStatus'),
    flat = holding('generate') || find('generationAdvanced'),
    sized = holding('customWidth'),
    drift = holding('globalDrift'),
    ideas = holding('textSource'),
    styled = adopt('styledCollections', 'Complete styles'),
    film = adopt('filmStructure'),
    setup = make('div'),
    parked = make('div');
  parked.hidden = true;
  parked.dataset.parked = '';
  setup.append(find('.briefQuick'), find('.startingPoints'));
  parked.append(setup);
  const createOld = [...create.childNodes];
  create.append(make('h2', '', 'Create'), intent, row('creationRecipe'), find('creationRecipeDescription'), row('compositionVisualRange'), find('chooseGenerationFamilies'), find('browseFamilies'), find('checkedFamilySummary'), report);
  card(create, 'Track and length', ['trackSummary', 'pulseReadout', pair('quickAddMusic', 'quickMusicSettings'), '.formatRow', 'lengthSummary', 'loop', sized], true);
  card(create, 'Cuts and transitions', [pair('quickSongPacing', 'quickSongBeats'), 'surpriseCuts', loose('generationTransitions')]);
  card(create, 'Colour', ['generationPaletteRow', 'keepPalette', 'surpriseColourMotion', 'createColourMovement']);
  card(create, 'Movement and depth', [loose(drift), 'generationLayering', 'centredPerspective']);
  card(create, 'Words', ['quickSongText', loose(ideas)]);
  create.append(styled, film);
  card(create, 'Change what is here', ['.namedLooks', pair('moreLikeScene', 'relatedFamilies'), 'variationStrength', '.elementSurprises']);
  card(create, 'Keep a direction', ['name', pair('keepDirectionResult', 'myDirections'), pair('saveRecipe', 'loadRecipe'), 'recipeFile']);
  const flatOnly = card(create, 'Flat artwork from a seed', [note('A second generator for patterns, shapes and type only.'), 'recipe', 'currentFamily', 'familyScope', 'collectionChoiceLabel', 'familyVariety', 'familySelection', 'scopeSummary', 'count', 'textMode', 'quickWords', 'seed', 'motionSpeed', 'choreography', 'restraint', 'loopBlend', 'keepDirection', 'generationExplanation', pair('generate', 'surprise'), 'exploreVariations', 'surpriseResult', 'surpriseChanges', 'surpriseKeeps']);
  flatOnly.id = 'flatArtwork';
  // What is left are headings and hints the new order has replaced.
  for (const n of createOld) if (n.isConnected && n.parentNode === create && !n.matches?.('.card')) n.matches?.('#generationIntent,#quickSongStatus,#checkedFamilySummary') || parked.append(n);
  create.append(parked);
  say({ creationRecipeDescription: '', keepDirectionResult: 'Keep this direction…', createColourMovement: 'Fixed and moving colours…', generate: 'Repeat seed', surprise: 'New seed', exploreVariations: 'Compare three first…', chooseGenerationFamilies: 'Choose families and looks…', quickMusicSettings: 'Beat and cuts', quickAddMusic: 'Add music…', surpriseVisual: 'Vary visual', surpriseMovement: 'Vary movement', surpriseColour: 'Try a palette', previewDimensions: 'Preview the new size…' });
  relabel({ creationRecipe: 'Start from', compositionVisualRange: 'Visuals', generationPalette: 'Palette', quickWords: 'Titles and labels in flat artwork', textMode: 'Type', count: 'Scenes', seed: 'Seed', name: 'Name', recipe: 'Family', loop: 'Loop', quickSongText: 'Add words to new films', surpriseCuts: 'Vary the kind of cut', generationLayering: 'Second visual over immersive scenes', centredPerspective: 'Keep tunnels and beams centred', surpriseColourMotion: 'Let colours move', keepPalette: 'Keep my colours', keepDirection: 'Keep this family', generationTransitionMode: 'Transitions', globalDrift: 'Slow movement', dynamicForms: 'Forms change through each scene', globalDriftCycle: 'Cycle', globalMorph: 'How much they change', loopBlend: 'Loop blend', textSource: 'Where words come from', textTone: 'Collection', wordBank: 'Your own words, separated by commas or lines', textCredit: 'Credit', generatedTextStyle: 'How they arrive', customWidth: 'Width', customHeight: 'Height', dimensionLock: 'Keep proportions', dimensionMode: 'Artwork', generationTransitionDuration: 'Length', filmStyle: 'Shape', familyResponses: 'React in a way that suits each family' });

  /* Music */
  const musicOld = [...music.childNodes];
  music.append(make('h2', '', 'Music'), find('audioName'), pair(musicButton(), 'removeAudio'), row('volume'), row('audioStart'), find('analyse'), find('analysisReport'));
  card(music, 'Beat', [pair('bpm', 'offset'), pair('tap', 'checkPulse'), pair('halfTempo', 'doubleTempo'), find('expressiveTiming')?.parentElement], true);
  card(music, 'Cuts from the music', ['musicCuts', 'autoCount', 'pacing', 'cutMode', 'cutRhythm', 'beatGroup', 'cutOffset', 'wholeTrack', pair('retime', 'snapScenes'), 'fitTrack']);
  card(music, 'What moves to it', ['reactivity', 'beatPunch', 'presence', 'motionSignal', 'revealSignal', 'followPassages']);
  card(music, 'Moving controls', [PulseDrivesUI.board], true);
  card(music, 'Song sections', ['openMusicControls', 'returnToVisualAudition', find('copyPassages')?.parentElement, 'passageList']);
  music.append(find('openSoundTransfer'));
  const musicRest = make('div');
  musicRest.hidden = true;
  musicRest.dataset.parked = '';
  for (const n of musicOld) if (n.parentNode === music && !['openSoundTransfer', 'returnToVisualAudition'].includes(n.id)) musicRest.append(n);
  music.append(musicRest);
  say({ openMusicControls: 'Edit sections and what they control…', openSoundTransfer: 'Bring music from Sound…', checkPulse: 'Check by ear…', removeAudio: 'Remove', wholeTrack: 'Generate for the whole track', retime: 'Fit scenes to cuts', snapScenes: 'Snap to beats', fitTrack: 'Match the song length', copyPassages: 'Use the analysis', addPassage: 'Add at playhead' });
  relabel({ bpm: 'BPM', offset: 'First beat', volume: 'Level', audioStart: 'Start in the track', musicCuts: 'Cut scenes to the music', autoCount: 'Let the music choose how many', beatGroup: 'Beats per group', cutOffset: 'Cut early or late', reactivity: 'How strongly', beatPunch: 'Beat punch', presence: 'Visual strength', motionSignal: 'Movement follows', revealSignal: 'Reveals follow', followPassages: 'Follow the energy of each section' });
  function musicButton() {
    const b = make('button', '', 'Add music…');
    b.id = 'addMusic';
    b.onclick = () => by('files').click();
    return b;
  }

  /* Colour */
  const colourTitle = make('h2', '', 'Colour'),
    library = holding('extractAsset'),
    travel = holding('paletteJourney'),
    dance = holding('cycleMode');
  colour.append(colourTitle, row('palette'), find('roleSwatches'), find('paletteContrast'), pair('shufflePalette', 'reversePalette'), find('newPalette'), row('paletteScope'), row('paletteSyncJourney'));
  colour.append(adopt('simpleColourMovement', 'Fixed and moving colours'), adopt(travel, 'Travel through palettes'), adopt(dance, 'Colour timing'), adopt(library, 'Saved palettes and artwork colours'), find('previewJourney'));
  // Headings and hints still sitting above the new title have been replaced.
  while (colour.firstChild !== colourTitle) colour.firstChild.remove();
  say({ previewJourney: 'Preview colours over time…', newPalette: 'New matching colours', shufflePalette: 'Shuffle', reversePalette: 'Reverse', applySimpleColour: 'Apply', advancedColourInstead: 'Clear this rule', addPaletteStop: 'Add these three colours', freshPaletteStop: 'Add matching colours', extractPalette: 'Take colours from it', savePalette: 'Save palette…', exportPalette: 'Export', importPalette: 'Import…' });
  relabel({ paletteScope: 'Change', paletteSyncJourney: 'Update moving colours too', colourMovementScope: 'Change', simpleColourMotion: 'They change', simpleColourPeriod: 'Cycle', paletteJourney: 'Palettes', paletteJourneyPeriod: 'Cycle', cycleMode: 'Timing', cyclePreserveNeutrals: 'Keep type readable', cycleTarget: 'Colours', cyclePeriod: 'Cycle', cycleBlend: 'Blend', extractAsset: 'From' });

  /* Words */
  for (const [id, title] of [['lyricAppearance', 'How lyrics look'], ['lyricOutput', 'Shift and export'], ['transcriptionTools', 'Transcribe on this computer']]) adopt(id, title);
  adopt(holding('plainLyrics'), 'Import or write lyrics', true);
  say({ 'wordsMode-scene': 'Titles', 'wordsMode-timed': 'Lyrics', wordsCurrentScene: 'This one', wordsAllScenes: 'All', wordsClearScenes: 'None', addSceneWords: 'Add to these scenes', loadSelectedWords: 'Copy from the selected text', updateSelectedWords: 'Update the selected text', arrangeLyrics: 'Spread lines across the film' });
  relabel({ manualSize: 'Size', manualStart: 'Appears', manualEnd: 'Ends', hideGeneratedTitles: 'Hide generated titles there', keepManualWords: 'Keep when generating', captionY: 'Height', captionWidth: 'Width', captionBackdrop: 'Backdrop', captionBackdropColour: 'Backdrop', captionOutline: 'Outline', lyricsOffset: 'Shift all', lyricExportRange: 'Times' });
  by('wordsMode-scene').parentElement.classList.add('seg');

  /* Finish */
  finish.append(find('finishSummary'), find('.finishActions'), adopt('filmEffects', 'Effects over the whole film', true), adopt('filmGrade', 'Exposure and colour'), find('finishAtmosphere'));
  rename(holding('fxgrain'), 'Quick amounts');
  finish.prepend(finish.querySelector('h2'));
  say({ finishVideo: 'Export film…', finishStill: 'Save this frame', finishElsewhere: 'Send to a studio…', finishSave: 'Save project', finishAtmosphere: 'Atmosphere overlays…', compareEffects: 'Hold to compare', addEffect: 'Add', clearFinish: 'Clear', gradeReset: 'Reset' });
  relabel({ gradeEnabled: 'Adjust the film', newEffect: 'Effect' });
  by('newEffect').closest('label').after(by('addEffect'));

  /* Files */
  assets.prepend(make('h2', '', 'Files'));
  for (const n of all('h2:not(:first-child)', assets)) n.remove();

  /* A layer */
  const precise = find('preciseMotion');
  for (const group of all('.precisionGroup,.majorCard', precise)) {
    const d = make('details', 'card precise');
    d.append(make('summary', '', group.querySelector('h3')?.textContent || ''), loose(group));
    motionPane.append(d);
  }
  const plain = make('section');
  plain.id = 'layerMotion';
  plain.append(loose(precise));
  motionPane.prepend(plain);
  motionPane.append(adopt('sceneQuick', 'Quick movement and reactions', true), adopt('editEvolution', 'How forms change'));
  document.querySelector('.quickEditingTabs').classList.add('seg');
  adopt(holding('groupName'), 'Group and align');
  adopt('atlasPanel', 'Sprite sheet and repeat');
  adopt(holding('linkTarget'), 'Follow, orbit and mask');
  adopt(holding('resetProperty'), 'Reset, copy and paste');
  adopt(holding('transition'), 'Transition');
  adopt('familyDeep', 'Family settings');
  adopt(holding('paletteRole'), 'Palette link');
  adopt(holding('layerTextStyle'), 'Text style');
  arrangePane.append(holding('groupName'));
  arrangePane.prepend(pair('x', 'y'), row('rotation'));
  plain.append(pair('keyStart', 'keyEnd'), find('keyFields'), find('keyReport'));
  row('amount').after(pair('layerStart', 'layerEnd'));
  scenePane.append(find('varyScene'), find('.directionHints'));
  scenePane.querySelector('.directionHints').prepend(scenePane.querySelector('.directionHints h3'));
  by('quickToggle').remove();
  relabel({ layerName: 'Name', textField: 'Words', flow: 'Speed', substyle: 'Style', secondColour: 'Second colour', gradient: 'Colour blend', depth: 'Depth', perspectiveX: 'Vanishing point across', perspectiveY: 'Vanishing point down', paletteRole: 'Colour role', colorLocked: 'Keep this colour', aboveGeneratedVisual: 'In front of visuals', textIn: 'Arrives', textOut: 'Leaves', textWrap: 'Wrap long lines', artWidth: 'Width', artHeight: 'Height', artKeepRatio: 'Keep proportions', amount: 'Strength', layerStart: 'Appears', layerEnd: 'Ends', react: 'React to', reactTarget: 'Changes', reactAmount: 'Reaction', useKeys: 'Move between two positions', x: 'X', y: 'Y', layerLock: 'Keep when generating', sceneName: 'Name', sceneDuration: 'Length', sceneLock: 'Keep when generating', transitionLength: 'Length', transparent: 'Transparent background in still pictures', snapGrid: 'Snap to a 5% grid', smartGuides: 'Snap to centres and edges', easyMoveSpeed: 'Speed', evolutionAmount: 'Amount', secondaryMotion: 'Slow movement', secondaryAmount: 'Amount', phaseOffset: 'Delay', anticipation: 'Early or late', release: 'Release', responseGate: 'Respond on' });
  say({ addLyric: 'Add phrase here', addMotionPoint: 'Add point here', addChannelKey: 'Add key here', keyStart: 'Set start', keyEnd: 'Set end', easyMoveApply: 'Apply', easyReactionApply: 'Apply', previewScene: 'Play this scene', varyScene: 'Surprise me with this scene', quickEditTab0: 'Movement', quickEditTab1: 'Reaction', applyEvolution: 'Apply', resetLayer: 'Reset motion', groupLayers: 'Group', alignX: 'Centre across', alignY: 'Centre down' });
  const unit = (list, u) => list.forEach((id) => find(id)?.closest('label').setAttribute('data-unit', u));
  unit(['offset', 'audioStart', 'cutOffset', 'globalDriftCycle', 'loopBlend', 'simpleColourPeriod', 'paletteJourneyPeriod', 'cyclePeriod', 'cycleBlend', 'sceneDuration', 'transitionLength', 'generationTransitionDuration', 'phaseOffset', 'anticipation', 'release', 'lyricsOffset'], 's');
  unit(['x', 'y', 'artWidth', 'artHeight', 'layerStart', 'layerEnd', 'textIn', 'textOut', 'manualStart', 'manualEnd', 'size', 'captionSize'], '%');
  unit(['rotation'], '°');
  unit(['customWidth', 'customHeight'], 'px');
  // Dials cover the useful middle; typing still reaches the full range.
  for (const [id, soft] of Object.entries({ bpm: '60,200', offset: '0,4', audioStart: '0,240', sceneDuration: '0.3,20', x: '0,100', y: '0,100', rotation: '-180,180', size: '1,100', artWidth: '1,100', artHeight: '1,100', count: '1,12', transitionLength: '0,2', phaseOffset: '-4,4', customWidth: '320,4096', customHeight: '320,4096' })) if (by(id)) by(id).dataset.soft = soft;
  const icons = { layerDown: '<path d="M12 5v14M6 13l6 6 6-6"/>', layerUp: '<path d="M12 19V5M6 11l6-6 6 6"/>', duplicateLayer: '<path d="M9 9h11v11H9zM15 9V4H4v11h5"/>', deleteLayer: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>' };
  Object.assign(icons, { sceneLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>', sceneRight: '<path d="M5 12h14M13 6l6 6-6 6"/>', duplicateScene: icons.duplicateLayer, deleteScene: icons.deleteLayer });
  const iconNames = { layerDown: 'Send back', layerUp: 'Bring forward', duplicateLayer: 'Duplicate layer', deleteLayer: 'Delete layer', sceneLeft: 'Move scene earlier', sceneRight: 'Move scene later', duplicateScene: 'Duplicate scene', deleteScene: 'Delete scene' };
  for (const [id, d] of Object.entries(icons)) {
    by(id).innerHTML = svg(d);
    by(id).title = iconNames[id];
    by(id).setAttribute('aria-label', iconNames[id]);
  }

  /* ---------- Visual workshop: a full window with the picture on the left and its settings on the right ---------- */
  const lab = PulseLab.dialog,
    labBar = make('div', 'labBar'),
    labTools = make('div', 'labTools'),
    controls = lab.querySelector('.expControls'),
    audition = lab.querySelector('.expGrid>div:first-child');
  labBar.append(lab.querySelector(':scope>h2'), find('labSceneScope'), find('labLayerJump'), find('expClose'), find('expApply'));
  lab.prepend(labBar);
  labTools.append(find('expPlay'), find('expReset'), row('expTime'));
  const compare = make('div', 'labTools');
  compare.append(find('labKeepA'), find('labCompareA'), find('labFocus'), ...[...audition.children].filter((e) => e.matches('.pair,label') && e.querySelector('select,input')));
  audition.append(labTools, compare);
  for (const p of all(':scope>.pair', audition)) p.childElementCount || p.remove();
  const labEnd = make('div', 'labEnd');
  labEnd.append(find('labTransitions'), card(labEnd, 'Apply elsewhere or remove', ['expAll', 'expDisable', 'expDisableAll']), ...all(':scope>details', lab));
  controls.append(labEnd);
  lab.querySelector('.expFooter').remove();
  for (const d of all('details', labEnd)) d.classList.add('card');
  say({ expClose: 'Close', expApply: 'Apply to scene', expAll: 'Apply to every unlocked scene', expDisable: 'Remove from this scene', expDisableAll: 'Remove from the whole film', labLayerJump: 'Layers', expExplore: 'Try a variation' });
  by('expApply').classList.add('primary');
  by('labTasks').classList.add('seg');

  /* ---------- Fields: every slider reads like the dials beside it ---------- */
  // Sliders keep their own events and Undo; only their drawing changes.
  const units = { seconds: 's', '%': '%', degrees: '°', cells: '', stops: '', px: 'px' };
  function dress(root = document) {
    for (const label of all('.fields label', root)) {
      const n = !label.dataset.unit && [...label.childNodes].find((n) => n.nodeType === 3 && / · (seconds|%|degrees|cells|stops|px)\s*$/.test(n.data));
      if (!n) continue;
      const [, name, unit] = n.data.match(/^(.*) · (\S+)\s*$/);
      n.data = name.trim();
      if (units[unit] && !label.querySelector('input[type=range]')) label.dataset.unit = units[unit];
    }
    JagoLook.slides(root);
    for (const input of all('.fields label>input[type=number]:not([data-free])', root)) input.parentElement.classList.add('dial');
    for (const input of all('.fields label:not(.check)>input[type=checkbox]:not(.switch)', root)) input.parentElement.classList.add('check');
    for (const area of all('.fields label>textarea', root)) area.parentElement.classList.add('tall');
    for (const text of all('.fields label>input:is(:not([type]),[type=text],[type=search])', root)) text.parentElement.classList.add('word-field');
    JagoLook.fill(root);
  }
  updateRange = (range) => range.closest('.slide') && JagoLook.paint(range);
  for (const d of all('dialog')) d.classList.add('fields');
  let queued = 0;
  const later = () => (queued ||= requestAnimationFrame(() => ((queued = 0), dress())));
  new MutationObserver((list) => list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && n.nodeName !== 'OUTPUT')) && later()).observe(document.body, { childList: true, subtree: true });

  window.PulseShell = { dress, missing };

  /* ---------- Rail and scene pictures ---------- */
  const glyph = {
    text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    shape: '<circle cx="9" cy="10" r="5"/><path d="M12 12h7v7h-7z"/>',
    image: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/>',
    visual: '<path d="M3 9c3-6 6-6 9 0s6 6 9 0M3 16c3-6 6-6 9 0s6 6 9 0"/>'
  };
  function rail() {
    const host = by('railChips'),
      chips = [];
    const chosen = panelHost.dataset.view === 'item';
    for (const l of [...scene().layers].reverse()) {
      const b = make('button', 'chip' + (l.hidden ? ' off' : ''));
      b.dataset.layer = l.id;
      b.title = l.name + (l.hidden ? ' (hidden)' : '');
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(chosen && selected === l.id));
      const art = l.type === 'image' && project.assets.find((a) => a.id === l.assetId);
      if (art?.data) {
        const im = make('img');
        im.src = art.data;
        im.alt = '';
        b.append(im);
      } else {
        b.innerHTML = svg(glyph[l.type] || glyph.shape);
        if (l.type !== 'image') b.style.setProperty('--ink', l.color);
      }
      b.onclick = (e) => (selectLayer(l.id, e), props.open(['style', 'motion', 'arrange'].includes(propHost.dataset.active) ? propHost.dataset.active : 'style'));
      chips.push(b);
    }
    const now = PulseVisualLayers.current();
    for (const v of [...PulseVisualAccess.visuals(scene())].reverse()) {
      const b = make('button', 'chip visual' + (v.hidden ? ' off' : ''));
      b.dataset.visual = v.id;
      b.title = v.name || PulseExperimental.families[v.settings.engine];
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(chosen && now.visual?.id === v.id));
      b.innerHTML = svg(glyph.visual);
      b.onclick = () => PulseVisualLayers.select(v.id);
      chips.push(b);
    }
    host.replaceChildren(...chips);
    by('sceneChip').setAttribute('aria-pressed', String(chosen && !selected && !now.visual));
  }
  by('sceneChip').onclick = () => {
    PulseVisualLayers.clear();
    selected = null;
    selectionIds.clear();
    buildLayers();
    inspect();
    draw();
    props.open('scene');
  };
  by('allLayers').onclick = () => showHost(panelHost.dataset.view === 'layers' ? 'item' : 'layers');

  /* ---------- Scene strip: a small picture of every scene ---------- */
  const pictures = new Map();
  let drawing = 0;
  const pictureKey = (s) => JSON.stringify([s.background, s.layers, s.experimental, project.palette, project.width, project.height]);
  function paintScenes() {
    drawing = 0;
    if (playing || exporting || document.querySelector('dialog[open]')) return;
    let start = 0;
    const waiting = [];
    project.scenes.forEach((s, i) => {
      const c = by('scenes').children[i]?.querySelector('canvas');
      if (c && c.dataset.key !== String(pictures.get(s.id)?.turn)) waiting.push([s, c, start]);
      start += s.duration;
    });
    const next = waiting[0];
    if (!next) return;
    const [s, c, at] = next,
      key = pictureKey(s);
    let kept = pictures.get(s.id);
    if (kept?.key !== key) {
      // Drawn from a still copy of this one scene, so the film and its running effects are left alone.
      const k = 176 / project.width,
        still = PulsePreview.project({ ...project, width: 176, height: Math.max(1, Math.round(project.height * k)), scenes: [{ ...s, transition: 'cut' }], duration: s.duration, effects: [], captions: [], musicControls: undefined }),
        full = make('canvas');
      try {
        P.render(full, still, Math.min(s.duration * 0.6, s.duration - 0.01), images, null);
        kept = { key, turn: (kept?.turn || 0) + 1 + Math.random(), full };
        pictures.set(s.id, kept);
      } catch (error) {
        console.warn(error);
        pictures.set(s.id, (kept = { key, turn: Math.random(), full: make('canvas') }));
      }
    }
    c.width = kept.full.width;
    c.height = kept.full.height;
    c.getContext('2d').drawImage(kept.full, 0, 0);
    c.dataset.key = kept.turn;
    drawing = setTimeout(paintScenes, 16);
  }
  function scenePictures() {
    const ids = new Set(project.scenes.map((s) => s.id));
    for (const id of pictures.keys()) if (!ids.has(id)) pictures.delete(id);
    project.scenes.forEach((s, i) => {
      const b = by('scenes').children[i];
      if (!b) return;
      let c = b.querySelector('canvas');
      if (!c) b.prepend((c = make('canvas')));
      if (pictures.get(s.id)?.key !== pictureKey(s)) c.dataset.key = '';
      b.setAttribute('aria-current', String(i === sceneIndex));
    });
    drawing ||= setTimeout(paintScenes, 120);
  }

  /* ---------- Timeline ---------- */
  const rows = by('timingRows');
  rows.append(by('layerTimingPanel'));
  if (by('lyricWaveHint')) by('wave').after(by('lyricWaveHint'));
  function timing(on) {
    rows.hidden = !on;
    by('toggleTimeline').setAttribute('aria-expanded', String(on));
    if (on) (waveform(), buildLayers());
    try {
      localStorage.setItem('pulse-timing-open', on ? '1' : '');
    } catch {}
  }
  by('toggleTimeline').onclick = () => timing(rows.hidden);

  /* ---------- Everything that follows the project ---------- */
  let last = selected,
    motionFor = null;
  function follow() {
    rail();
    scenePictures();
    // Picking something on the film opens it, wherever the panel was.
    const now = selected || '';
    if (now !== last && selected && !exporting) showHost('item');
    last = now;
    const l = layer(),
      visual = !l && PulseVisualLayers.current().visual;
    for (const [key, on] of Object.entries({ style: l, motion: true, arrange: l, scene: !l })) itemTabs.children.namedItem('propTab-' + key).hidden = !on;
    itemTabs.hidden = !!visual;
    if (motionFor !== !!l) by('sceneQuick').open = !(motionFor = !!l);
    for (const e of motionPane.querySelectorAll('#layerMotion,.precise')) e.hidden = !l;
    propHost.hidden = !!visual;
    itemHead.hidden = !!visual;
    later();
  }
  const syncBefore = syncExtended;
  syncExtended = function () {
    syncBefore();
    follow();
  };
  const inspectBefore = inspect;
  inspect = function () {
    inspectBefore();
    follow();
  };
  addEventListener('pulse-panel', () => rail());

  /* ---------- Bar, menus and layout ---------- */
  by('undoBtn').onclick = () => undo();
  by('redoBtn').onclick = () => undo(true);
  by('viewMenu').addEventListener('toggle', (e) => e.newState === 'open' && dress());
  by('resetLayout').onclick = () => {
    document.body.classList.remove('canvasFocus');
    by('focusCanvas').setAttribute('aria-pressed', 'false');
    timing(false);
    taskUI.open('create');
  };
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.target.matches?.('input,textarea,select') || document.querySelector('dialog[open]') || exporting) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') (e.preventDefault(), by('save').click());
    else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'f') by('focusCanvas').click();
  });
  by('tasks').addEventListener('click', () => {
    try {
      localStorage.setItem('pulse-panel-layout', JSON.stringify({ task: left.dataset.active }));
    } catch {}
  });
  let toast = make('div'),
    toastEnd = 0;
  toast.id = 'toast';
  document.body.append(toast);
  // Messages appear over the film for a moment and stay readable in View.
  const statusBefore = status;
  status = function (text) {
    statusBefore(text);
    if (/^Autosaved/.test(text)) return;
    toast.textContent = text;
    toast.style.display = text ? 'block' : 'none';
    clearTimeout(toastEnd);
    toastEnd = setTimeout(() => (toast.style.display = 'none'), 3200);
  };
  /* ---------- Examples ---------- */
  const shelf = make('dialog', 'fields'),
    shelfList = make('div', 'shelf'),
    shelfHead = make('div', 'familyDialogHead'),
    shelfClose = make('button', '', 'Close');
  shelf.id = 'exampleDialog';
  shelfHead.append(make('h2', '', 'Example films'), shelfClose);
  shelf.append(shelfHead, make('p', 'help', 'Opening one replaces the film you have now. Undo brings it back.'), shelfList);
  shelfClose.onclick = () => shelf.close();
  document.body.append(shelf);
  const openExample = (name) => {
    shelf.close();
    PulseExampleShelf.open(name);
  };
  by('menuExamples').onclick = () => {
    if (!shelfList.childElementCount)
      for (const [title, names] of PulseExampleShelf.groups) {
        shelfList.append(make('h3', '', title));
        for (const name of names) {
          const card = make('button', 'shelfCard'),
            still = make('img');
          still.alt = '';
          still.loading = 'lazy';
          still.src = PulseExampleShelf.stills[name] || '';
          card.append(still, make('span', '', PulseExampleShelf.plain(name)));
          card.onclick = () => openExample(name);
          shelfList.append(card);
        }
      }
    shelf.showModal();
  };

  /* ---------- Find ---------- */
  const places = { create: 'Create', music: 'Music', colour: 'Colour', lyrics: 'Words', finish: 'Finish', assets: 'Files', style: 'Layer style', motion: 'Movement', arrange: 'Arrange', scene: 'Scene' };
  const nameOf = (label) => own(label) || label.querySelector('input,select,textarea')?.getAttribute('aria-label') || '';
  function reveal(e) {
    const pane = e.closest('.taskPane'),
      key = pane.id.replace(/^\w+Pane-/, '');
    if (pane.id.startsWith('task')) {
      taskUI.open(key);
      const words = e.closest('#timedWordsPane,#sceneWordsPane');
      if (words) by(words.id === 'timedWordsPane' ? 'wordsMode-timed' : 'wordsMode-scene').click();
    } else {
      if (!layer() && (key === 'style' || key === 'arrange' || e.closest('#layerMotion,.precise'))) return status('Choose a layer first.');
      if (key === 'scene' && layer()) by('sceneChip').click();
      props.open(key);
    }
    let hidden = null;
    for (let at = e; at && at !== pane; at = at.parentElement) if (at.hidden) hidden = at;
    if (!hidden) return flash(e);
    status('This does not apply to what is selected, or needs the setting above it first.');
  }
  function collect(add) {
    add('Surprise me', 'New film', () => by('surpriseSong').click());
    for (const pane of all('.taskPane')) {
      const where = places[pane.id.replace(/^\w+Pane-/, '')];
      for (const label of all('label', pane)) if (!label.closest('[data-parked]')) add(nameOf(label), label.closest('.card') ? own(label.closest('.card').querySelector('summary')) : where, () => reveal(label));
      for (const s of all('.card>summary', pane)) add(own(s), where, () => reveal(s));
      for (const b of all('button', pane)) {
        const name = b.textContent.trim().replace(/…$/, '');
        if (!name || b.closest('[role=tablist],.lookChips,.layerLooks,[data-parked]')) continue;
        add(name, b.closest('.card') ? own(b.closest('.card').querySelector('summary')) : where, () => {
          reveal(b);
          if (b.checkVisibility() && /…$/.test(b.textContent)) b.click();
        });
      }
    }
    for (const b of all('#addMenu button')) add('Add ' + b.textContent.replace(/…$/, '').toLowerCase(), 'Layers', () => b.click());
    for (const [id, name] of [['openAtmosphere', 'Atmosphere overlays'], ['authorFromArtwork', 'Build with artwork, type and shapes'], ['sharedArtworkLibrary', 'Shared artwork']]) add(name, 'Layers', () => by(id).click());
    for (const b of all('#appMenu button:not(.narrow),.bar-tools .flat,.bar-tools .go,#sendSlot button,#viewPill .word')) add(b.textContent.trim().replace(/…$/, ''), b.closest('#viewPill') ? 'View' : 'Pulse menu', () => (b.closest('button') || b).click());
    add('Waveform, cuts and layer timing', 'Timeline', () => rows.hidden && timing(true));
    for (const l of scene().layers) add(l.name, 'Layer in this scene', () => by('railChips').querySelector('[data-layer="' + CSS.escape(l.id) + '"]')?.click());
    project.scenes.forEach((s, i) => add(s.name, 'Scene ' + (i + 1), () => by('scenes').children[i].click()));
    for (const f of PulseCatalogue.families) add(f.name, 'Visual family', () => (by('browseFamilies').click(), choose(by('familySearch') || by('examples'), f.name)));
    for (const o of all('option[value],option', by('examples'))) if (o.value) add(o.textContent, 'Example', () => openExample(o.value));
    for (const o of by('theme').options) add(o.textContent + ' appearance', 'Appearance', () => choose(by('theme'), o.value));
  }
  by('findTool').onclick = JagoLook.finder(collect, () => exporting);

  JagoLook.menus();
  JagoLook.placeSend();
  let open = false;
  try {
    open = !!localStorage.getItem('pulse-timing-open');
  } catch {}
  timing(open);
  follow();
  dress();
  window.pulseShellReady = true;
})();
