// Card flights. Before a new game view is applied we note where every visible card and zone is on
// screen; after React commits the view we read the server's events, work out where each moved card
// came from and went to, and fly a clone between the two in a fixed overlay while the real card
// stays hidden. A card played from a hand stops large in the middle of the table on the way, so
// everybody sees what was played. Only projected screen positions are used, so this does not care
// how the table is laid out.
import { ACTION_NAMES, COLORS, cardById, money } from '../packs/active.js';
import { play as sound } from '../ui/sound.js';
import { paced } from '../ui/speed.js';
import { beam, bump, coins, confetti, curve, ring, settleIn, shake } from './effects.js';

const ASPECT = 116 / 163; // a real card's width / height
const OUT = 'cubic-bezier(0.2, 0.85, 0.3, 1)';
const IN_OUT = 'cubic-bezier(0.55, 0, 0.2, 1)';
const GLIDE_MS = 420;

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- where things are ---------- */

// A two-colour property reads upright for the colour it is played as: the second one is upside down.
export function turnFor(id, color) {
  const { wild, colors } = cardById(id);
  return wild && Array.isArray(colors) && colors[1] === color ? 180 : 0;
}

// A spot is a card-shaped place on screen: its centre, true width, and how far it is turned.
function angleOf(el) {
  const slot = el.closest('.hand-slot');
  if (slot) return parseFloat(slot.style.transform.match(/rotate\((-?[\d.]+)deg/)?.[1]) || 0;
  const deg = parseFloat(el.dataset.turn) || 0;
  return ((deg + 540) % 360) - 180;
}

function cardSpot(el) {
  const r = el.getBoundingClientRect();
  const a = angleOf(el);
  const rad = (a * Math.PI) / 180;
  // The rectangle is the box around a turned card; this undoes the turn to get its real width.
  const w = r.width / (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad)) / ASPECT);
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w, a, turn: turnFor(el.dataset.cardId, el.closest('.felt-stack')?.dataset.color) };
}

function anchorSpot(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.min(r.width, r.height * ASPECT), a: 0 };
}

// Cards still in the air, by id: the clone, the real card it stands for, and where it will land.
const aloft = new Map();

// Where a clone is at this moment, wherever along its way.
function cloneSpot(node) {
  const m = new DOMMatrix(getComputedStyle(node).transform);
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: node.offsetWidth * Math.hypot(m.a, m.b), a: (Math.atan2(m.b, m.a) * 180) / Math.PI };
}

function collect() {
  const cards = new Map();
  document.querySelectorAll('[data-card-id]').forEach((el) => {
    if (cards.has(el.dataset.cardId) || el.closest('#flight-stencils, #flight-layer, .card-viewer')) return;
    const spot = cardSpot(el);
    if (spot.w >= 4) cards.set(el.dataset.cardId, { el, spot });
  });
  const anchors = new Map();
  document.querySelectorAll('[data-anchor]').forEach((el) => {
    if (!anchors.has(el.dataset.anchor)) anchors.set(el.dataset.anchor, anchorSpot(el));
  });
  return { cards, anchors };
}

let prev = { cards: new Map(), anchors: new Map() };
let prevZones = new Map();
let dropped = null; // the card you just let go of over the table, and where

export function rememberDrop(id, x, y, w, turn = 0, a = -3) { dropped = { id, at: performance.now(), spot: { x, y, w, a, turn } }; }
// Where a card is right now, for something that wants to pick it up from there.
export function whereIs(id) {
  if (dropped?.id === id && performance.now() - dropped.at < 400) return dropped.spot;
  return collect().cards.get(id)?.spot || null;
}

export function snapshot() {
  prev = collect();
  // A card on its way is where it is seen, not where it will be.
  aloft.forEach(({ node }, id) => { const card = prev.cards.get(id); prev.cards.set(id, { el: card?.el, spot: { ...cloneSpot(node), turn: card?.spot.turn || 0 } }); });
  prevZones = readZones();
  stopGlides(); // positions are noted, so the next layout can be measured at rest
}

/* ---------- gliding: the table making room ---------- */

let glides = [];
let heldUntil = 0; // nothing makes room before this, whatever else happens meanwhile
export const isGliding = () => glides.length > 0;
function stopGlides() { glides.forEach((g) => g.cancel()); glides = []; }

// Every mat, the stacks on it and the cards in them, each measured from what it lies on, as seen at
// this moment. A stack is known by its cards, because its place in the row changes.
function readZones() {
  const zones = new Map();
  const plane = document.querySelector('.table-plane');
  if (!plane) return zones;
  plane.querySelectorAll('[data-glide]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const s = r.width / (el.offsetWidth || 1) || Number(plane.dataset.scale);
    const parts = [...el.querySelectorAll('[data-part]')].map((part) => {
      const q = part.getBoundingClientRect();
      const cards = new Map([...part.querySelectorAll('[data-card-id]')].map((c) => { const k = c.getBoundingClientRect(); return [c.dataset.cardId, { el: c, x: (k.left - q.left) / s, y: (k.top - q.top) / s }]; }));
      return { el: part, name: part.dataset.part, cards, x: (q.left - r.left) / s, y: (q.top - r.top) / s, tag: part.querySelector('.felt-tag') };
    });
    zones.set(el.dataset.glide, { el, x: r.left, y: r.top, s: Number(plane.dataset.scale) || s, parts });
  });
  return zones;
}

// `hold` keeps it where it was until the card it makes way for has gone.
function glide(el, dx, dy, k, hold) {
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(k - 1) < 0.01) return;
  const base = el.style.transform || '';
  dx -= (el.offsetWidth * (1 - k)) / 2; // it grows from its middle, but was measured from its corner
  dy -= (el.offsetHeight * (1 - k)) / 2;
  const anim = el.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(${k}) ${base}` }, { transform: `translate(0px, 0px) scale(1) ${base}` }],
    { duration: GLIDE_MS, easing: OUT, delay: hold, fill: 'backwards' },
  );
  glides.push(anim);
  anim.onfinish = () => { glides = glides.filter((g) => g !== anim); };
}

function runGlides(zones, hold) {
  for (const [key, now] of zones) {
    const was = prevZones.get(key);
    if (!was) continue;
    glide(now.el, (was.x - now.x) / now.s, (was.y - now.y) / now.s, was.s / now.s, hold);
    for (const part of now.parts) {
      const old = was.parts.find((p) => (part.name === 'bank' ? p.name === 'bank' : p.name !== 'bank' && [...part.cards.keys()].some((id) => p.cards.has(id))));
      if (!old) continue;
      glide(part.el, old.x - part.x, old.y - part.y, 1, hold);
      for (const [id, card] of part.cards) { const c = old.cards.get(id); if (c && !aloft.has(id)) glide(card.el, c.x - card.x, c.y - card.y, 1, hold); }
      // A count is not given before the card it counts has come or gone.
      if (hold > 60 && part.cards.size !== old.cards.size) mute(part.tag, hold);
    }
  }
}
const mute = (el, ms) => el?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.999 }, { opacity: 1 }], { duration: Math.max(1, ms) });

/* ---------- the clones ---------- */

export function layer() {
  let el = document.getElementById('flight-layer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'flight-layer';
    document.body.appendChild(el);
  }
  return el;
}

let timers = new Set();
export function later(fn, ms) {
  const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
  timers.add(t);
}

// Leaving the game: nothing may keep flying over the next screen.
export function clearFlights() {
  timers.forEach(clearTimeout);
  timers = new Set();
  aloft.clear();
  heldUntil = 0;
  stopGlides();
  stageFreeAt = 0;
  landedAt = 0;
  document.getElementById('flight-layer')?.replaceChildren();
}

function div(className, text) {
  const el = document.createElement('div');
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

// A clone with a face, a back, or both (when it turns over on the way).
function cloneCard(id, { back = false } = {}) {
  const node = div('flying-card');
  const turner = div('flying-turn');
  node.appendChild(turner);
  const stencil = id && document.querySelector(`#flight-stencils [data-card-id="${id}"]`);
  if (stencil) turner.appendChild(stencil.cloneNode(true)).classList.add('flying-face');
  if (back || !stencil) {
    const b = div('flying-back');
    if (!stencil) b.style.transform = 'none';
    turner.appendChild(b);
  }
  return { id, node, turner, flips: !!stencil && back };
}

const at = (spot, w) => `translate(${spot.x - w / 2}px, ${spot.y - w / ASPECT / 2}px) scale(${Math.max(0.05, spot.w / w)}) rotate(${spot.a}deg)`;

// Puts a clone on the layer, moves it through `frames`, and shows the real card when it lands.
function launch({ id, node, turner, flips }, w, frames, { dst, duration, delay, hideEl, hidden, turnMs, turnAt = 0, spin, settles = true }) {
  if (id) landedAt = Math.max(landedAt, performance.now() + delay + duration);
  const flight = { node, hides: [], dst, ends: performance.now() + delay + duration };
  if (id) { ground(id); aloft.set(id, flight); }
  node.style.width = `${w}px`;
  node.style.height = `${w / ASPECT}px`;
  layer().appendChild(node);
  flight.hides = hide(hideEl);
  const travel = node.animate(frames, { duration, delay, fill: 'both' });
  if (hidden) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, delay, fill: 'both' });
  if (flips) turner.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { duration: turnMs, delay: delay + turnAt, easing: IN_OUT, fill: 'both' });
  if (spin && (spin.from || spin.to)) {
    const face = turner.querySelector('.flying-face');
    face?.animate([{ transform: `rotate(${spin.from}deg)` }, { transform: `rotate(${spin.to}deg)` }], { duration: spin.ms, delay: delay + spin.at, easing: IN_OUT, fill: 'both' });
    if (spin.from !== spin.to) sound('turn', delay + spin.at);
  }
  let down = false;
  const land = () => {
    if (down || (id && aloft.get(id) !== flight)) return; // sent somewhere else meanwhile
    down = true;
    aloft.delete(id);
    uncover(flight);
    if (settles) flight.hides.slice(-1).forEach(settleIn);
    node.remove();
  };
  // On its last frame, not by the clock: a busy device starts the animation late, and the clone would
  // vanish short of its place. The clock is only for a window nobody is looking at.
  travel.onfinish = land;
  later(land, delay + duration + 600);
}

// The real card stays out of sight until its clone lands, and so does the stack it is the first of.
function hide(els) {
  const list = [els || []].flat();
  list.forEach((el) => { el.style.visibility = 'hidden'; });
  return list;
}
const uncover = (flight) => flight.hides.forEach((el) => { el.style.visibility = ''; });

// Takes a card out of the air, because it is about to leave for somewhere else.
function ground(id) {
  const flight = aloft.get(id);
  if (!flight) return;
  uncover(flight);
  flight.node.remove();
  aloft.delete(id);
}

// The table may move under a card that is still on its way: it lands where its place is now.
function follow(cards) {
  aloft.forEach((flight, id) => {
    const real = cards.get(id);
    if (!real || !flight.dst) return;
    if (!flight.hides.includes(real.el)) { uncover(flight); flight.hides = hide(real.el); }
    const dx = real.spot.x - flight.dst.x;
    const dy = real.spot.y - flight.dst.y;
    if (Math.hypot(dx, dy) < 2) return;
    flight.node.animate([{ translate: `${flight.dx || 0}px ${flight.dy || 0}px` }, { translate: `${dx}px ${dy}px` }], { duration: Math.max(1, flight.ends - performance.now()), easing: 'ease-in-out', fill: 'both' });
    Object.assign(flight, { dx, dy });
  });
}

// The ways a card can travel. Each gives its frames between two places, how long it takes, and when
// (as a share of that) it touches down.
const PATHS = {
  // a card dealt, drawn or put down: a small arc
  arc(src, dst) {
    const dx = dst.x - src.x;
    return { ms: 500, frames: curve(src, dst, { lift: Math.min(70, Math.hypot(dx, dst.y - src.y) * 0.12 + 16), lean: Math.sign(dx) * 6, grow: 0.06 }) };
  },
  // thrown away: it spins loosely onto the pile
  toss: (src, dst, i) => ({ ms: 580, frames: curve(src, dst, { lift: 60, turns: i % 2 ? -1 : 1, grow: 0.12 }) }),
  // handed over in payment: a high lob, one after another
  pay: (src, dst, i) => ({ ms: 680, frames: curve(src, dst, { lift: 110, turns: dst.x < src.x ? -1 : 1, grow: 0.22, bow: ((i % 3) - 1) * 26 }) }),
  // snatched: it is tugged at, comes loose, and is whipped away
  steal(src, dst) {
    const big = src.w * 1.12;
    const pull = { x: (dst.x - src.x) * 0.05, y: (dst.y - src.y) * 0.05 };
    return { ms: 940, frames: [
      { ...src }, { ...src, w: big, a: src.a - 7, offset: 0.09 }, { ...src, w: big, a: src.a + 7, offset: 0.18 }, { ...src, w: big, a: src.a - 5, offset: 0.27 },
      { x: src.x - pull.x, y: src.y - pull.y, w: big, a: src.a, offset: 0.36, easing: 'cubic-bezier(0.7, 0, 0.3, 1)' },
      { x: dst.x + pull.x * 1.4, y: dst.y + pull.y * 1.4, w: dst.w * 1.14, a: dst.a + 6, offset: 0.84, easing: 'ease-out' }, dst,
    ] };
  },
  // a trade: both cards leave together and pass each other on opposite sides
  swap: (src, dst) => ({ ms: 960, frames: curve(src, dst, { lift: 26, bow: Math.min(110, Math.hypot(dst.x - src.x, dst.y - src.y) * 0.34), turns: 1, grow: 0.3 }) }),
  // a whole set carried off: it rattles, lifts as a fan, and lands as one
  breaker(src, dst, i, n) {
    const off = i - (n - 1) / 2;
    const fan = { x: (src.x + dst.x) / 2 + off * src.w * 0.55, y: (src.y + dst.y) / 2 - 24 + Math.abs(off) * 8, w: Math.max(src.w, dst.w) * 1.35, a: off * 9 };
    return { ms: 1350, frames: [
      { ...src }, { ...src, x: src.x - 6, offset: 0.06 }, { ...src, x: src.x + 6, offset: 0.12 }, { ...src, x: src.x - 5, offset: 0.18 }, { ...src, offset: 0.24, easing: OUT },
      { ...fan, offset: 0.52, easing: 'linear' }, { ...fan, y: fan.y - 5, offset: 0.7, easing: 'cubic-bezier(0.7, 0, 0.8, 0.5)' }, dst,
    ] };
  },
};

// What a card in the air leaves on the table: the higher it is, the further off and the fainter.
function shadow(w, frames, { ms, delay }) {
  const el = div('flying-shadow');
  el.style.width = `${w}px`;
  el.style.height = `${w / ASPECT}px`;
  layer().prepend(el);
  el.animate(frames.map(({ x, ground, w: size, a, up }) => ({ transform: at({ x: x + up * 10, y: ground + up * 16, w: size * 0.96, a }, w), opacity: 0.34 - up * 0.2 })), { duration: ms, delay, fill: 'forwards' });
  el.style.opacity = 0;
  later(() => el.remove(), delay + ms);
}

function fly(clone, src, dst, { delay = 0, hideEl = null, hidden = false, path = 'arc', i = 0, n = 1, shaded = true } = {}) {
  const w = Math.max(src.w, dst.w, 20) * (path === 'arc' ? 1 : 1.35); // drawn at its largest, so it stays sharp
  const { ms: usual, frames } = PATHS[path](src, dst, i, n);
  const ms = paced(usual);
  if (shaded && frames[0].up !== undefined) shadow(w, frames, { ms, delay });
  launch(clone, w, frames.map(({ x, y, w: size, a, offset, easing }) => ({ transform: at({ x, y, w: size, a }, w), ...(offset !== undefined && { offset }), ...(easing && { easing }) })),
    { dst, duration: ms, delay, hideEl, hidden, turnMs: ms * 0.8, spin: { from: src.turn || 0, to: dst.turn || 0, at: ms * 0.25, ms: ms * 0.5 }, settles: shaded });
  return ms;
}

/* ---------- centre stage ---------- */

const BACKLOG = 2500; // past this much waiting, cards go straight to their places
let stageFreeAt = 0; // when the card now being shown off starts moving to its place
// How long until nothing is being shown off, so that nothing else is said meanwhile.
let landedAt = 0;
export const flightsLeft = () => Math.max(0, landedAt - performance.now(), stageFreeAt - performance.now()); // until every card is down
export const stageLeft = () => Math.max(0, stageFreeAt - performance.now());

function showOff(moves, { delay, mine, caption, dim, build, onStage }) {
  const box = document.querySelector('.table-scene')?.getBoundingClientRect();
  if (!box) return { next: delay, landed: delay };
  const w = Math.min(230 * Math.max(1, box.height / 760), box.width * 0.46, box.height * 0.56 * ASPECT);
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height * 0.46;
  const rise = paced(mine ? 320 : 420);
  const busy = stageFreeAt - performance.now() > 1200;          // plays are queueing: keep up
  // Something you have to answer stays up long enough to read, at any speed.
  const hold = paced((busy ? 180 : mine ? 380 : 900) * (dim && !mine ? 1.2 : 1)) + (caption?.big ? 500 : 0);
  const land = paced(440);
  const duration = rise + hold + land;
  const spread = Math.min(w * 0.7, (box.width - w) / Math.max(1, moves.length - 1));

  moves.forEach(({ id, src, dst, hideEl }, i) => {
    const off = i - (moves.length - 1) / 2;
    const stage = { x: cx + off * spread, y: cy, w, a: off * 5 };
    const clone = cloneCard(id, { back: !mine });
    clone.node.classList.add('on-stage');
    const turnAt = mine ? 0 : rise + hold * 0.25; // others see it turn over to the colour it will be
    launch(clone, w, [
      { transform: at(src, w), easing: OUT },
      { transform: at(stage, w), offset: rise / duration, easing: 'linear' },
      { transform: at({ ...stage, y: cy - 4, w: w * 1.03 }, w), offset: (rise + hold) / duration, easing: IN_OUT },
      // a building is carried over its set, then dropped onto it
      ...(build ? [{ transform: at({ ...dst, y: dst.y - dst.w * 0.9, w: dst.w * 1.25 }, w), offset: 1 - 130 / duration, easing: 'cubic-bezier(0.6, 0, 1, 0.6)' }] : []),
      { transform: at(dst, w) },
    ], { dst, duration, delay, hideEl, hidden: !mine, turnMs: rise, spin: { from: src.turn || 0, to: dst.turn || 0, at: turnAt, ms: 340 } });
  });

  sound('play', delay);
  if (onStage) later(() => onStage({ x: cx, y: cy, w }), delay + rise + hold * 0.35);

  const fade = (el, peak = 1) => {
    layer().prepend(el);
    const ms = rise + hold + Math.min(160, land / 2); // gone by the time anything else may speak
    el.animate([{ opacity: 0 }, { opacity: peak, offset: rise / ms }, { opacity: peak, offset: (rise + hold) / ms }, { opacity: 0 }], { duration: ms, delay, fill: 'both' });
    later(() => el.remove(), delay + ms);
  };
  if (caption) {
    const el = div('stage-caption');
    if (caption.big) el.appendChild(div('stage-owed', caption.big));
    el.appendChild(div('', caption.text));
    el.style.cssText = `left:${box.left}px;width:${box.width}px;top:${cy + w / ASPECT / 2 + 16}px`;
    fade(el);
  }
  if (dim) {
    const el = div('stage-dim');
    el.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
    fade(el);
  }
  stageFreeAt = performance.now() + delay + rise + hold + land / 2;
  return { next: delay + rise + hold + land / 2, landed: delay + duration };
}

/* ---------- reading the events ---------- */

function zoneKey(zone, pid) {
  if (zone === 'deck' || zone === 'discard') return zone;
  if (zone === 'hand') return `hand-${pid}`;
  if (zone === 'bank' || zone === 'mixed') return `bank-${pid}`; // a payment whose card is deep in the pile
  if (zone === 'property') return `props-${pid}`;
  return `seat-${pid}`;
}

// What a card leaving a hand was for. Throwing cards away at the end of a turn is not a play.
function playOf(ev, events) {
  if (ev.from.zone !== 'hand') return null;
  if (ev.to.zone !== 'discard') return { kind: ev.to.zone };
  const use = events.find((e) => (e.type === 'action' || e.type === 'jsn') && ev.cardIds.includes(e.cardId));
  if (use) return { kind: 'action', targetId: use.targetId, action: use.type === 'jsn' ? 'jsn' : use.action };
  return events.some((e) => e.type === 'draw' && e.pid === ev.from.pid) ? { kind: 'action', action: 'passGo' } : null;
}

function captionFor(play, ev, view) {
  const nameOf = (pid) => view.players.find((p) => p.id === pid)?.name;
  const who = nameOf(ev.from.pid);
  const card = cardById(ev.cardIds[0]);
  if (play.kind === 'bank') return { text: `${who} banked ${money(card.value)}` };
  const played = `${who} played ${card.action ? ACTION_NAMES[card.action] : card.name}`;
  const { pending } = view;
  const owed = play.kind === 'action' && play.action !== 'jsn' && pending?.actor === ev.from.pid && pending.amount;
  // What you have to pay comes first.
  if (owed && pending.targets[view.you]) return { big: `You owe ${money(owed)}`, text: played };
  const target = play.targetId ? (play.targetId === view.you ? ' on you' : ` on ${nameOf(play.targetId)}`) : '';
  return { text: `${played}${target}${owed ? ` for ${money(owed)}` : ''}` };
}

// The first card of a set, or a whole set, brings its stack with it, so the tray and the count do not
// appear before the card. Gives the stack, if it has to wait, and then the card.
function wholeStack(el, coming = [el.dataset.cardId]) {
  const stack = el.closest('.felt-stack');
  return stack && [...stack.querySelectorAll('[data-card-id]')].every((c) => coming.includes(c.dataset.cardId)) ? [stack, el] : [el];
}

const centreOf = (el) => (el ? anchorSpot(el) : null);
const plateOf = (pid) => document.querySelector(`.seat-plate[data-pid="${pid}"]`) || document.querySelector(`[data-anchor="hand-${pid}"]`);

// What an action does as it is shown: a bill runs to whoever pays, a party pops, a refusal jolts.
function takeEffect(play, ev, view) {
  const others = view.players.filter((p) => p.id !== ev.from.pid).map((p) => p.id);
  const hit = play.targetId ? [play.targetId] : others;
  return (stage) => {
    if (play.action === 'birthday') { confetti(stage); sound('party'); }
    if (play.action === 'jsn') { sound('no'); shake(document.querySelector('.table-scene'), { by: 7 }); return; }
    if (play.action === 'passGo') return;
    if (play.action === 'rent') sound('rent');
    const color = play.action === 'rent' && view.pending?.payload?.color;
    const hex = color ? COLORS[color].hex : play.action === 'birthday' ? '#ffc35c' : '#ff7a6b';
    if (color) {
      const set = document.querySelector(`[data-anchor="props-${ev.from.pid}"] [data-color="${color}"]`);
      ring(centreOf(set), hex);
      bump(set);
    }
    hit.forEach((pid) => {
      const el = plateOf(pid);
      beam(stage, centreOf(el), hex);
      shake(el, { delay: 640 });
    });
  };
}

// Where a card went, for anything that is not a play from a hand.
function pathOf(ev, events) {
  if (ev.from.zone === 'hand' && ev.to.zone === 'discard') return 'toss';
  if (ev.from.zone === 'mixed') return 'pay';
  if (ev.from.zone !== 'property' || ev.from.pid === ev.to.pid) return 'arc';
  if (ev.cardIds.length > 1) return 'breaker';
  const back = events.some((e) => e !== ev && e.type === 'cardsMoved' && e.from.zone === 'property' && e.from.pid === ev.to.pid && e.to.pid === ev.from.pid);
  return back ? 'swap' : 'steal';
}

// What it sounds and looks like where it comes to rest.
function settle(ev, { dst, id, last }, path, landed) {
  const bank = document.querySelector(`[data-anchor="bank-${ev.to.pid}"]`);
  if (ev.to.zone === 'bank') {
    if (last) { coins(dst, Math.min(8, 2 + cardById(id).value), { delay: landed - 60 }); bump(bank, { delay: landed }); sound(cardById(id).value > 2 ? 'coins' : 'coin', landed); }
  } else if (path === 'pay') {
    if (last) { coins(centreOf(bank), 5, { delay: landed }); sound('coins', landed); } else sound('land', landed);
  } else if (ev.to.zone === 'property') {
    const building = ['house', 'hotel'].includes(cardById(id).action);
    if (last || path !== 'breaker') ring(dst, COLORS[ev.to.color].hex, { delay: landed - 30, big: building || path === 'breaker' ? 1.7 : 1 });
    if (last) sound(building ? 'build' : 'land', building ? landed - 300 : landed);
  } else if (last) sound('toss', Math.max(0, landed - 200));
}

// The plain sounds, for when nothing is flying.
function onlySounds(events, view) {
  events.forEach((ev, i) => {
    if (ev.type === 'jsn') sound('no', i * 90);
    else if (ev.type === 'draw') sound('draw', i * 90);
    else if (ev.type === 'cardsMoved') sound(ev.to.zone === 'bank' || ev.from.zone === 'mixed' ? 'coin' : ev.to.zone === 'property' ? 'land' : 'play', i * 90);
  });
}

// Returns how long it will be, in milliseconds, until the last card has landed.
export function runFlights(view) {
  const events = view.events || [];
  if (reducedMotion()) { onlySounds(events, view); return 0; }
  const now = collect();
  const zones = readZones();
  let hold = null; // how long until the first card is lifted off the table
  const counts = [];
  const anchor = (key) => now.anchors.get(key) || prev.anchors.get(key);
  let delay = Math.max(0, stageFreeAt - performance.now());
  const step = paced(70);
  let trading = false;
  // The table is on another screen: only what leaves or reaches your hand or your bank is yours to see.
  const away = !document.querySelector('.table-scene');

  for (const ev of events) {
    if (ev.type === 'cardsMoved') {
      const moves = ev.cardIds.map((id) => {
        const real = now.cards.get(id);
        const letGo = dropped?.id === id && performance.now() - dropped.at < 3000 ? dropped.spot : null;
        const src = letGo || prev.cards.get(id)?.spot || prev.anchors.get(zoneKey(ev.from.zone, ev.from.pid)) || anchor(zoneKey(ev.from.zone, ev.from.pid));
        const dst = real?.spot || anchor(zoneKey(ev.to.zone, ev.to.pid)) || anchor(`seat-${ev.to.pid}`);
        return { id, src, dst, hideEl: real ? wholeStack(real.el, ev.cardIds) : null };
      }).filter((m) => m.src && m.dst && !(away && Math.hypot(m.src.x - m.dst.x, m.src.y - m.dst.y) < 40));
      if (!moves.length) continue;
      const play = playOf(ev, events);
      if (!play && hold === null && ['property', 'mixed'].includes(ev.from.zone)) hold = delay + paced({ steal: 330, breaker: 330 }[pathOf(ev, events)] || 90);
      const mine = ev.from.pid === view.you;
      const path = play ? 'arc' : pathOf(ev, events);
      const done = (landed, apart = 0) => {
        moves.forEach((m, i) => settle(ev, { ...m, last: i === moves.length - 1 }, path, landed + i * apart));
        moves.forEach((m, i) => counts.push([m.id, landed + i * apart]));
      };
      if (play && mine && (away || delay > 250)) {
        // Playing quickly: your own card never queues behind the last one's bow.
        for (const m of moves) fly(cloneCard(m.id), m.src, m.dst, { hideEl: m.hideEl });
        done(paced(500));
        if (away) delay += paced(260); // what you draw waits for what you played to be gone
      } else if (play && delay <= BACKLOG) {
        const { next, landed } = showOff(moves, {
          delay, mine, caption: mine ? null : captionFor(play, ev, view), dim: play.kind === 'action',
          build: ['house', 'hotel'].includes(cardById(moves[0].id).action) && ev.to.zone === 'property',
          onStage: play.kind === 'action' ? takeEffect(play, ev, view) : null,
        });
        done(landed);
        delay = next;
      } else {
        const together = path === 'swap' || path === 'breaker';
        const apart = together ? 0 : path === 'pay' ? paced(130) : step;
        if (path === 'steal' || path === 'swap' || path === 'breaker') sound(path, delay);
        if (path === 'steal' || path === 'breaker') shake(plateOf(ev.from.pid), { delay });
        let ms = 0;
        moves.forEach((m, i) => { ms = fly(cloneCard(m.id), m.src, m.dst, { delay: delay + i * apart, hideEl: m.hideEl, path, i, n: moves.length }); });
        done(delay + ms, apart);
        // The other half of a trade leaves at the same moment.
        if (path !== 'swap' || trading) delay += (moves.length - 1) * apart + ms * 0.8;
        trading = path === 'swap' && !trading;
      }
    } else if (away && !(ev.type === 'draw' && ev.pid === view.you)) {
      continue;
    } else if (ev.type === 'shuffle') {
      const from = prev.anchors.get('discard') || anchor('discard');
      const deck = anchor('deck');
      if (!from || !deck) continue;
      const n = Math.min(9, ev.count);
      for (let i = 0; i < n; i++) fly(cloneCard(null), from, deck, { delay: delay + i * 45, hidden: true, path: 'toss', i, shaded: false });
      sound('shuffle', delay);
      bump(document.querySelector('[data-anchor="deck"]'), { delay: delay + n * 45 + 520 });
      delay += n * 45 + 480;
    } else if (ev.type === 'left') {
      const from = prev.anchors.get(`seat-${ev.pid}`);
      const pile = anchor('discard');
      for (let i = 0; from && pile && i < 6; i++) fly(cloneCard(null), { ...from, w: pile.w }, pile, { delay: delay + i * 60, hidden: true, path: 'toss', i, shaded: false });
    } else if (ev.type === 'draw') {
      const deck = anchor('deck');
      if (!deck) continue;
      if (ev.pid === view.you) {
        const me = view.players.find((p) => p.id === view.you);
        for (const id of me.hand) {
          if (prev.cards.has(id)) continue;
          const real = now.cards.get(id);
          const dst = real?.spot || anchor(`hand-${view.you}`);
          if (!dst) continue;
          fly(cloneCard(id, { back: true }), deck, dst, { delay, hideEl: real?.el, hidden: true });
          sound('draw', delay);
          delay += paced(110);
        }
      } else {
        const dst = anchor(`hand-${ev.pid}`) || anchor(`seat-${ev.pid}`);
        for (let i = 0; dst && i < ev.count; i++) { fly(cloneCard(null), deck, dst, { delay, hidden: true }); sound('draw', delay); delay += step; }
      }
    }
  }
  dropped = null;
  if (hold) heldUntil = Math.max(heldUntil, performance.now() + hold);
  runGlides(zones, Math.max(0, heldUntil - performance.now()));
  counts.forEach(([id, ms]) => mute(now.cards.get(id)?.el.closest('[data-part]')?.querySelector('.felt-tag'), ms));
  follow(now.cards);
  return events.some((e) => e.type === 'cardsMoved') ? delay + paced(480) : stageLeft();
}

// The opening deal: one card each, round the table, until every hand is full.
export const isOpening = (view) => view?.turnNo === 1 && (view.events || []).some((e) => e.type === 'draw');
export function dealHands(view) {
  const { cards, anchors } = collect();
  const deck = anchors.get('deck');
  if (!deck || reducedMotion()) return 0;
  const start = view.order.indexOf(view.turn);
  const seats = view.order.map((_, i) => view.players.find((p) => p.id === view.order[(start + i) % view.order.length]));
  const away = !document.querySelector('.table-scene');
  const count = (p) => (p.id === view.you ? p.hand.length : away ? 0 : p.handCount);
  const total = seats.reduce((t, p) => t + count(p), 0);
  const step = Math.min(away ? 110 : 70, 1500 / total);
  const reach = 420;                              // how long one card takes from the deck
  const all = total * step + reach;               // when the last one is down
  const mine = seats.find((p) => p.id === view.you)?.hand || [];
  const pile = pileSpot(mine.map((id) => cards.get(id)?.spot).filter(Boolean));
  let delay = 0;
  for (let round = 0; round < Math.max(...seats.map(count)); round++) {
    for (const p of seats) {
      if (round >= count(p)) continue;
      const id = p.id === view.you ? p.hand[round] : null;
      sound('draw', delay);
      if (id) dealMine(id, deck, { ...pile, x: pile.x + round * 1.5, y: pile.y - round * 1.5 }, cards.get(id), { delay, reach, all: all + 90 + round * 38 });
      else {
        const dst = anchors.get(`hand-${p.id}`) || anchors.get(`seat-${p.id}`);
        if (dst) fly(cloneCard(null), deck, dst, { delay, hidden: true, shaded: false });
      }
      delay += step;
    }
  }
  if (!mine.length) return all;
  sound('shuffle', all + 60);
  return all + 90 + mine.length * 38 + FAN_MS;
}

// Your cards gather face down in one pile, which then turns over and opens into your hand.
const FAN_MS = 460;
function pileSpot(spots) {
  const xs = spots.map((s) => s.x);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.min(...spots.map((s) => s.y)), w: Math.max(...spots.map((s) => s.w)), a: 0 };
}
function dealMine(id, deck, pile, real, { delay, reach, all }) {
  const dst = real?.spot || pile;
  const duration = all + FAN_MS - delay;
  const w = Math.max(deck.w, pile.w, dst.w);
  const way = curve(deck, pile, { lift: 34, lean: 4, steps: 10 });
  launch(cloneCard(id, { back: true }), w, [
    ...way.map((spot, i) => ({ transform: at(spot, w), offset: ((i / 10) * reach) / duration })),
    { transform: at(pile, w), offset: 1 - FAN_MS / duration, easing: OUT },
    { transform: at(dst, w) },
  ], { dst, duration, delay, hideEl: real?.el, hidden: true, turnMs: FAN_MS * 0.7, turnAt: all - delay, settles: false });
}

// Every card id mentioned by the events, so the screen can render hidden stencils for them.
export function eventCardIds(view) {
  const ids = new Set();
  for (const ev of view?.events || []) {
    if (ev.type === 'cardsMoved') ev.cardIds.forEach((id) => ids.add(id));
    if (ev.type === 'draw' && ev.pid === view.you) {
      const me = view.players.find((p) => p.id === view.you);
      me?.hand.forEach((id) => ids.add(id));
    }
  }
  return [...ids];
}
