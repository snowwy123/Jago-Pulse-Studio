// SPDX-License-Identifier: MIT
// Bringing video in. The chosen part of a clip is unpacked once into still frames that live inside the film.
(function () {
  'use strict';
  const C = PulseClips, el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const isVideo = (f) => /^video\//.test(f.type) || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name), isLoop = (f) => /\.(gif|apng|png|webp)$/i.test(f.name);
  const HEAVY = 16 * 1024 * 1024, rest = () => new Promise((r) => setTimeout(r, 0)), mb = (n) => (n / 1048576).toFixed(n < 1e7 ? 1 : 0) + ' MB';
  async function squash(canvas, quality = 0.86) {
    const blob = canvas.convertToBlob ? await canvas.convertToBlob({ type: 'image/webp', quality }) : await new Promise((r) => canvas.toBlob(r, 'image/webp', quality));
    if (!blob) throw Error('This frame could not be stored. Try a smaller size.'); return blob;
  }
  const fitted = (w, h, edge) => { const k = Math.min(1, edge / Math.max(w, h)); return [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))]; };
  async function asset(name, blobs, width, height, seconds, extra) {
    if (blobs.length < 2) throw Error('This clip has only one frame. Import it as a picture.');
    const { data, sizes } = await C.pack(blobs), clip = C.normalise({ width, height, seconds, data, sizes, type: blobs[0].type, ...extra });
    return { id: 'asset-' + crypto.randomUUID(), kind: 'image', name: String(name).slice(0, 160), data: await dataURL(new File([blobs[0]], name, { type: blobs[0].type })), clip };
  }
  async function add(made) {
    if (project.assets.length >= 80) throw Error('This film already holds 80 pictures and fonts. Remove some first.');
    if (JSON.stringify(project).length + made.clip.data.length > 140e6) throw Error('This film is full. Remove a clip, or bring this one in smaller.');
    checkpoint(); project.assets.push(made); await loadAssets(); mark(); sync();
  }

  /* ---------- Animated pictures too large to keep open whole ---------- */
  async function loop(file) {
    if (!isLoop(file) || !window.ImageDecoder) return null;
    const type = file.type && file.type !== 'application/octet-stream' ? file.type.replace('image/apng', 'image/png') : /gif$/i.test(file.name) ? 'image/gif' : /webp$/i.test(file.name) ? 'image/webp' : 'image/png';
    if (!(await ImageDecoder.isTypeSupported(type))) return null;
    const d = new ImageDecoder({ data: await file.arrayBuffer(), type, preferAnimation: true });
    try {
      await d.completed; await d.tracks.ready; const n = d.tracks.selectedTrack?.frameCount || 1; if (n < 2) return null;
      const first = (await d.decode({ frameIndex: 0 })).image, w = first.displayWidth, h = first.displayHeight; first.close();
      if (n <= 240 && n * w * h <= HEAVY) return null;
      status('Unpacking ' + file.name + '…');
      const ends = []; let total = 0, quick = 1; const [cw, ch] = fitted(w, h, 1280), c = el('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'), all = [], step = Math.max(1, n / C.LIMITS.frames);
      for (let i = 0; i < n; i++) { const { image } = await d.decode({ frameIndex: i }), long = Math.max(0.01, (image.duration || 100000) / 1e6); total += long; quick = Math.min(quick, long); ends.push(total); if (Math.floor(i / step) !== Math.floor((i - 1) / step) || !i) { g.clearRect(0, 0, cw, ch); g.drawImage(image, 0, 0, cw, ch); all.push([total, await squash(c)]); } image.close(); if (i % 8 === 0) await rest(); }
      // Frames shown for different lengths are laid out on even steps.
      const count = Math.max(2, Math.min(C.LIMITS.frames, Math.round(total / Math.max(quick, 1 / 30)))), even = []; let at = 0; for (let i = 0; i < count; i++) { const t = ((i + 0.5) / count) * total; while (at < all.length - 1 && all[at][0] <= t) at++; even.push(all[at][1]); }
      return asset(file.name, even, cw, ch, total);
    } finally { d.close(); }
  }

  /* ---------- Video ---------- */
  const box = el('dialog'); box.id = 'clipDialog'; box.setAttribute('aria-labelledby', 'clipTitle');
  box.innerHTML = '<h2 id="clipTitle">Bring in a clip</h2><video id="clipView" muted playsinline></video><div id="clipBar"><i id="clipPart"></i><b id="clipHead"></b><input id="clipFrom" type="range" min="0" step="0.01" aria-label="Clip start"><input id="clipTo" type="range" min="0" step="0.01" aria-label="Clip end"></div><p id="clipTimes" class="help"></p><div class="pair"><label>Size<select id="clipEdge"><option value="640">640 px, light</option><option value="960" selected>960 px</option><option value="1280">1280 px</option><option value="1920">1920 px, heavy</option></select></label><label>Frames a second<select id="clipRate"></select></label></div><label class="check"><input id="clipSound" type="checkbox"> <span></span></label><p id="clipSay" role="status" class="help"></p><progress id="clipProgress" max="1" value="0" hidden></progress><div class="pair"><button id="clipApply" class="primary">Bring it in</button><button id="clipCancel">Cancel</button></div>';
  document.body.append(box); const id = (n) => box.querySelector('#clip' + n);
  const clock = (t) => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
  async function video(file) {
    if (file.size > 1.5e9) throw Error('Choose a video below 1.5 GB, or trim it first.');
    if (!window.VideoDecoder || !window.Mediabunny) throw Error('Video cannot be opened here. Use Jago Pulse for Windows, or current Edge or Chrome.');
    const media = new Mediabunny.Input({ formats: Mediabunny.ALL_FORMATS, source: new Mediabunny.BlobSource(file) }), url = URL.createObjectURL(file); let job = null;
    try {
      let track; try { track = await media.getPrimaryVideoTrack(); } catch { throw Error('This video could not be read. Try an MP4 or WebM copy.'); }
      if (!track) throw Error('There is no picture in this file. To use its sound, save it as WAV or MP3.');
      if (!(await track.canDecode())) throw Error('This PC cannot open the format inside this video. Save it as an ordinary MP4 (H.264) and try again.');
      const sound = await media.getPrimaryAudioTrack().catch(() => null), hears = !!sound && (await sound.canDecode()), first = await track.getFirstTimestamp(), length = (await track.computeDuration()) - first;
      if (!(length > 0.1)) throw Error('This clip is too short.');
      const pace = await track.computePacketStats(90).then((s) => s.averagePacketRate, () => 30), filmed = Math.max(1, Math.min(60, Math.round(pace) || 30)), opaque = !(await track.canBeTransparent().catch(() => false));
      let per = 0; const w0 = track.displayWidth, h0 = track.displayHeight;
      id('Rate').replaceChildren(...[...new Set([12, 15, 24, 30, filmed])].filter((r) => r <= Math.max(filmed, 12)).sort((a, b) => a - b).map((r) => new Option(r === filmed ? r + ', as filmed' : r, r))); id('Rate').value = String(Math.min(30, filmed)); if (!id('Rate').value) id('Rate').value = filmed >= 24 ? '24' : String(filmed);
      id('Edge').value = Math.max(w0, h0) < 800 ? '640' : '960';
      for (const n of ['From', 'To']) id(n).max = length; id('From').value = 0; id('To').value = Math.min(length, 15);
      id('Sound').checked = hears && !project.audio; id('Sound').disabled = !hears; id('Sound').parentElement.querySelector('span').textContent = !hears ? 'This clip has no sound' : project.audio ? 'Replace the music with its sound' : 'Use its sound as the music';
      id('Progress').hidden = true; id('Say').textContent = ''; id('Title').textContent = file.name; const view = id('View'); view.src = url;
      const plan = () => { const from = +id('From').value, to = +id('To').value, rate = +id('Rate').value, [w, h] = fitted(w0, h0, +id('Edge').value), count = Math.max(2, Math.round((to - from) * rate)); return { from, to, rate, w, h, count, seconds: to - from, bytes: per ? per * w * h * count : 0 }; };
      const show = () => { const p = plan(); id('Part').style.left = (p.from / length) * 100 + '%'; id('Part').style.width = (p.seconds / length) * 100 + '%'; id('Times').textContent = clock(p.from) + ' to ' + clock(p.to) + ', ' + p.seconds.toFixed(1) + ' seconds of ' + clock(length); const long = p.count > C.LIMITS.frames, big = p.bytes > C.LIMITS.data; id('Say').textContent = long ? 'A clip can hold ' + C.LIMITS.frames + ' frames. Shorten it or choose fewer frames a second.' : big ? 'About ' + mb(p.bytes) + ', which is too large. Shorten it or choose a smaller size.' : p.count + ' frames, ' + p.w + ' × ' + p.h + (p.bytes ? ', about ' + mb(p.bytes) + ' in the film' : ''); id('Apply').disabled = long || big || !!job; return p; };
      let last = 'From'; const drag = (n) => () => { last = n; const a = id('From'), b = id('To'), gap = Math.min(0.25, length); if (+b.value - +a.value < gap) { if (n === 'From') a.value = Math.max(0, +b.value - gap); else b.value = Math.min(length, +a.value + gap); } id('From').style.zIndex = n === 'From' ? 3 : 2; id('To').style.zIndex = n === 'To' ? 3 : 2; view.pause(); view.currentTime = +id(n).value; show(); };
      id('From').oninput = drag('From'); id('To').oninput = drag('To'); id('From').onchange = id('To').onchange = () => { if (last === 'From') view.play().catch(() => {}); };
      id('Edge').onchange = id('Rate').onchange = show; view.ontimeupdate = () => { id('Head').style.left = (view.currentTime / length) * 100 + '%'; if (!view.paused && (view.currentTime >= +id('To').value || view.currentTime < +id('From').value - 0.3)) view.currentTime = +id('From').value; }; view.onended = () => { view.currentTime = +id('From').value; view.play().catch(() => {}); };
      // One frame tells how large the rest will be.
      const [tw, th] = fitted(w0, h0, 640); new Mediabunny.CanvasSink(track, { width: tw, height: th, fit: 'fill' }).getCanvas(first + Math.min(length / 3, 5)).then((f) => f && squash(f.canvas)).then((b) => { if (b) { per = (b.size / (tw * th)) * 0.9; if (box.open && !job) show(); } }).catch(() => {});
      show(); box.showModal(); view.play().catch(() => {}); id('Apply').focus();
      const made = await new Promise((done, fail) => {
        const stop = () => { if (job) job.stop = true; else { box.close(); done(null); } };
        id('Cancel').onclick = stop; box.oncancel = (e) => { e.preventDefault(); stop(); };
        id('Apply').onclick = async () => {
          const p = show(); if (id('Apply').disabled) return; job = {}; id('Apply').disabled = true; view.pause(); const fields = [...box.querySelectorAll('input,select')]; fields.forEach((f) => (f.dataset.was = f.disabled, f.disabled = true)); id('Progress').hidden = false; id('Progress').value = 0;
          try {
            const sink = new Mediabunny.CanvasSink(track, { width: p.w, height: p.h, fit: 'fill', poolSize: 2, alpha: !opaque }), blobs = [], times = Array.from({ length: p.count }, (_, i) => first + Math.min(length - 0.001, p.from + ((i + 0.001) * p.seconds) / p.count)); let bytes = 0;
            for await (const f of sink.canvasesAtTimestamps(times)) {
              if (job.stop) throw Error('stopped');
              const b = f ? await squash(f.canvas) : blobs.at(-1); if (!b) continue; blobs.push(b); bytes += b.size;
              if (bytes > C.LIMITS.data) throw Error('This part is larger than ' + mb(C.LIMITS.data) + '. Shorten it or choose a smaller size.');
              id('Progress').value = blobs.length / p.count; id('Say').textContent = 'Frame ' + blobs.length + ' of ' + p.count + ', ' + mb(bytes); if (blobs.length % 6 === 0) await rest();
            }
            let track2 = null; if (id('Sound').checked) { id('Say').textContent = 'Taking the sound…'; track2 = await listen(sound, first + p.from, p.seconds, file.name, job); }
            const out = await asset(file.name.replace(/\.[^.]+$/, ''), blobs, p.w, p.h, p.seconds); if (job.stop) throw Error('stopped');
            box.close(); done({ asset: out, sound: track2 });
          } catch (e) { box.close(); if (job.stop) done(null); else fail(e); } finally { fields.forEach((f) => (f.disabled = f.dataset.was === 'true')); }
        };
      });
      return made;
    } finally { const view = id('View'); view.pause(); view.ontimeupdate = view.onended = null; view.removeAttribute('src'); view.load(); URL.revokeObjectURL(url); media.dispose(); }
  }
  async function listen(track, start, seconds, name, job) {
    const rate = 48000, room = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate); let any = false;
    for await (const s of new Mediabunny.AudioBufferSink(track).buffers(start, start + seconds)) { if (job.stop) throw Error('stopped'); const a = Math.max(start, s.timestamp), b = Math.min(start + seconds, s.timestamp + s.buffer.duration); if (b <= a) continue; const n = room.createBufferSource(); n.buffer = s.buffer; n.connect(room.destination); n.start(a - start, a - s.timestamp, b - a); any = true; }
    return any ? new File([PulseWorkflow.wave(await room.startRendering(), 0, seconds, 1)], name.replace(/\.[^.]+$/, '') + ' sound.wav', { type: 'audio/wav' }) : null;
  }

  /* ---------- One way in for every file ---------- */
  const before = importFiles;
  importFiles = async function (incoming) {
    const plain = [], notes = []; let sound = null, count = 0; if (exporting) return;
    for (const f of [...incoming]) {
      if (isVideo(f)) { pause(); try { const got = await video(f); if (got) { await add(got.asset); count++; sound = got.sound || sound; } } catch (e) { notes.push(f.name + ': ' + e.message); } }
      else { let made = null; try { made = await loop(f); } catch {} if (made) try { await add(made); count++; } catch (e) { notes.push(f.name + ': ' + e.message); } else plain.push(f); }
    }
    if (sound && !plain.some((f) => /^audio\//.test(f.type))) plain.push(sound);
    if (plain.length) await before(plain);
    if (notes.length) status(notes.join(' · ')); else if (count && !plain.length) status(count > 1 ? 'Clips added.' : 'Clip added.');
  };
  PulseApp.importFiles = importFiles;
  $('files').accept += ',video/*,.mp4,.m4v,.mov,.webm,.mkv';
  window.PulseClipImport = { isVideo, asset };
})();
