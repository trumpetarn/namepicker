import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './load-scripts.js';

// A minimal DOM for effects.js's spotlight, with timers run by hand.
function setup() {
  const listeners = { spotlight: {}, document: {} };
  const classes = new Set();
  const spotlight = {
    hidden: true,
    classList: {
      add: c => classes.add(c),
      remove: c => classes.delete(c),
      contains: c => classes.has(c),
    },
    addEventListener: (type, fn) => { listeners.spotlight[type] = fn; },
  };
  const name = { textContent: '', style: {}, scrollWidth: 100, clientWidth: 100 };
  const elements = { spotlight, 'spotlight-name': name };

  let now = 0;
  let nextId = 1;
  const timers = new Map();
  const setTimeout = (fn, ms) => { timers.set(nextId, { fn, at: now + ms }); return nextId++; };
  const clearTimeout = id => timers.delete(id);
  // Runs every timer due by now + ms, in order.
  function advance(ms) {
    const end = now + ms;
    for (;;) {
      const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]);
      now = due[1].at;
      due[1].fn();
    }
    now = end;
  }

  const ctx = loadScripts(['js/effects.js'], {
    setTimeout, clearTimeout,
    getComputedStyle: () => ({ fontSize: '48px' }),
    document: {
      getElementById: id => elements[id],
      addEventListener: (type, fn) => { listeners.document[type] = fn; },
    },
  });
  return {
    ctx, spotlight, advance,
    leaving: () => classes.has('leaving'),
    click: () => listeners.spotlight.click(),
    key: () => listeners.document.keydown(),
  };
}

test('the spotlight shows the winner and fades away by itself', () => {
  const s = setup();
  s.ctx.showSpotlight('Anna');
  assert.equal(s.spotlight.hidden, false);
  s.advance(4000);
  assert.equal(s.leaving(), true);
  s.advance(300);
  assert.equal(s.spotlight.hidden, true);
  assert.equal(s.leaving(), false);
});

// Issue #11: a second hide during the 0.3 s fade (a click or key press as it fades, or
// a new draw started with Enter or Space) cancelled the pending hide. The spotlight then
// stayed on top of the whole page, invisible, and swallowed every click.
for (const [what, secondHide] of [
  ['a click', s => s.click()],
  ['a key press', s => s.key()],
  ['a new draw', s => s.ctx.hideSpotlight()],
]) {
  test(`${what} while the spotlight fades doesn't leave it covering the page`, () => {
    const s = setup();
    s.ctx.showSpotlight('Anna');
    s.advance(4000);
    assert.equal(s.leaving(), true);
    s.advance(100);
    secondHide(s);
    s.advance(300);
    assert.equal(s.spotlight.hidden, true);
    assert.equal(s.leaving(), false);
  });
}

test('a click and then a key press, both before the fade ends, still hide it', () => {
  const s = setup();
  s.ctx.showSpotlight('Anna');
  s.advance(1000);
  s.click();
  s.advance(50);
  s.key();
  s.advance(300);
  assert.equal(s.spotlight.hidden, true);
});

test('a new winner during the fade shows the spotlight again', () => {
  const s = setup();
  s.ctx.showSpotlight('Anna');
  s.advance(4100);
  s.ctx.showSpotlight('Bo');
  s.advance(300);
  assert.equal(s.spotlight.hidden, false);
  assert.equal(s.leaving(), false);
  s.advance(4300);
  assert.equal(s.spotlight.hidden, true);
});
