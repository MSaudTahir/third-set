// The table on a screen of its own: a TV or tablet shows it to everyone, and each phone holds only its
// hand. One screen and three phones at one table, for each kind of screen.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';

const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath() });
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${more}`}`); if (!ok) process.exitCode = 1; };

async function run(kind, w, h) {
  const say = (what, ok, more) => check(`${kind}: ${what}`, ok, more);
  const open = async (path, size, phone) => {
    const c = await browser.newContext({ viewport: size, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
    c.setDefaultTimeout(9000);
    const p = await c.newPage();
    p.on('pageerror', (e) => say('no page errors', false, e.message));
    await p.goto(URL + path);
    return p;
  };
  const store = (p, fn) => p.evaluate(`(${fn})(window.__mdStore.getState())`);
  const until = (p, fn) => p.waitForFunction(`(${fn})(window.__mdStore.getState())`);
  const shot = (p, name) => p.screenshot({ path: `${OUT}/shared-${kind}-${name}.png` });
  const send = (p, msg) => p.evaluate((m) => window.__mdSend(m), msg);
  const has = (p, css) => p.locator(css).count().then((n) => n > 0);
  // Everything matching is inside the window, and none of it is cut short.
  const fits = (p, css) => p.evaluate((q) => [...document.querySelectorAll(q)].filter((el) => { const r = el.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).map((el) => el.className || el.tagName).join(', '), css);

  const tv = await open('/?table', { width: w, height: h }, false);
  await tv.waitForSelector('.tv-lobby .qr');
  const code = await store(tv, (s) => s.lobby.roomId);
  await tv.waitForTimeout(500);
  say('it opens a table without asking for a name', !(await has(tv, '.name-dialog')) && !tv.url().includes('table'));
  await shot(tv, 'lobby-empty');

  const phones = [];
  for (const [i, name] of ['Ann', 'Ben', 'Cat'].entries()) {
    const p = await open('', kind === 'tv' || i ? { width: 390, height: 780 } : { width: 780, height: 360 }, true);
    await enter(p, name);
    await p.goto(`${URL}/?join=${code}`);
    await until(p, (s) => s.lobby);
    phones.push(p);
  }
  const [ann, ben, cat] = phones;
  await until(tv, (s) => s.lobby.players.length === 3);
  await tv.waitForTimeout(500);
  await shot(tv, 'lobby');
  say('the waiting room fits the screen', !(await fits(tv, '.tv-lobby > .glass, .tv-lobby li, .tv-lobby .qr, .tv-lobby p')), await fits(tv, '.tv-lobby > .glass, .tv-lobby li, .tv-lobby .qr, .tv-lobby p'));
  say('the first to join hosts', await store(ann, (s) => s.lobby.hostId === s.myPid));
  await shot(ann, 'phone-lobby');

  await ann.click('text=Start Game');
  await tv.waitForSelector('.seat-plate');
  await Promise.all(phones.map((p) => p.waitForSelector('.hand-slot')));
  await tv.waitForTimeout(700);
  await shot(tv, 'deal');
  await tv.waitForTimeout(3200);
  say('everybody has a named mat', await tv.locator('.seat-plate').count() === 3 && !(await fits(tv, '.seat-zone')));
  say('nobody\'s hand is on it', await store(tv, (s) => s.view.you === null && s.view.players.every((p) => p.hand === undefined)) && !(await has(tv, '.hand-dock')));
  say('the phones hold only the hand', !(await has(ann, '.table-scene')) && !(await has(cat, '.table-scene')));
  const card = (p) => p.evaluate(() => document.querySelector('.hand-slot .card').offsetWidth);
  say('with bigger cards on a phone', await card(cat) > 160, `${await card(cat)}px`);
  say('and all of it fits', !(await fits(ann, '.room-bank, .hand-room .btn, .action-dock')) && !(await fits(cat, '.room-bank, .hand-room .btn, .action-dock')));
  await shot(ann, 'phone'); await shot(cat, 'phone-waiting');

  // A card dragged to the bank on the phone turns up on the screen.
  const money = await store(ann, (s) => s.view.players.find((p) => p.id === s.myPid).hand.find((id) => window.__mdCardById(id).kind !== 'property'));
  const spot = await ann.evaluate((id) => {
    const slot = document.querySelector(`.hand-slot [data-card-id="${id}"]`)?.getBoundingClientRect(), bank = document.querySelector('.room-bank').getBoundingClientRect();
    return slot && { x: slot.left + slot.width / 2, y: slot.top + 40, bx: bank.left + bank.width / 2, by: bank.top + bank.height / 2 };
  }, money);
  if (spot && spot.x > 0 && spot.x < 780) {
    const top = await ann.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.hand-slot')?.querySelector('[data-card-id]').dataset.cardId, spot);
    const before = await store(ann, (s) => s.view.players.find((p) => p.id === s.myPid).bank.length);
    await ann.mouse.move(spot.x, spot.y); await ann.mouse.down();
    await ann.mouse.move(spot.x, spot.y - 60, { steps: 4 }); await ann.mouse.move(spot.bx, spot.by, { steps: 6 });
    await shot(ann, 'phone-drag');
    await ann.mouse.up();
    if (await ann.evaluate((id) => window.__mdCardById(id).kind, top) === 'property') console.log(`--   ${kind}: a property lay on top, so dragging to the bank was skipped`);
    else {
      await ann.waitForTimeout(300);
      if (await has(ann, '.action-bar .btn:has-text("Bank")')) await ann.click('.action-bar .btn:has-text("Bank")');
      await until(tv, `(s) => s.view.players.some((p) => p.name === 'Ann' && p.bank.length === ${before + 1})`);
      say('a card dragged to the bank turns up on the screen', true);
    }
  }
  await ann.evaluate(() => window.__mdStore.getState().setTargeting(null));

  // A few turns with whatever they hold, to put something on the table.
  let owed = false;
  for (let turn = 0; turn < 9; turn++) {
    const who = await store(tv, (s) => s.view.players.find((p) => p.id === s.view.turn).name);
    const p = phones[['Ann', 'Ben', 'Cat'].indexOf(who)];
    for (let play = 0; play < 3; play++) {
      const msg = await p.evaluate(() => {
        const { view } = window.__mdStore.getState(), me = view.players.find((x) => x.id === view.you);
        if (view.pending || view.turn !== view.you || !view.playsLeft) return null;
        const cards = me.hand.map((id) => ({ ...window.__mdCardById(id), id }));
        const own = (c) => me.sets.some((s) => s.color === c);
        const prop = cards.find((c) => c.kind === 'property');
        if (prop) return { type: 'property', cardId: prop.id, color: prop.colors === 'any' ? 'red' : prop.colors[0] };
        const rent = cards.find((c) => c.kind === 'rent' && c.colors !== 'any' && c.colors.some(own));
        if (rent && view.turnNo > 3) return { type: 'rent', cardId: rent.id, color: rent.colors.find(own), doubleIds: [] };
        const rest = cards.find((c) => c.kind === 'money') || (view.turnNo > 3 && cards[0]);
        return rest ? { type: 'bank', cardId: rest.id } : null;
      });
      if (!msg) break;
      await send(p, msg);
      await p.waitForTimeout(260);
      if (msg.type === 'rent') {
        await tv.waitForTimeout(700); await shot(tv, 'rent');
        for (const q of phones.filter((x) => x !== p)) {
          if (await has(q, '.pay-tray')) { if (!owed) await shot(q, 'phone-pay'); owed = true; }
          for (let go = 0; go < 6 && await has(q, '.action-bar .btn:has-text("Pay"):not(:disabled)'); go++) { await q.click('.action-bar .btn:has-text("Pay")').catch(() => {}); await q.waitForTimeout(450); }
        }
        await tv.waitForFunction(() => !window.__mdStore.getState().view.pending);
        await tv.waitForTimeout(500);
        await shot(tv, 'paid');
      }
    }
    await p.evaluate(() => {
      const { view } = window.__mdStore.getState(), me = view.players.find((x) => x.id === view.you);
      if (me.hand.length > 7) window.__mdSend({ type: 'discard', cardIds: me.hand.slice(0, me.hand.length - 7) });
    });
    await p.waitForTimeout(150);
    if (await store(p, (s) => s.view.turn === s.view.you)) await send(p, { type: 'endTurn' });
    await until(tv, `(s) => s.view.players.find((p) => p.id === s.view.turn).name !== '${who}'`);
    if (!turn) { await tv.waitForTimeout(900); await shot(tv, 'turn'); }
  }
  if (!owed) console.log(`--   ${kind}: nobody drew a rent to charge this time`);
  await tv.waitForTimeout(3000);
  await shot(tv, 'table');
  say('later on it still fits', !(await fits(tv, '.seat-zone, .seat-plate, .tv-game .felt-stack, .tv-game .pile')));
  const small = await tv.evaluate(() => Math.min(...[...document.querySelectorAll('.seat-plate strong')].map((el) => parseFloat(getComputedStyle(el).fontSize) * document.querySelector('.table-plane').dataset.scale)));
  say('names can be read across a room', small >= Math.max(14, w / 100), `${small}px`);

  // Something to choose on the table brings it to the phone, with only the people it is about.
  const now = phones[['Ann', 'Ben', 'Cat'].indexOf(await store(tv, (s) => s.view.players.find((p) => p.id === s.view.turn).name))];
  const aim = (t) => now.evaluate((x) => { const s = window.__mdStore.getState(); s.setTargeting({ ...x, cardId: s.view.players.find((p) => p.id === s.view.you).hand[0], prompt: 'Choose' }); }, t);
  await aim({ kind: 'playerTarget' });
  await now.waitForSelector('.seat-plate.targetable');
  await now.waitForTimeout(400);
  await shot(now, 'phone-who');
  say('choosing a player brings the others\' mats', await now.locator('.seat-plate.targetable').count() === 2);
  await aim({ kind: 'forcedMine' });
  await now.waitForTimeout(400);
  await shot(now, 'phone-mine');
  say('choosing your own card brings only yours', await now.locator('.seat-zone').count() === 1 && await has(now, '.c3.targetable'));
  await now.click('.action-bar .btn:has-text("Cancel")');
  await now.waitForSelector('.hand-room');
  say('and then the table goes again', !(await has(now, '.table-scene')));
  await now.click('text=Show the table here');
  await now.waitForSelector('.table-scene');
  say('a phone can have the table as well', true);

  await tv.reload();
  await tv.waitForSelector('.seat-plate');
  say('the screen comes back after a reload', await store(tv, (s) => s.view.you === null));
  await tv.mouse.move(200, 200); await tv.mouse.move(240, 220);
  await tv.waitForTimeout(400);
  await shot(tv, 'tools');
  await tv.click('[aria-label="Stop showing the table"]');
  await tv.click('.modal-sheet .btn:has-text("Stop")');
  await tv.waitForSelector('.home-screen');
  await ben.waitForSelector('.table-scene');
  say('without it the phones show the table again', true);
  await ben.click('[aria-label="Settings"]');
  await ben.click('text=Table on a TV');
  await ben.waitForSelector('.invite .qr');
  await ben.waitForTimeout(400);
  await shot(ben, 'phone-cast');
  const link = await ben.locator('.invite-link').innerText();
  await tv.click('.name-dialog .tv-btn'); // its first visit home: it may skip saying who it is
  await tv.waitForSelector('.table-sheet');
  await tv.waitForTimeout(300);
  await shot(tv, 'home-sheet');
  await tv.keyboard.press('Escape');
  await tv.goto(link.startsWith('http') ? link : `${URL.split('://')[0]}://${link}`);
  await tv.waitForSelector('.seat-plate');
  await ben.waitForSelector('.hand-room');
  await ben.waitForSelector('.invite', { state: 'detached' });
  say('and a link in the middle of a game puts it back', true);

  await ann.evaluate(() => window.__mdStore.getState().setWinInfo({ name: 'Ann' }));
  await tv.evaluate(() => window.__mdStore.getState().setWinInfo({ name: 'Ann' }));
  await tv.waitForSelector('.win-overlay');
  await tv.waitForTimeout(900);
  await shot(tv, 'win');
  say('it has no buttons only a player can use', !(await has(tv, '.win-overlay button')));
  await Promise.all([tv, ...phones].map((p) => p.context().close()));
}

const only = process.argv[2];
const sizes = [['tv', 1920, 1080], ['tablet', 768, 1024]].filter(([k]) => !only || k === only);
const done = await Promise.allSettled(sizes.map((s) => run(...s)));
done.forEach((d, i) => { if (d.status === 'rejected') check(`${sizes[i][0]}: finished`, false, d.reason.message.split('\n').slice(0, 4).join(' ')); });
await browser.close();
console.log(process.exitCode ? 'SOMETHING IS WRONG WITH THE SHARED SCREEN' : 'THE SHARED SCREEN WORKS');
