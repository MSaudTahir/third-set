// Playing the computer: from the home screen, with the network cut, across a reload, to the end of a
// game, and a computer player in a seat at a real table. Usage: practice-test.mjs [alone] [seat]
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter, toHost, toJoin } from '../lib/enter.mjs';
import { decide } from '../../server/brain.js';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const only = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;
const say = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${ok ? '' : more}`); };

async function open(name, [width, height]) {
  const phone = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: phone, isMobile: phone });
  ctx.setDefaultTimeout(9000);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => say(`${name}: no page errors`, false, e.message));
  await page.goto(URL);
  await enter(page, name);
  return page;
}
const state = (p) => p.evaluate(() => { const s = window.__mdStore.getState(); return { view: s.view, me: s.myPid, connected: s.connected, screen: s.screen, practice: s.practice, bots: s.bots }; });

// Plays my seat with the same brain, by message, until `done`. The computer keeps its own pace.
async function playOn(page, done, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const s = await state(page);
    if (done(s)) return s;
    const msg = s.view && decide(s.view, 'hard');
    if (msg) await page.evaluate((m) => window.__mdSend(m), msg);
    await page.waitForTimeout(msg ? 120 : 250);
  }
  return state(page);
}

async function alone([label, size, count]) {
  const p = await open('Ann', size);
  await toHost(p); await p.click('.vis-seg >> text=Computer');
  await p.screenshot({ path: `${OUT}/practice-home-${label}.png` });
  await p.click(`.rival-row button:text-is("${count}")`);
  await p.click('.rival-row >> text=Hard');
  await p.click('text=Play the computer');
  await p.waitForSelector('.table-scene');
  let s = await state(p);
  say(`${label}: dealt against ${count} at once`, s.practice && s.view.players.length === count + 1 && s.bots.length === count, JSON.stringify(s.bots));
  await p.context().setOffline(true);
  await p.waitForTimeout(2600);
  await p.click('.end-turn');
  await p.click('.end-turn.armed');
  await p.waitForFunction(() => { const { view } = window.__mdStore.getState(); return view.turnNo > 1 && view.players.some((x) => x.id !== view.you && (x.sets.length || x.bank.length)); });
  say(`${label}: the computer plays with no network`, true);
  say(`${label}: nothing says the line is down`, await p.locator('.away-bar').count() === 0 && (await state(p)).connected);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}/practice-${label}.png` });
  await p.context().setOffline(false);
  const before = (await state(p)).view;
  await p.reload();
  await p.waitForSelector('.table-scene');
  s = await state(p);
  say(`${label}: a reload comes back to the same game`, s.practice && s.view.turnNo >= before.turnNo && s.view.players.length === count + 1);
  await p.click('[aria-label=Settings]');
  say(`${label}: no "end game for everyone"`, await p.locator('text=End game for everyone').count() === 0);
  await p.click('text=Leave game');
  await p.locator('.modal-sheet button', { hasText: 'Leave' }).click();
  await p.waitForSelector('.play-tab');
  await p.waitForFunction(() => window.__mdStore.getState().connected);
  const kept = await p.evaluate(() => ['md-practice', 'md-token'].map((k) => localStorage.getItem(k)));
  const { games } = await p.evaluate(() => window.__mdStore.getState().profile);
  say(`${label}: leaving clears the table and counts nothing`, kept.every((x) => x === null) && !games, JSON.stringify([kept, games]));
  // and a real game can still be hosted
  await toHost(p); await p.click('.vis-seg >> text=Code only');
  await p.click('text=Host a game');
  await p.click('.rival-row >> text=Hard');
  await p.click('.rival-row >> text=Easy');
  await p.waitForFunction(() => window.__mdStore.getState().lobby.players.length === 3);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/practice-lobby-${label}.png` });
  await p.locator('.room-row button', { hasText: 'Remove' }).first().click();
  await p.waitForFunction(() => window.__mdStore.getState().lobby.players.length === 2);
  say(`${label}: computer players come and go in the waiting room`, true);
  await p.context().close();
}

// Two people and a computer player, on the server.
async function seat() {
  const [ann, ben] = await Promise.all([open('Ann', [1280, 800]), open('Ben', [390, 780])]);
  await toHost(ann); await ann.click('.vis-seg >> text=Code only');
  await ann.click('text=Host a game');
  await ann.click('.rival-row >> text=Hard');
  await toJoin(ben); await ben.fill('#code-input', await ann.evaluate(() => window.__mdStore.getState().lobby.roomId));
  await ben.click('.join-row button');
  await ann.waitForFunction(() => window.__mdStore.getState().lobby.players.length === 3);
  await ann.click('button:not([disabled]):has-text("Start Game")');
  await Promise.all([ann, ben].map((p) => p.waitForSelector('.table-scene')));
  const played = (s) => s.view?.phase === 'over' || (s.view?.turnNo > 4 && s.view.players.find((x) => s.bots.includes(x.id))?.bank.length + s.view.players.find((x) => s.bots.includes(x.id))?.sets.length > 1);
  const [a, b] = await Promise.all([ann, ben].map((p) => playOn(p, played, 40000)));
  say('seat: a computer player takes its turns at a real table', played(a) && played(b), JSON.stringify([a.view?.turnNo, b.view?.turnNo]));
  say('seat: both see the same table', a.bots.length === 1 && a.bots[0] === b.bots[0]);
}

const parts = [['alone', () => Promise.all([['desktop', [1440, 860], 3], ['phone', [390, 780], 2]].map(alone))], ['seat', seat]];
await Promise.all(parts.filter(([n]) => !only.length || only.includes(n)).map(([n, run]) => run().catch((e) => say(n, false, e.message.split('\n').slice(0, 3).join(' ')))));
await browser.close();
console.log(failed ? `${failed} PROBLEM(S)` : 'THE COMPUTER PLAYS');
process.exit(failed ? 1 : 0);
