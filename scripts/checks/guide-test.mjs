// The guided first game followed hint by hint, playing from a keyboard, taking a card back, the game
// speed, and one message at a time when somebody plays a card on you.
// Usage: guide-test.mjs [guided] [keys] [messages]
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter, tapCard, toHost, toJoin } from '../lib/enter.mjs';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const only = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;
const say = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${ok ? '' : more}`); };

async function open(name, [width, height], prefs = {}) {
  const phone = Math.min(width, height) < 600;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: phone, isMobile: phone });
  ctx.setDefaultTimeout(9000);
  await ctx.addInitScript((p) => { for (const [k, v] of Object.entries(p)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, prefs);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => say(`${name}: no page errors`, false, e.message));
  await page.goto(URL);
  await enter(page, name);
  return page;
}
const state = (p) => p.evaluate(() => { const s = window.__mdStore.getState(); return { view: s.view, targeting: s.targeting, guided: s.guided }; });
const mine = (v) => v.players.find((x) => x.id === v.you);

// Notes whenever two messages are up at once, or one covers another.
const watch = (p) => p.evaluate(() => {
  window.__clash = new Set(); window.__said = new Set();
  const seen = (el) => el && Number(getComputedStyle(el).opacity) > 0.15 && el.getClientRects().length;
  (function look() {
    const up = ['.stage-caption', '.turn-banner', '.table-bubble', '.coach p', '.hand-hint'].filter((css) => [...document.querySelectorAll(css)].some(seen));
    const beside = up.join() === '.turn-banner,.hand-hint'; // you were quicker than the banner
    // Fading from one to the next is fine.
    const key = up.length > 1 && !beside ? up.join(' + ') : '';
    if (key !== window.__pair) { window.__pair = key; window.__from = performance.now(); }
    if (key && performance.now() - window.__from > 200) window.__clash.add(key);
    document.querySelectorAll('.stage-caption, .table-bubble, .turn-banner').forEach((el) => window.__said.add(el.innerText.replace(/\s+/g, ' ')));
    requestAnimationFrame(look);
  }());
});
const clashes = (p) => p.evaluate(() => [...window.__clash]);

// Does only what the screen lights up, never what the store knows, except to see who is asked.
async function guided([label, size]) {
  const p = await open('Ann', size, { 'md-speed': 'fast' });
  await p.screenshot({ path: `${OUT}/guide-home-${label}.png` });
  await p.click('.help-btn'); await p.click('.learn-btn');
  await p.waitForSelector('.coach p');
  await watch(p);
  const hints = [];
  let shots = 0;
  const until = Date.now() + 100000;
  let was = '', since = Date.now();
  while (Date.now() < until) {
    const { view, targeting } = await state(p);
    if (view.phase === 'over') break;
    const here = JSON.stringify([view.turnNo, view.playsLeft, targeting?.kind, view.pending?.type, mine(view).hand.length]);
    if (here !== was) { was = here; since = Date.now(); } else if (Date.now() - since > 12000) { await p.screenshot({ path: `${OUT}/guide-stuck-${label}.png` }); say(`${label}: stuck at ${here}`, false, await p.evaluate(() => document.querySelector('.hand-dock').innerText)); break; }
    const text = await p.evaluate(() => document.querySelector('.coach p')?.innerText || null);
    if (text && hints.at(-1) !== text) { hints.push(text); if (/owe|Charge|house|Finish/i.test(text) && shots < 6) { await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/guide-${label}-${shots++}.png` }); } }
    if (!text && (!targeting || targeting.kind === 'pay')) { await p.waitForTimeout(80); continue; } // it speaks once the last card has landed
    const top = { position: { x: 20, y: 5 } }; // where a card isn't covered by the next one
    const tap = async (css, more) => { const el = p.locator(css).first(); if (!await el.count()) return false; await el.click({ timeout: 1500, ...more }).catch(() => {}); return true; };
    if (targeting?.kind === 'discard') { for (const id of mine(view).hand.slice(0, targeting.need - targeting.selected.length)) await tapCard(p, `.hand-slot [data-card-id="${id}"]`); await tap('.ab-body .btn:not(:disabled)'); }
    else if (targeting?.kind === 'pay') await tap(text && /to stop it/.test(text) ? '.ab-body .btn.danger' : '.ab-body .btn.fixed:not(:disabled)');
    else if (targeting) await tap('.pick-tile.hinted') || await tap('.pick-tile') || await tap('.table-scene.choosing .c3.targetable.hinted', top) || await tap('.table-scene.choosing .targetable', top) || await tap('.ab-body .btn:not(.ghost, .double, .danger):not(:disabled)');
    else if (text && /to stop it/.test(text)) await tap('.ab-body .btn.danger');
    else if (await p.locator('.action-dock.asking').count()) await tap('.ab-body .btn.fixed:not(:disabled)');
    else if (await p.locator('.end-turn.hinted, .end-turn.armed').count()) await tap('.end-turn');
    else if (text && /then Bank/.test(text)) { await tapCard(p, '.hand-slot.hinted .card'); await tap('.ab-body .btn:text("Bank")'); await tap('.ab-body .btn:not(.ghost):text("Bank")'); }
    else if (await p.locator('.hand-slot.armed').count()) await tapCard(p, '.hand-slot.armed .card');
    else if (await p.locator('.hand-slot.hinted').count()) { await tapCard(p, '.hand-slot.hinted .card'); await p.waitForTimeout(60); await tapCard(p, '.hand-slot.armed .card'); }
    await p.waitForTimeout(150);
  }
  const { view } = await state(p);
  say(`${label}: following the hints finishes the game`, view.phase === 'over', JSON.stringify(hints.slice(-3)));
  say(`${label}: hints for properties, banking, rent and paying`, [/Finish 2 sets/, /bank/i, /Charge rent/, /You owe/].every((r) => hints.some((h) => r.test(h))), JSON.stringify(hints));
  say(`${label}: one message at a time`, (await clashes(p)).length === 0, (await clashes(p)).join(' | '));
  if (view.phase !== 'over') return;
  await p.waitForSelector('.win-overlay');
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/guide-win-${label}.png` });
  await p.click('.win-next >> text=Home');
  await p.waitForSelector('.play-tab');
  say(`${label}: it is offered to newcomers only`, await p.locator('.help-btn.new').count() === 0);
  if (label === 'desk') console.log(hints.map((h) => `       ${h}`).join('\n'));
  await p.context().close();
}

async function keys() {
  const p = await open('Ann', [1280, 800]);
  await toHost(p); await p.click('.vis-seg >> text=Computer');
  await p.click('text=Play the computer');
  await p.waitForSelector('.table-scene');
  await p.waitForTimeout(3200);
  const press = async (k, ms = 120) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  const focus = () => p.evaluate(() => document.activeElement.className);
  const goTo = async (id) => { for (let i = 0; i < 12; i++) { if (await p.evaluate(() => document.activeElement.closest('.hand-slot')?.querySelector('[data-card-id]').dataset.cardId) === id) return; await press('ArrowRight', 40); } };
  const cardOf = async (test) => p.evaluate(`(() => { const v = window.__mdStore.getState().view; return v.players.find((x) => x.id === v.you).hand.find((id) => { const c = window.__mdCardById(id); return ${test}; }); })()`);

  await press('ArrowRight');
  say('keys: an arrow goes to the hand', /hand-slot/.test(await focus()), await focus());
  await p.screenshot({ path: `${OUT}/keys-hand.png` });
  // Bank whatever isn't property, then take it back.
  const before = mine((await state(p)).view);
  const spare = await cardOf('c.kind !== "property"');
  await goTo(spare);
  await press('b', 400);
  if ((await state(p)).targeting) await press('Enter');
  await p.waitForTimeout(900);
  const banked = (await state(p)).view;
  say('keys: B banks the card', mine(banked).bank.includes(spare) && banked.playsLeft === 2);
  await p.screenshot({ path: `${OUT}/undo.png` });
  say('undo: offered next to sorting', await p.locator('.undo-btn').isVisible());
  await press('u', 900);
  const back = (await state(p)).view;
  say('undo: the card and the play come back', mine(back).hand.length === before.hand.length && !mine(back).bank.length && back.playsLeft === 3 && !await p.locator('.undo-btn').count());
  // A property, by pressing Enter twice.
  const street = await cardOf('c.kind === "property" && !c.wild');
  if (street) {
    await goTo(street);
    await press('Enter'); await press('Enter', 900);
    say('keys: Enter twice plays a card', mine((await state(p)).view).sets.some((s) => s.cards.includes(street)));
    await p.click('.undo-btn');
    await p.waitForTimeout(900);
    say('undo: a placed card too, with the button', !mine((await state(p)).view).sets.length);
  }
  const wild = await cardOf('c.kind === "property" && Array.isArray(c.colors) && c.colors.length === 2');
  if (wild) {
    await goTo(wild);
    await press('Enter'); await press('Enter', 400);
    say('keys: choosing a colour takes the focus', /pick-tile/.test(await focus()), await focus());
    await press('Escape', 300);
    say('keys: Escape calls it off', !(await state(p)).targeting);
  }
  await press('ArrowRight');
  await press('v', 500);
  say('keys: V shows the card', await p.locator('.card-viewer').count() === 1);
  await press('Escape');
  await p.waitForSelector('.card-viewer', { state: 'detached' });
  await press('e'); await press('e', 600);
  say('keys: E twice ends the turn', (await state(p)).view.turnNo > 1);

  // Twice as fast takes about half as long to show a card.
  await p.click('[aria-label=Settings]');
  await p.click('.menu-pop >> text=Fast');
  await p.screenshot({ path: `${OUT}/speed-menu.png` });
  say('speed: kept in this browser', await p.evaluate(() => localStorage.getItem('md-speed')) === 'fast');
  await p.context().close();
}

// Rent and debts between three people. The table is watched for two things being said at once.
async function messages([label, size]) {
  const [ann, ben, cat] = await Promise.all([open('Ann', size), open('Ben', size), open('Cat', size)]);
  await toHost(ann); await ann.click('.vis-seg >> text=Code only');
  await ann.click('text=Host a game');
  const code = await ann.waitForFunction(() => window.__mdStore.getState().lobby?.roomId).then((h) => h.jsonValue());
  for (const p of [ben, cat]) { await toJoin(p); await p.fill('#code-input', code); await p.click('.join-row button'); }
  await ann.waitForFunction(() => window.__mdStore.getState().lobby.players.length === 3);
  await ann.click('button:not([disabled]):has-text("Start Game")');
  const all = [ann, ben, cat];
  await Promise.all(all.map((p) => p.waitForSelector('.table-scene')));
  await Promise.all(all.map(watch));
  await ann.waitForTimeout(3000);
  const { decide } = await import('../../server/brain.js');
  let owed = 0, waited = 0;
  const until = Date.now() + 75000;
  while (Date.now() < until && (owed < 2 || waited < 2)) {
    for (const p of all) {
      const { view } = await state(p);
      if (view.phase !== 'playing') { owed = waited = 9; break; }
      const msg = decide(view, 'easy');
      if (!msg) continue;
      if (view.pending) { // leave it up long enough to be read
        const owes = view.pending.amount && view.pending.targets[view.you];
        await p.waitForTimeout(500);
        if (owes && owed < 3) await p.screenshot({ path: `${OUT}/owed-${label}-${owed++}.png` });
        await p.waitForTimeout(1500);
        const other = all.find((q) => q !== p);
        if (owes && waited < 3) await other.screenshot({ path: `${OUT}/waiting-${label}-${waited++}.png` });
      }
      await p.evaluate((m) => window.__mdSend(m), msg);
      await p.waitForTimeout(view.pending || msg.type === 'endTurn' ? 1200 : 700);
      break;
    }
  }
  const said = (await Promise.all(all.map((p) => p.evaluate(() => [...window.__said])))).flat();
  say(`${label}: what you owe is on the big message`, said.some((t) => /^You owe \S+ \w+ played /.test(t)), JSON.stringify(said));
  say(`${label}: the others are told who is awaited`, said.some((t) => /waiting on/.test(t)), JSON.stringify(said));
  const both = (await Promise.all(all.map(clashes))).flat();
  say(`${label}: one message at a time`, !both.length, [...new Set(both)].join(' | '));
  await Promise.all(all.map((p) => p.context().close()));
}

const parts = [
  ['guided', () => Promise.all([['desk', [1280, 800]], ['phone', [390, 780]]].map(guided))],
  ['keys', keys],
  ['messages', () => messages(['phone', [390, 780]])],
];
await Promise.all(parts.filter(([n]) => !only.length || only.includes(n)).map(([n, run]) => run().catch((e) => say(n, false, e.message.split('\n').slice(0, 3).join(' ')))));
await browser.close();
console.log(failed ? `${failed} PROBLEM(S)` : 'THE GUIDE, THE KEYS AND THE MESSAGES WORK');
process.exit(failed ? 1 : 0);
