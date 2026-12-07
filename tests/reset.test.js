import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts, fakeLocalStorage } from './load-scripts.js';

// A tiny element: classes, className, style, textContent and one child <span>.
function fakeElement(span = null) {
  const classes = new Set();
  return {
    style: {},
    textContent: '',
    innerHTML: '',
    offsetWidth: 0,
    get className() { return [...classes].join(' '); },
    set className(v) { classes.clear(); for (const c of v.split(' ').filter(Boolean)) classes.add(c); },
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      contains: c => classes.has(c),
    },
    querySelector: () => span,
    getBoundingClientRect: () => ({}),
  };
}

function setup() {
  const elements = {
    hat: fakeElement(),
    'hat-note': fakeElement(fakeElement()),
    'hat-slips': { ...fakeElement(), appendChild() {} },
    gift: fakeElement(),
    'gift-tag': fakeElement(fakeElement()),
  };
  const timers = [];
  const noop = () => {};
  const ctx = loadScripts(['js/groups.js', 'js/draws/hat.js', 'js/draws/gift.js'], {
    localStorage: fakeLocalStorage(),
    currentTheme: () => 'christmas',
    document: { getElementById: id => elements[id], createElement: () => ({ ...fakeElement(), style: { setProperty() {} } }) },
    setTimeout: fn => timers.push(fn),
    playTick: noop,
    // The rest of what showActiveGroup touches, from other scripts
    textarea: { value: '' },
    chosen: fakeElement(),
    autoResize: noop, updatePickEnabled: noop, hideUndo: noop, updateToggleLabel: noop,
    renderHistory: noop, applyEnabledModes: noop, refreshStage: noop,
  });
  ctx.renderTabs = noop; // groups.js's own, which builds DOM
  const runTimers = () => { while (timers.length) timers.shift()(); };
  return { ctx, elements, runTimers };
}

// Issue #12: after Julklappen, the present stayed open with the old name on its tag,
// even after switching group. Hatten was already reset; check both.
test('switching group closes the present and puts the hat\'s slip back', () => {
  const { ctx, elements: el, runTimers } = setup();
  ctx.openGift(['Anna', 'Bo'], 'Anna', () => {});
  ctx.drawFromHat(['Anna', 'Bo'], 'Bo', () => {});
  runTimers();
  assert.equal(el.gift.classList.contains('open'), true);
  assert.equal(el['gift-tag'].className, 'risen open');
  assert.equal(el['gift-tag'].querySelector().textContent, 'Anna');
  assert.equal(el['hat-note'].className, 'risen open');

  ctx.showActiveGroup();
  assert.equal(el.gift.classList.contains('open'), false);
  assert.equal(el['gift-tag'].className, '');
  assert.equal(el['gift-tag'].querySelector().textContent, '');
  assert.equal(el['hat-note'].className, '');
  assert.equal(el['hat-note'].querySelector().textContent, '');
});
