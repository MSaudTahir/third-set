// The table's layout is plain numbers, so every size and every crowd can be tried without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK_GAP, CH, colsWidth, CW, FAN, lines, stackLayers, stackStep, tableLayout } from '../client/src/table/layout.js';

const SCREENS = [[359, 470], [374, 560], [390, 640], [844, 200], [768, 760], [1024, 480], [1280, 520], [1440, 590], [1900, 800], [600, 600]];
const COLORS = ['red', 'green', 'pink', 'orange', 'brown', 'utility', 'railroad', 'yellow', 'darkblue', 'lightblue'];
const player = (n, big) => ({ sets: COLORS.slice(0, n).map((color, i) => ({ color, cards: Array.from({ length: big ? 4 - (i % 2) : 1 }, (_, k) => `${color}${k}`), house: big && !i ? 'h' : null, hotel: big && !i ? 'H' : null })) });
const CROWDS = { empty: () => player(0), usual: (i) => player(2 + (i % 3), i % 2), crowded: () => player(7, true) };

test('every mat, card and pile fits, and none overlap', () => {
  for (const [w, h] of SCREENS) {
    for (let n = 1; n <= 5; n++) {
      for (const [crowd, make] of Object.entries(CROWDS)) {
        const players = Array.from({ length: n }, (_, i) => make(i)), at = `${w}x${h}, ${n} players, ${crowd}`;
        const t = tableLayout(players, w, h);
        assert.ok(t, at);
        assert.equal(t.mats.length, n, at);
        const boxes = [...t.mats, t.piles];
        boxes.forEach((a, i) => {
          assert.ok(a.x >= t.frame && a.y >= t.frame && a.x + a.w <= t.PW - t.frame + 0.5 && a.y + a.h <= t.PH - t.frame + 0.5, `${at}: off the table`);
          for (const b of boxes.slice(i + 1)) assert.ok(a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5, `${at}: overlap`);
        });
        t.mats.forEach((m, i) => {
          const { sets } = players[i], { tops } = lines(sets, m.cols, t.px);
          assert.ok(m.ox >= 0 && m.ox + colsWidth(m.cols) + BANK_GAP + CW + FAN * 0.5 <= m.w, `${at}: too wide`);
          assert.ok(m.oy >= m.head, `${at}: under the name`);
          sets.forEach((s, k) => assert.ok(m.oy + tops[Math.floor(k / m.cols)] + CH + (stackLayers(s) - 1) * stackStep(s) <= m.h, `${at}: too tall`));
        });
        if (crowd === 'usual' && Math.min(w, h) >= 470) assert.ok(CW * t.scale >= 36, `${at}: cards only ${Math.round(CW * t.scale)}px wide`);
      }
    }
  }
});

test('a shared screen fits everybody, each with a name, at any size', () => {
  for (const [w, h, ui] of [[768, 1024, 1.2], [1024, 768, 1.2], [1280, 720, 1.25], [1920, 1080, 1.8], [3840, 2160, 3.6], [390, 700, 1]]) {
    for (let n = 1; n <= 5; n++) {
      for (const [crowd, make] of Object.entries(CROWDS)) {
        const players = Array.from({ length: n }, (_, i) => make(i)), at = `${w}x${h}, ${n} players, ${crowd}`;
        const t = tableLayout(players, w, h, { shared: true, ui });
        assert.ok(t, at);
        const boxes = [...t.mats, t.piles];
        assert.equal(boxes.length, n + 1, at);
        boxes.forEach((a, i) => {
          assert.ok(a.x >= t.frame && a.y >= t.frame && a.x + a.w <= t.PW - t.frame + 0.5 && a.y + a.h <= t.PH - t.frame + 0.5, `${at}: off the table`);
          for (const b of boxes.slice(i + 1)) assert.ok(a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5, `${at}: overlap`);
        });
        t.mats.forEach((m) => assert.ok(m.head > 0 && m.oy >= m.head, `${at}: no room for the name`));
        if (crowd === 'usual' && w >= 1280) assert.ok((CW * t.scale) / h > 0.075, `${at}: cards only ${Math.round(CW * t.scale)}px wide`);
      }
    }
  }
});

test('nothing moves when a set grows or another is started', () => {
  for (const [w, h] of [[390, 640], [1440, 590]]) {
    const before = tableLayout([player(1), player(1)], w, h);
    const after = tableLayout([player(2, false), { sets: [{ color: 'red', cards: ['a', 'b', 'c'] }] }], w, h);
    assert.deepEqual(after, before);
  }
});
