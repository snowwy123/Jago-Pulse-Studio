// SPDX-License-Identifier: MIT
// Painting depth: brush over what stands in front and what stands in the middle, and watch the picture come apart.
(function () {
  'use strict';
  const D = PulseDepthPaint, el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const box = el('dialog'); box.id = 'depthDialog'; box.setAttribute('aria-labelledby', 'depthTitle');
  box.innerHTML = '<div class="depthBoard"><canvas id="depthCanvas" tabindex="0" aria-label="Picture to paint"></canvas></div><div class="depthSide"><h2 id="depthTitle">Paint its depth</h2><p class="help">Brush over whatever stands in front. It will move on its own, and the background fills in behind it.</p><button id="depthGuess" class="wide">Find the subject for me</button><div class="depthTools" role="group" aria-label="Brush"><button data-tool="front">Front</button><button data-tool="middle">Middle</button><button data-tool="rub">Rub out</button></div><label>Brush size<input id="depthSize" type="range" min="4" max="160" value="46"></label><label class="check"><input id="depthEdges" type="checkbox" checked> Stop at edges</label><div class="pair"><button id="depthUndo">Undo</button><button id="depthClear">Clear</button></div><canvas id="depthView" aria-label="Preview"></canvas><p id="depthSay" role="status" class="help"></p><div class="pair"><button id="depthSave" class="primary">Use this depth</button><button id="depthCancel">Cancel</button></div></div>';
  document.body.append(box); const id = (n) => box.querySelector('#depth' + n), board = id('Canvas'), view = id('View');
  const ink = { front: '#ff4f8b', middle: '#2fc4ff' };
  let art, px, masks, back, tool = 'front', stroke = null, at = null, planes = null, finish = null, loop = 0, dirty = false, sign = '';
  const blank = () => { const c = el('canvas'); c.width = board.width; c.height = board.height; return c; }, copyOf = (c) => { const n = blank(); n.getContext('2d').drawImage(c, 0, 0); return n; };
  const painted = (c) => { const s = el('canvas'); s.width = s.height = 40; const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 40, 40); const d = g.getImageData(0, 0, 40, 40).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i]; return n / (255 * 1600); };

  function paint() {
    const g = board.getContext('2d'); g.clearRect(0, 0, board.width, board.height); g.drawImage(art, 0, 0, board.width, board.height);
    for (const key of ['middle', 'front']) { const t = copyOf(masks[key]), q = t.getContext('2d'); q.globalCompositeOperation = 'source-in'; q.fillStyle = ink[key]; q.fillRect(0, 0, t.width, t.height); g.globalAlpha = 0.52; g.drawImage(t, 0, 0); g.globalAlpha = 1; }
    if (at) { const k = board.width / board.getBoundingClientRect().width; g.beginPath(); g.arc(at.x, at.y, +id('Size').value * k * 0.5, 0, 7); g.lineWidth = 3 * k; g.strokeStyle = '#000a'; g.stroke(); g.lineWidth = 1.4 * k; g.strokeStyle = '#fff'; g.stroke(); }
  }
  // Round the edges the brush found, and close pinholes.
  function tidy() {
    for (const key of ['front', 'middle']) { const g = masks[key].getContext('2d', { willReadFrequently: true }), w = board.width, h = board.height, d = g.getImageData(0, 0, w, h), a = new Float32Array(w * h); let any = false; for (let i = 0; i < a.length; i++) { a[i] = d.data[i * 4 + 3]; any ||= a[i] > 0; } if (!any) continue; D.smooth(a, w, h, 2); for (let i = 0; i < a.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = Math.max(0, Math.min(255, (a[i] - 96) * 4)); } g.putImageData(d, 0, 0); }
  }
  const rebuild = () => { dirty = false; const f = painted(masks.front) > 0.0005, m = painted(masks.middle) > 0.0005; planes = f || m ? D.build(small, f && masks.front, m && masks.middle) : null; id('Save').disabled = !planes && !sign; id('Undo').disabled = !back.length; };
  let small;
  function show(now) {
    if (!box.open) return; loop = requestAnimationFrame(show); if (dirty && !stroke) rebuild();
    const t = now / 1000, beat = (t * project.bpm) / 60, hit = Math.exp(-(beat % 1) * 3), g = view.getContext('2d'); g.clearRect(0, 0, view.width, view.height);
    if (!planes) { g.drawImage(small, 0, 0, view.width, view.height); return; }
    const s = { hit, bass: hit * 0.6 }, U = Math.min(view.width, view.height), d = { amount: 0.7, move: 'sway' };
    for (const [key, far] of [['back', -1], ['middle', 0], ['front', 1]]) if (planes[key]) { const p = D.place(d, s, t, U, far), z = p.zoom + 0.1; g.save(); g.translate(view.width / 2 + p.x, view.height * 0.62 + p.y); g.scale(z, z); g.drawImage(planes[key], -view.width / 2, -view.height * 0.62, view.width, view.height); g.restore(); }
  }
  const keep = () => { back.push({ front: copyOf(masks.front), middle: copyOf(masks.middle) }); if (back.length > 12) back.shift(); };
  function dab(x, y) {
    const k = board.width / board.getBoundingClientRect().width, r = Math.max(1.5, +id('Size').value * k * 0.5), w = board.width; let shape;
    if (id('Edges').checked && !stroke.free) {
      const list = D.grab(px, w, board.height, x, y, r), x0 = Math.floor(x - r) - 1, y0 = Math.floor(y - r) - 1, n = Math.ceil(r * 2) + 3, c = el('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
      for (const i of list) { const xx = (i % w) - x0, yy = Math.floor(i / w) - y0; d.data[(yy * n + xx) * 4 + 3] = 255; } g.putImageData(d, 0, 0); shape = (q) => q.drawImage(c, x0, y0);
    } else shape = (q) => { q.fillStyle = '#fff'; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); };
    for (const key of ['front', 'middle']) { const q = masks[key].getContext('2d', { willReadFrequently: true }); q.globalCompositeOperation = key === tool ? 'source-over' : 'destination-out'; shape(q); q.globalCompositeOperation = 'source-over'; }
  }
  const spot = (e) => { const r = board.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * board.width, y: ((e.clientY - r.top) / r.height) * board.height }; };
  board.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); board.setPointerCapture(e.pointerId); keep(); at = spot(e); stroke = { ...at, free: e.altKey }; dab(at.x, at.y); paint(); };
  board.onpointermove = (e) => {
    at = spot(e); if (stroke) { const gap = Math.max(2, (+id('Size').value * board.width) / board.getBoundingClientRect().width / 5), far = Math.hypot(at.x - stroke.x, at.y - stroke.y), n = Math.min(30, Math.floor(far / gap)); for (let i = 1; i <= n; i++) dab(stroke.x + ((at.x - stroke.x) * i) / n, stroke.y + ((at.y - stroke.y) * i) / n); if (n) Object.assign(stroke, at); }
    paint();
  };
  board.onpointerup = board.onpointercancel = () => { if (!stroke) return; stroke = null; tidy(); dirty = true; paint(); };
  board.onpointerleave = () => { if (!stroke) { at = null; paint(); } };
  const choose = (t) => { tool = t; for (const b of box.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === t); };
  for (const b of box.querySelectorAll('[data-tool]')) b.onclick = () => choose(b.dataset.tool);
  const undoOne = () => { const last = back.pop(); if (!last) return; masks = last; dirty = true; paint(); };
  id('Undo').onclick = undoOne;
  id('Clear').onclick = () => { keep(); masks = { front: blank(), middle: blank() }; dirty = true; paint(); id('Say').textContent = ''; };
  id('Size').oninput = () => { at = { x: board.width / 2, y: board.height / 2 }; paint(); };
  id('Guess').onclick = () => {
    const w = Math.min(220, board.width), h = Math.max(1, Math.round((w * board.height) / board.width)), c = el('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(art, 0, 0, w, h);
    const found = D.guess(g.getImageData(0, 0, w, h).data, w, h), d = g.createImageData(w, h); let sum = 0; for (let i = 0; i < found.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = found[i] * 255; sum += found[i]; } sum /= found.length;
    if (sum < 0.01 || sum > 0.85) { id('Say').textContent = 'Nothing stood out clearly here. Brush over it instead.'; return; }
    g.putImageData(d, 0, 0); keep(); const q = masks.front.getContext('2d'); q.globalCompositeOperation = 'copy'; q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, board.width, board.height); q.globalCompositeOperation = 'source-over'; tidy(); dirty = true; paint(); id('Say').textContent = 'A first guess from the colours. Fix it with Front and Rub out.';
  };
  box.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); undoOne(); } else if (e.key === '[' || e.key === ']') { id('Size').value = +id('Size').value + (e.key === ']' ? 8 : -8); paint(); } });
  const close = (result) => { cancelAnimationFrame(loop); box.close(); planes = null; back = []; finish?.(result); finish = null; };
  id('Cancel').onclick = () => close(undefined); box.oncancel = (e) => { e.preventDefault(); close(undefined); };
  id('Save').onclick = () => { if (dirty) rebuild(); const out = {}; for (const key of ['front', 'middle']) if (painted(masks[key]) > 0.0005) out[key] = masks[key].toDataURL('image/png'); close(D.shapes(out) || null); };

  // Resolves to the painted shapes, null when they were cleared, or undefined when cancelled.
  async function open(asset) {
    art = images.get(asset.id); if (!art) return undefined;
    const w = art.naturalWidth || art.width, h = art.naturalHeight || art.height, k = Math.min(1, 900 / Math.max(w, h)); board.width = Math.max(1, Math.round(w * k)); board.height = Math.max(1, Math.round(h * k));
    const q = blank().getContext('2d', { willReadFrequently: true }); q.drawImage(art, 0, 0, board.width, board.height); px = q.getImageData(0, 0, board.width, board.height).data;
    const s = Math.min(1, 480 / Math.max(w, h)); small = el('canvas'); small.width = Math.max(1, Math.round(w * s)); small.height = Math.max(1, Math.round(h * s)); small.getContext('2d').drawImage(art, 0, 0, small.width, small.height); view.width = small.width; view.height = small.height;
    masks = { front: blank(), middle: blank() }; back = []; sign = ''; stroke = at = null;
    for (const key of ['front', 'middle']) if (asset.depth?.[key]) { const im = new Image(); im.src = asset.depth[key]; await im.decode(); masks[key].getContext('2d').drawImage(im, 0, 0, board.width, board.height); sign = key; }
    choose('front'); id('Say').textContent = ''; box.showModal(); rebuild(); paint(); loop = requestAnimationFrame(show); board.focus();
    return new Promise((r) => (finish = r));
  }
  // Paint one picture, then let every unlocked layer that shows it come apart.
  async function edit(assetId) {
    const asset = project.assets.find((a) => a.id === assetId); if (!asset) return false; pause();
    const depth = await open(asset); if (depth === undefined) return false;
    checkpoint(); const next = { ...asset }; if (depth) next.depth = depth; else delete next.depth; project.assets = project.assets.map((a) => (a === asset ? next : a));
    for (const s of project.scenes) if (!s.locked) for (const l of s.layers) if (l.assetId === assetId && !l.locked && !l.sheet) { if (depth) l.apart ||= { amount: 0.6, move: 'sway', on: 'all' }; else delete l.apart; }
    await loadAssets(); mark(); sync(); status(depth ? 'Depth added. Choose what the music treats under Style.' : 'Depth removed.'); return true;
  }
  window.PulseDepthEditor = { edit };
})();
