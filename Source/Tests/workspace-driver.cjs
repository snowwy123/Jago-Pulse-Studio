// Playwright for Pulse: before using a control, open the panel, card or menu that holds it, as a person would.
// Checks such as isVisible are left alone, so tests still see what is really on screen.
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
      return act.apply(this, args);
    };
  }
  return page;
}

const launch = async (...args) => {
  const browser = await playwright.chromium.launch(...args), newPage = browser.newPage.bind(browser), newContext = browser.newContext.bind(browser);
  browser.newPage = async (...a) => adapt(await newPage(...a));
  browser.newContext = async (...a) => {
    const context = await newContext(...a), open = context.newPage.bind(context);
    context.newPage = async (...b) => adapt(await open(...b));
    return context;
  };
  return browser;
};
module.exports = { ...playwright, chromium: { launch, connectOverCDP: (...a) => playwright.chromium.connectOverCDP(...a), executablePath: () => playwright.chromium.executablePath() } };
