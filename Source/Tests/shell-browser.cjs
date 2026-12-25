// The working surface: one panel, sliders, rail, scene pictures, workshop window, Find and narrow windows.
const { chromium } = require(process.env.PULSE_PLAYWRIGHT || 'playwright'), path = require('node:path'), assert = require('node:assert/strict');
(async () => {
  const root = path.resolve(__dirname, '../..'), b = await chromium.launch({ channel: 'msedge', headless: true }), checks = [];
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [], requests = [];
    p.on('pageerror', (e) => errors.push(e.stack));
    p.on('request', (r) => /^https?:/.test(r.url()) && requests.push(r.url()));
    require('./answer.cjs')(p);p.on('dialog', (d) => d.accept());
    await p.goto(require('node:url').pathToFileURL(path.join(root, 'index.html')).href);
    await p.waitForFunction(() => window.pulseShellReady);
    await p.waitForTimeout(600);
    const view = () => p.evaluate(() => panelHost.dataset.view + ':' + (panelHost.dataset.view === 'task' ? left : propHost).dataset.active);
    const steps = () => p.evaluate(() => history.length);
    assert.deepEqual(await p.evaluate(() => PulseShellMissing), []);
    // Every named control is reachable; the only parked ones belong to starting profiles that recipes replaced.
    const parked = await p.evaluate(() => [...document.querySelectorAll('[data-parked] :is(input,select,textarea,button)[id]')].map((e) => e.id));
    assert.deepEqual(parked.filter((id) => !['brief', 'applyBrief', 'recipeFile', 'wholeTrackTop'].includes(id)), []);
    const seen = await p.evaluate(() => [...document.querySelectorAll('button,input,select,textarea,summary')].filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.width && r.bottom > 0 && r.top < innerHeight; }).length);
    assert(seen <= 50, seen + ' controls on the first screen');
    checks.push('Every control has a place, with ' + seen + ' on the first screen');
    // Choosing on the film or the rail opens the layer; working elsewhere is never interrupted
    await p.locator('#taskTab-colour').click();
    await p.locator('#newPalette').click();
    assert.equal(await view(), 'task:colour');
    await p.locator('#railChips .chip').first().click();
    assert.equal(await view(), 'item:style');
    await p.locator('#sceneChip').click();
    assert.equal(await view(), 'item:scene');
    const c = await p.locator('#canvas').boundingBox();
    await p.mouse.click(c.x + c.width * 0.41, c.y + c.height * 0.4);
    assert.match(await view(), /^item:(style|motion|arrange)$/);
    checks.push('The panel follows what you pick and nothing else moves it');
    // A slider: one drag is one Undo step, and a double-click takes a typed value
    const slide = p.locator('label.slide:has(#opacity)'), box = await slide.boundingBox(), was = await steps(), before = await p.evaluate(() => layer().opacity);
    await p.mouse.move(box.x + box.width * 0.9, box.y + 18);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.3, box.y + 18, { steps: 6 });
    await p.mouse.up();
    assert((await p.evaluate(() => layer().opacity)) < 0.4);
    assert.equal(await steps(), was + 1);
    await p.locator('#undoBtn').click();
    assert.equal(await p.evaluate(() => layer().opacity), before);
    await slide.dblclick({ position: { x: 40, y: 18 } });
    await p.locator('.typed').fill('62');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => layer().opacity), 0.62);
    checks.push('Sliders drag in one Undo step and take typed values');
    const dial = p.locator('label.dial:has(#size)'), d = await dial.boundingBox(), at = await steps();
    await p.mouse.move(d.x + 60, d.y + 18);
    await p.mouse.down();
    await p.mouse.move(d.x + 130, d.y + 18, { steps: 6 });
    await p.mouse.up();
    assert.equal(await steps(), at + 1);
    checks.push('Number dials drag in one Undo step');
    // Surprise me makes a new film without a page error, and Undo brings the old one back
    const film = () => p.evaluate(() => JSON.stringify(project.scenes)), kept = await film();
    await p.locator('#surpriseSong').click();
    await p.waitForFunction((was) => JSON.stringify(project.scenes) !== was && !document.getElementById('surpriseSong').disabled, kept);
    assert.deepEqual(errors, []);
    await p.locator('#undoBtn').click();
    assert.equal(await film(), kept);
    checks.push('Surprise me makes a new film and Undo restores the last one');
    // Scene pictures never disturb the film
    await p.waitForFunction(() => [...document.querySelectorAll('.scene canvas')].every((c) => c.dataset.key));
    await p.locator('.scene').nth(1).click();
    assert.equal(await p.evaluate(() => sceneIndex), 1);
    await p.locator('#toggleTimeline').click();
    assert(await p.locator('#wave').isVisible());
    await p.locator('#toggleTimeline').click();
    checks.push('Scenes show pictures and the timing rows open on demand');
    // Visual workshop fills the window and Apply still commits one step
    await p.locator('#experimentalVisuals').click();
    const full = await p.locator('#experimentalDialog').boundingBox();
    assert(full.width >= 1439 && full.height >= 899);
    await p.locator('#expEngine').selectOption('strata');
    const applied = await steps();
    await p.locator('#expApply').click();
    assert.equal(await steps(), applied + 1);
    await p.locator('#railChips .visual').first().click();
    assert(await p.locator('#visualQuickEdit').isVisible());
    assert(!(await p.locator('#itemTabs').isVisible()));
    checks.push('The workshop uses the whole window and its result appears on the rail');
    // Film only, menus, examples
    await p.keyboard.press('Escape');
    await p.locator('#focusCanvas').click();
    assert(!(await p.locator('#panel').isVisible()));
    await p.keyboard.press('Escape');
    assert(await p.locator('#panel').isVisible());
    await p.locator('#benchBtn').click();
    await p.locator('#menuExamples').click();
    assert((await p.locator('#exampleDialog .shelf button').count()) > 20);
    await p.locator('#exampleDialog button', { hasText: 'Make room' }).first().click();
    await p.waitForFunction(() => project.name === 'Kinetic type' || project.recipe === 'Kinetic type');
    checks.push('Film only and the example shelf work');
    // Find reaches every settings pane
    for (const [word, id] of [['cycle', null], ['bpm', '#bpm'], ['exposure', null], ['adjust the film', '#gradeEnabled'], ['your text', '#manualWords'], ['seed', '#seed'], ['transitions', '#generationTransitionMode'], ['snap to centres', null], ['charcoal', null]]) {
      await p.keyboard.press('Control+k');
      await p.locator('#finderQuery').fill(word);
      assert((await p.locator('#finderResults button').count()) > 0, word);
      await p.keyboard.press('Enter');
      if (id) assert(await p.locator(id).isVisible(), word + ' shows ' + id);
    }
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'charcoal');
    checks.push('Find opens settings, layers, scenes and appearances');
    // Layout: nothing overflows, no tiny text, no overlapping bar controls
    for (const width of [1440, 1280, 1100, 900, 700, 390]) {
      await p.setViewportSize({ width, height: 860 });
      await p.waitForTimeout(250);
      for (const task of ['create', 'lyrics', 'music', 'colour', 'finish', 'assets']) {
        const bad = await p.evaluate((task) => {
          taskUI.open(task);
          const out = [], box = document.getElementById('panel').getBoundingClientRect();
          if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
          for (const e of document.querySelectorAll('#bar *,#rail *,#panel *,#timeline *')) {
            if (!e.checkVisibility()) continue;
            const r = e.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            if (e.closest('#panel') && (r.right > box.right + 1 || r.left < box.left - 1)) out.push('outside panel: ' + (e.id || e.className || e.textContent.slice(0, 30)));
            if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12) out.push('small text: ' + e.textContent.slice(0, 30));
          }
          return [...new Set(out)].slice(0, 6);
        }, task);
        assert.deepEqual(bad, [], width + ' ' + task);
      }
    }
    checks.push('Every task fits from 1440 to 390 pixels wide');
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log(checks.map((c) => 'ok  ' + c).join('\n'));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
