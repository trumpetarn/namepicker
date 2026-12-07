import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './load-scripts.js';

// snow.js without a page: no #snow-canvas, so it only defines its functions.
const { makeFlakes, stepFlakes, sleighAt } = loadScripts(['js/snow.js'], {
  Math,
  document: { getElementById: () => null },
});

test('the number of flakes follows the window size, up to a maximum', () => {
  assert.equal(makeFlakes(360, 640).length, 26);
  assert.equal(makeFlakes(3840, 2160).length, 160);
  assert.equal(makeFlakes(0, 0).length, 0);
});

test('flakes keep falling inside the window: out at the bottom, back in at the top', () => {
  const [w, h] = [400, 300];
  const flakes = makeFlakes(w, h);
  let wrapped = false;
  for (let frame = 0; frame < 2000; frame++) {
    const before = flakes.map(f => f.y);
    stepFlakes(flakes, w, h);
    flakes.forEach((f, i) => {
      if (f.y < before[i]) wrapped = true;
      assert.ok(f.y >= -f.r && f.y <= h + f.r + f.speed * 3, `y ${f.y}`);
      assert.ok(f.x >= -f.r - 1 && f.x <= w + f.r + 1, `x ${f.x}`);
    });
  }
  assert.ok(wrapped, 'a flake came back at the top');
});

test('a longer frame moves a flake further, so the speed doesn\'t depend on the frame rate', () => {
  const [a] = makeFlakes(400, 300);
  const b = { ...a };
  a.y = b.y = 10;
  stepFlakes([a], 400, 300, 1);
  stepFlakes([b], 400, 300, 2);
  assert.ok(Math.abs((b.y - 10) - 2 * (a.y - 10)) < 1e-9);
});

// Santa's sleigh: a 14 s pass 8 s after Jul starts, then one a minute.
const S = 1000;

test('the sleigh flies past once a minute, first soon after Jul starts', () => {
  const visible = ms => sleighAt(ms, 1200, 800) !== null;
  for (let pass = 0; pass < 5; pass++) {
    const start = 8 * S + pass * 60 * S;
    assert.equal(visible(start - 1), false, `before pass ${pass}`);
    assert.equal(visible(start), true, `start of pass ${pass}`);
    assert.equal(visible(start + 14 * S - 1), true, `end of pass ${pass}`);
    assert.equal(visible(start + 14 * S), false, `after pass ${pass}`);
  }
  let shown = 0;
  for (let ms = 0; ms < 10 * 60 * S; ms += 100) if (visible(ms)) shown++;
  assert.equal(shown, 10 * 14 * 10, '14 s of every minute');
});

test('each pass crosses the whole window, out of sight at both ends, alternating direction', () => {
  for (const [w, h] of [[360, 640], [1200, 800], [3840, 2160]]) {
    for (const pass of [0, 1, 2, 3]) {
      const start = 8 * S + pass * 60 * S;
      const first = sleighAt(start, w, h);
      const lastPos = sleighAt(start + 14 * S - 1, w, h);
      const span = 200 * first.scale; // SLEIGH_WIDTH
      const dir = pass % 2 === 0 ? 1 : -1;
      assert.equal(first.dir, dir);
      // The drawing covers [x, x + span] flying right, [x - span, x] flying left
      const edges = p => (p.dir === 1 ? [p.x, p.x + span] : [p.x - span, p.x]);
      if (dir === 1) {
        assert.ok(edges(first)[1] <= 0, 'starts left of the window');
        assert.ok(edges(lastPos)[0] >= w - 1, 'ends right of it');
      } else {
        assert.ok(edges(first)[0] >= w, 'starts right of the window');
        assert.ok(edges(lastPos)[1] <= 1, 'ends left of it');
      }
      // Moving steadily the right way, and staying high up in the sky
      let prev = first.x;
      for (let t = 100; t < 14 * S; t += 100) {
        const p = sleighAt(start + t, w, h);
        assert.ok((p.x - prev) * dir > 0, `moves ${dir === 1 ? 'right' : 'left'}`);
        prev = p.x;
        assert.ok(p.y >= 0 && p.y + 55 * p.scale < h * 0.35, `y ${p.y} in ${w}×${h}`);
      }
    }
  }
});

test('the sleigh is smaller on a narrow window, within limits', () => {
  const scale = w => sleighAt(10 * S, w, 800).scale;
  assert.equal(scale(360), 0.6);
  assert.equal(scale(960), 0.8);
  assert.equal(scale(3840), 1.2);
});
