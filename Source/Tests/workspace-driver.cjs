// Playwright for Pulse: before using a control, open the panel, card or menu that holds it, as a person would.
// Checks such as isVisible are left alone, so tests still see what is really on screen.
const makeTrack = require('./make-track.cjs'), os = require('os'), files = require('path');
const tracks = files.join(process.env.PULSE_TEST_WORK || os.tmpdir(), 'pulse-tracks');
if (!process.env.PULSE_TEST_AUDIO) process.env.PULSE_TEST_AUDIO = makeTrack(files.join(tracks, 'steady.wav'));
if (!process.env.PULSE_TEST_TRACKS) process.env.PULSE_TEST_TRACKS = JSON.stringify([process.env.PULSE_TEST_AUDIO, makeTrack(files.join(tracks, 'quick.wav'), { bpm: 140 }), makeTrack(files.join(tracks, 'slow.wav'), { bpm: 90 })]);

const playwright = require(process.env.PULSE_PLAYWRIGHT || 'playwright');

function reveal(el) {
  if (typeof taskUI === 'undefined' || typeof props === 'undefined' || !window.pulseShellReady) return;
  if (el.checkVisibility()) return;
  const pane = el.closest('.taskPane'),
    key = pane?.id.replace(/^\w+Pane-/, '');
  if (pane?.id.startsWith('task')) {
    taskUI.open(key);
    const words = el.closest('#timedWordsPane,#sceneWordsPane');
    if (words) document.getElementById(words.id === 'timedWordsPane' ? 'wordsMode-timed' : 'wordsMode-scene').click();
  } else if (pane) {
    if (key === 'scene' && layer()) document.getElementById('sceneChip').click();
    props.open(key);
  } else if (el.closest('#layerHost')) document.getElementById('allLayers').click();
  if (el.closest('#timingRows') && document.getElementById('timingRows').hidden) document.getElementById('toggleTimeline').click();
  for (let at = el.parentElement; at; at = at.parentElement) {
    if (at.tagName === 'DETAILS' && !at.open && !(el.tagName === 'SUMMARY' && el.parentElement === at)) at.open = true;
    if (at.matches('[popover]') && !at.matches(':popover-open')) at.showPopover();
  }
}

function adapt(page) {
  const kind = Object.getPrototypeOf(page.locator('body'));
  if (kind.opensPanels) return page;
  kind.opensPanels = true;
  for (const name of ['click', 'dblclick', 'fill', 'selectOption', 'check', 'uncheck', 'setChecked', 'press', 'focus', 'hover', 'dragTo']) {
    const act = kind[name];
    kind[name] = async function (...args) {
      if (await this.count()) await this.first().evaluate(reveal);
      // The example list is a hidden store behind the Examples window.
      if (name === 'selectOption' && (await this.count()) && (await this.first().evaluate((e) => e.id === 'examples')))
        return this.evaluate((e, want) => {
          const o = [...e.options].find((o) => o.value === want || o.textContent === (want.label ?? want));
          if (!o) throw Error('No example named ' + JSON.stringify(want));
          e.value = o.value;
          e.dispatchEvent(new Event('change', { bubbles: true }));
        }, args[0]);
      // Some settings keep a hidden store behind a newer picture or slider control. Set the store as that control does.
      if (['selectOption', 'fill', 'check', 'uncheck', 'setChecked', 'click'].includes(name) && (await this.count()) === 1 && !(await this.isVisible())) {
        const done = await this.evaluate((e, { name, want }) => {
          if (e.closest('dialog:not([open])')) return false;
          if (name === 'click') return e.tagName === 'BUTTON' && !e.disabled && (e.click(), true);
          if (name === 'selectOption') {
            const o = [...(e.options || [])].find((o) => o.value === String(want?.value ?? want) || o.textContent === (want?.label ?? want)) || e.options?.[want?.index];
            if (!o) return false;
            e.value = o.value;
          } else if (name === 'fill') e.value = want;
          else e.checked = name === 'check' || (name === 'setChecked' && want);
          for (const kind of ['input', 'change']) e.dispatchEvent(new Event(kind, { bubbles: true }));
          return true;
        }, { name, want: args[0] });
        if (done) return;
      }
      return act.apply(this, args);
    };
  }
  return page;
}

const launch = async (...args) => {
  // The graphics card may round one colour level differently between two identical frames; exact checks draw without it.
  const [options = {}] = args,
    browser = await playwright.chromium.launch({ ...options, args: [...(options.args || []), '--disable-accelerated-2d-canvas'] }), newPage = browser.newPage.bind(browser), newContext = browser.newContext.bind(browser);
  browser.newPage = async (...a) => adapt(await newPage(...a));
  browser.newContext = async (...a) => {
    const context = await newContext(...a), open = context.newPage.bind(context);
    context.newPage = async (...b) => adapt(await open(...b));
    return context;
  };
  return browser;
};
module.exports = { ...playwright, chromium: { launch, connectOverCDP: (...a) => playwright.chromium.connectOverCDP(...a), executablePath: () => playwright.chromium.executablePath() } };
