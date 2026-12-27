// Every way a card can move, frame by frame: it is always in exactly one place, never jumps, and nothing
// round it makes room before it has gone. Seen on a TV, by the player it happens to, and by the one who did it.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { cardById } from '../../shared/cards.js';
import { rec, seat, table } from '../lib/replay.mjs';

const URL = process.env.MD_URL || 'http://localhost:3400';
const browser = await chromium.launch({ executablePath: chromePath() });
const fail = (what) => { console.log(`FAIL ${what}`); process.exitCode = 1; };

const TV = { size: { width: 1600, height: 900 } };
const VICTIM = { size: { width: 390, height: 780 }, phone: true, you: 'p1' };
const THIEF = { size: { width: 1280, height: 800 }, you: 'p0' };
const EYES = { tv: TV, victim: VICTIM, thief: THIEF };

// Ann acts, Ben is who it happens to.
const dress = (extra) => table(3, ([a, b, c], deal) => {
  const { set, action, cash, take } = deal;
  a.sets = [set('red', 2), set('green', 1)]; a.bank = cash(2);
  b.sets = [set('railroad', 2), set('orange', 1), set('pink', 2)]; b.bank = cash(1);
  c.sets = [set('yellow', 1)]; c.bank = cash(1);
  a.hand = extra(a, b, deal).map((x) => (typeof x === 'string' && x.length > 4 ? action(x) : x || take(() => true)[0]));
});
const accept = { type: 'respond', action: 'accept' };

// Each: the table, the moves, which cards travel, and which should stay put until the first one leaves.
const PLAYS = {
  steal: () => { const s = dress(() => ['slyDeal']); const [first, second] = s.players[1].sets[0].cards; return { s, go: [['p0', { type: 'slyDeal', cardId: s.players[0].hand[0], targetId: 'p1', targetCardId: first }], 60, ['p1', accept]], moved: [first], still: [second, s.players[1].sets[1].cards[0]] }; },
  'steal a lone card, and the turn ends at once': () => { const s = dress(() => ['slyDeal']); const id = s.players[1].sets[1].cards[0]; return { s, go: [['p0', { type: 'slyDeal', cardId: s.players[0].hand[0], targetId: 'p1', targetCardId: id }], 60, ['p1', accept], 500, ['p0', { type: 'endTurn' }]], moved: [id], still: [s.players[1].sets[2].cards[0]] }; },
  swap: () => { const s = dress(() => ['forcedDeal']); const theirs = s.players[1].sets[1].cards[0], mine = s.players[0].sets[1].cards[0]; return { s, go: [['p0', { type: 'forcedDeal', cardId: s.players[0].hand[0], targetId: 'p1', targetCardId: theirs, myCardId: mine }], 60, ['p1', accept]], moved: [theirs, mine], still: [s.players[1].sets[2].cards[0]] }; },
  'take a whole set': () => { const s = dress((a, b, { set }) => { b.sets.unshift(set('brown', 2)); return ['dealBreaker']; }); return { s, go: [['p0', { type: 'dealBreaker', cardId: s.players[0].hand[0], targetId: 'p1', stackIndex: 0 }], 60, ['p1', accept]], moved: [...s.players[1].sets[0].cards], still: [s.players[1].sets[1].cards[0]] }; },
  'pay with a property': () => { const s = dress((a, b, { cash }) => { b.bank = []; return ['debtCollector']; }); const ids = [...s.players[1].sets[0].cards, s.players[1].sets[1].cards[0]]; return { s, go: [['p0', { type: 'debtCollector', cardId: s.players[0].hand[0], targetId: 'p1' }], 60, ['p1', { type: 'respond', action: 'pay', cardIds: ids }]], moved: ids, still: [s.players[1].sets[2].cards[0]] }; },
  'put down a property': () => { const s = dress((a, b, { take }) => take((c) => c.kind === 'property' && !c.wild && c.colors[0] === 'red', 1)); const id = s.players[0].hand[0]; return { s, go: [['p0', { type: 'property', cardId: id, color: 'red' }]], moved: [id], still: [], hand: true }; },
  'a spare fills the gap a wild card leaves': () => {
    const s = dress((a, b, { take, set }) => { a.sets = [set('red', 2), set('brown', 1), set('brown', 1)]; a.sets[1].cards.push(...take((c) => c.wild && c.colors !== 'any' && c.colors.includes('brown'), 1)); return []; });
    const [, full, spare] = s.players[0].sets, id = full.cards[1];
    return { s, go: [['p0', { type: 'move', cardId: id, color: cardById(id).colors.find((c) => c !== 'brown') }]], moved: [id, spare.cards[0]], still: [full.cards[0]] };
  },
  'turn a wild card round': () => {
    const s = dress((a, b, { take }) => { a.sets[1].cards.push(...take((c) => c.wild && c.colors !== 'any' && c.colors.includes('green'), 1)); return []; });
    const id = s.players[0].sets[1].cards[1];
    return { s, go: [['p0', { type: 'move', cardId: id }]], moved: [id], still: [], wild: true };
  },
};

function judge(name, log, { moved, still, hand }) {
  const wrong = [];
  let last = null;
  let left = null;
  for (const f of log) {
    for (const id of moved) {
      const seen = f[id] || [];
      if (seen.length > 1) wrong.push(`${id} is in ${seen.length} places at ${f.t}: ${JSON.stringify(seen)}`);
      if (last && !seen.length && last[id]?.length) wrong.push(`${id} vanishes at ${f.t}`);
      if (last && seen.length === 1 && last[id]?.length === 1) {
        const [, x, y, w] = seen[0], [, x0, y0, w0] = last[id][0], dt = Math.max(16, f.t - last.t);
        if (Math.hypot(x - x0, y - y0) > 9 * dt + 45) wrong.push(`${id} jumps from ${x0},${y0} to ${x},${y} at ${f.t}`);
        if (seen[0][0] !== last[id][0][0] && Math.abs(w / w0 - 1) > 0.12 && dt < 40) wrong.push(`${id} changes size from ${w0} to ${w} as it ${seen[0][0] === 'lie' ? 'lands' : 'leaves'}`);
      }
      const start = log[0][id]?.[0];
      if (left === null && start && seen[0] && Math.hypot(seen[0][1] - start[1], seen[0][2] - start[2]) > 6) left = f.t;
    }
    for (const id of still) {
      const [a, b] = [log[0][id]?.[0], f[id]?.[0]];
      if (left === null && a && b && Math.hypot(a[1] - b[1], a[2] - b[2]) > 6) { wrong.push(`${id} makes room at ${f.t}, before anything has gone`); break; }
    }
    last = f;
  }
  if (left === null && !hand) wrong.push('nothing moved');
  const end = log.at(-1);
  moved.forEach((id) => { if (end[id]?.[0]?.[0] !== 'lie') wrong.push(`${id} never lands`); });
  if (wrong.length) fail(`${name}: ${wrong.slice(0, 3).join('; ')}`); else console.log(`ok   ${name}`);
}

async function run(what, eye) {
  const { s, go, ...rest } = PLAYS[what]();
  if (rest.wild) { const to = cardById(rest.moved[0]).colors.find((c) => c !== 'green'); go[0][1].color = to; }
  const game = await seat(browser, URL, { ...EYES[eye], state: s });
  game.page.on('pageerror', (e) => fail(`${what}, ${eye}: ${e.message}`));
  const log = rec(game.page, [...rest.moved, ...rest.still], 5200);
  for (const step of go) { if (typeof step === 'number') await game.page.waitForTimeout(step); else game.play(...step); }
  judge(`${what}, seen by the ${eye}`, await log, rest);
  await game.page.context().close();
}

const jobs = Object.keys(PLAYS).flatMap((what) => Object.keys(EYES).map((eye) => [what, eye]));
// A few at a time: frames have to be drawn on time for this to mean anything.
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) { const job = jobs.shift(); await run(...job).catch((e) => fail(`${job.join(', ')}: ${e.message.split('\n')[0]}`)); } }));
await browser.close();
console.log(process.exitCode ? 'SOME CARDS DO NOT MOVE AS THEY SHOULD' : 'EVERY CARD MOVES IN ONE PIECE');
