// SPDX-License-Identifier: MIT
// Controls for fire, black holes, clouds, carved land, liquid and living networks.
{
  const lab = PulseLab, E = PulseExperimental, N = PulseNature, engines = Object.keys(N.families).join(' ');
  const panel = document.createElement('section'), colour = document.createElement('section'); panel.id = 'natureFields'; colour.id = 'natureColour';
  panel.dataset.labTask = 'look'; colour.dataset.labTask = 'colour'; for (const v of [panel, colour]) v.dataset.labEngines = engines;
  const controls = lab.dialog.querySelector('.expControls'); controls.append(panel, colour); document.getElementById('labTasks').after(panel, colour);
  const set = (change, options) => { const d = lab.getDraft(); lab.setDraft({ ...d, nature: { ...d.nature, ...change } }, options); };
  const slider = (key, label, value) => { const l = document.createElement('label'), out = document.createElement('output'), i = document.createElement('input'); out.textContent = Math.round(value * 100) + '%'; l.append(label + ' ', out, i); Object.assign(i, { type: 'range', min: 0, max: 1, step: 0.01, value }); i.dataset.nature = key; i.oninput = () => { out.textContent = Math.round(i.value * 100) + '%'; set({ [key]: +i.value }, { refresh: false }); }; return l; };
  const tick = (key, label, value) => { const l = document.createElement('label'), i = document.createElement('input'); l.className = 'check'; Object.assign(i, { type: 'checkbox', checked: value }); i.dataset.nature = key; i.onchange = () => set({ [key]: i.checked }); l.append(i, ' ' + label); return l; };
  const hint = (text) => { const p = document.createElement('p'); p.className = 'hint'; p.textContent = text; return p; };
  let shown = '';
  function refresh() {
    const d = E.normalise(lab.getDraft()), n = d.nature; if (!n || !N.has(d.engine)) { shown = ''; return; }
    if (panel.contains(document.activeElement) && shown === n.of && document.activeElement.type === 'range') return; shown = n.of;
    const title = document.createElement('h3'); title.textContent = d.engine === 'ink' ? 'Shape the liquid' : d.engine === 'colony' ? 'Shape the network' : 'Shape this scene';
    const parts = [title, hint(N.purposes[d.engine]), ...N.controls[d.engine].filter(([k]) => !(d.engine === 'ink' && d.look === 4 && (k === 'amount' || k === 'rise'))).map(([k, l]) => slider(k, d.engine === 'ink' && d.look === 4 && k === 'fade' ? 'How slowly it springs back' : l, n[k]))];
    if (N.living(d.engine) && (d.engine === 'colony' || d.look === 4)) {
      const l = document.createElement('label'), s = document.createElement('select'), add = document.createElement('button'); l.append(d.engine === 'ink' ? 'Picture to melt' : 'Picture to grow over', s); s.id = 'naturePicture'; s.append(new Option(d.engine === 'ink' ? 'Drawn sunset' : 'No picture', ''), ...project.assets.filter((a) => a.kind === 'image').map((a) => new Option(a.name, a.id))); s.value = n.asset; s.onchange = () => set({ asset: s.value }); add.textContent = 'Choose a picture…'; add.onclick = () => document.getElementById('labImportArt').click(); parts.push(l, add);
    }
    if (d.engine === 'ink' && d.look !== 4 && d.look !== 2) parts.push(tick('paper', 'On pale paper', n.paper));
    if (d.engine === 'land') parts.push(tick('growing', 'Let the rain carve it during the scene', n.growing));
    const seed = document.createElement('label'), box = document.createElement('input'), row = document.createElement('div'), another = document.createElement('button'), back = document.createElement('button'); seed.append('Variation', box); box.value = n.seed; box.maxLength = 80; box.id = 'natureSeed'; box.onchange = () => set({ seed: box.value }); another.textContent = 'Another one'; another.id = 'natureAnother'; another.onclick = () => set({ seed: Math.random().toString(36).slice(2, 8) }); back.textContent = 'Back to how it came'; back.onclick = () => { const v = lab.getDraft(); lab.setDraft({ ...v, nature: { asset: v.nature?.asset } }); }; row.className = 'pair'; row.append(another, back); parts.push(seed, row);
    panel.replaceChildren(...parts);
    if (N.living(d.engine)) colour.replaceChildren(hint('Uses all three visual colours below.')); else { const h = document.createElement('h3'); h.textContent = 'Natural or yours'; colour.replaceChildren(h, slider('tint', 'Use my colours', n.tint), hint('0% keeps the colours it would have in life. 100% paints it with your three visual colours.')); }
  }
  window.addEventListener('pulse-lab-draft', refresh); window.addEventListener('pulse-lab-layout', refresh); refresh();
}
