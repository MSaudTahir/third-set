// Plays a made-up game to a page without a server: the page's own socket is answered here, with views
// made by the real rules. `rec` then notes, on every frame, where a card is drawn and whether it shows.
import { createGame, reduce } from '../../server/game.js';
import { viewFor } from '../../server/view.js';
import { cardById } from '../../shared/cards.js';

export const NAMES = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve'];
const ids = Array.from({ length: 106 }, (_, i) => `c${i}`);

// `dress(p, take)` lays out each player's cards; `take(test, n)` hands out cards nobody has yet.
export function table(n, dress, { pack = 'lantern-row' } = {}) {
  const state = createGame(NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name })), 7, undefined, pack);
  const used = new Set();
  const take = (test, count = 1) => { const got = ids.filter((id) => !used.has(id) && test(cardById(id))).slice(0, count); got.forEach((id) => used.add(id)); return got; };
  const set = (color, count) => ({ color, cards: take((c) => c.kind === 'property' && !c.wild && c.colors[0] === color, count), house: null, hotel: null });
  const action = (name) => take((c) => c.action === name)[0];
  state.players.forEach((p) => { p.hand = []; p.bank = []; p.sets = []; });
  dress(state.players, { take, set, action, cash: (count) => take((c) => c.kind === 'money', count) });
  state.players.forEach((p) => { while (p.hand.length < 5) p.hand.push(...take((c) => c.kind === 'money' || c.kind === 'property')); });
  state.discard = take((c) => c.kind === 'money', 1);
  state.deck = ids.filter((id) => !used.has(id));
  state.events = [];
  state.turnNo = 4;
  return state;
}

export async function seat(browser, url, { size, phone = false, you = null, screens = you ? 0 : 1, state, calm = false }) {
  const context = await browser.newContext({ viewport: size, hasTouch: phone, isMobile: phone, reducedMotion: calm ? 'reduce' : 'no-preference' });
  await context.addInitScript(([key]) => { localStorage.setItem(key, 'ROOM'); }, [you ? 'md-token' : 'md-screen']);
  const page = await context.newPage();
  let line;
  let now = state;
  const show = () => {
    line.send(JSON.stringify({ type: 'view', screens, view: viewFor(now, you), connected: Object.fromEntries(now.players.map((p) => [p.id, true])), icons: {}, bots: [], hostId: 'p0', roomId: 'ROOM', idle: null }));
    now = { ...now, events: [] };
  };
  await page.routeWebSocket(/\/ws$/, (ws) => {
    line = ws;
    ws.onMessage((raw) => {
      if (raw === 'ping') { ws.send('pong'); return; }
      if (['reconnect', 'watch'].includes(JSON.parse(raw).type)) { ws.send(JSON.stringify(you ? { type: 'joined', token: 'ROOM', pid: you, roomId: 'ROOM' } : { type: 'watching', roomId: 'ROOM' })); show(); }
    });
  });
  await page.goto(url);
  await page.waitForSelector(you ? '.hand-dock' : '.seat-plate');
  await page.waitForTimeout(500);
  return {
    page,
    get state() { return now; },
    play(pid, msg) { now = reduce(now, pid, msg); show(); },
  };
}

// Notes where each of these cards is seen on every frame, for `ms`.
export const rec = (page, cards, ms) => page.evaluate(([watch, length]) => new Promise((done) => {
  const log = [];
  const began = performance.now();
  const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2), Math.round(r.width)]; };
  const shown = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (+getComputedStyle(e).opacity < 0.05) return false; return getComputedStyle(el).visibility !== 'hidden'; };
  const look = () => {
    const t = Math.round(performance.now() - began);
    const frame = { t };
    for (const id of watch) {
      const seen = [...document.querySelectorAll(`[data-card-id="${id}"]`)].filter((el) => !el.closest('#flight-stencils, .pay-tray') && el.offsetWidth);
      frame[id] = seen.filter(shown).map((el) => [el.closest('#flight-layer') ? 'fly' : 'lie', ...box(el)]);
    }
    log.push(frame);
    if (t < length) requestAnimationFrame(look); else done(log);
  };
  look();
}), [cards, ms]);
