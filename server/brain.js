// The computer players. `decide(view, level)` takes one player's view of a game and returns the
// message they would send, or null when there is nothing for them to do. It is given only what a
// player can see: nobody else's hand, and not the deck.
//
// The hard one tries every legal move on a sketch of the table and keeps the one that leaves it best
// off, counting what a move costs whoever is closest to winning. A card worth more later than now
// has a price for being played early (`HOLD`), so it waits for its moment.
import { canBeColor, canBuildOn, cardById, COLORS, isProperty, rentFor } from '../shared/cards.js';
import { payables, suggestPayment } from '../shared/payment.js';
import { easy } from './easy.js';

export const LEVELS = ['easy', 'hard'];

const HAND = 7;
const HOLD = { dealBreaker: 30, slyDeal: 15, forcedDeal: 9, debtCollector: 4, birthday: 3, rent: 5, doubleRent: 9, house: 9, hotel: 9, passGo: 0, justSayNo: 60 };
const DEBTS = ['rent', 'birthday', 'debtCollector'];

const isFull = (s) => s.cards.length >= COLORS[s.color].size;
const worth = (ids) => ids.reduce((t, id) => t + cardById(id).value, 0);
const sketch = (p) => ({ bank: [...p.bank], sets: p.sets.map((s) => ({ ...s, cards: [...s.cards] })) });
const doneColors = (p) => new Set(p.sets.filter(isFull).map((s) => s.color)).size;

/* ---------- moving cards about on the sketch ---------- */

function add(p, color, id) {
  let s = p.sets.find((x) => x.color === color && !isFull(x));
  if (!s) p.sets.push(s = { color, cards: [], house: null, hotel: null });
  s.cards.push(id);
}
function take(p, id) {
  const at = p.bank.indexOf(id);
  if (at >= 0) { p.bank.splice(at, 1); return null; }
  const s = p.sets.find((x) => x.cards.includes(id));
  const spare = isFull(s) && p.sets.find((x) => x !== s && x.color === s.color && !isFull(x)); // fills the gap, as in game.js
  s.cards = s.cards.filter((c) => c !== id);
  if (spare) { s.cards.push(spare.cards.pop()); if (!spare.cards.length) p.sets = p.sets.filter((x) => x !== spare); }
  if (!isFull(s)) { p.bank.push(...[s.house, s.hotel].filter(Boolean)); s.house = s.hotel = null; }
  if (!s.cards.length) p.sets = p.sets.filter((x) => x !== s);
  return s.color;
}
function pay(from, to, ids) {
  for (const id of ids) { const color = take(from, id); if (color) add(to, color, id); else to.bank.push(id); }
}

/* ---------- how good a position is ---------- */

function standing(p, rules) {
  let v = 0;
  const seen = new Set();
  for (const s of [...p.sets].sort((a, b) => isFull(b) - isFull(a) || b.cards.length - a.cards.length)) {
    const { size } = COLORS[s.color], n = Math.min(s.cards.length, size);
    // A second set of a colour never helps to win, so it is only worth its rent.
    const part = seen.has(s.color) ? 0.12 : 1;
    seen.add(s.color);
    v += part * (isFull(s) ? 100 : 52 * (n / size) ** 1.6) + rentFor(s.color, n, !!s.house, !!s.hotel) * 1.5;
  }
  const done = doneColors(p);
  const cash = worth(p.bank);
  v += Math.min(cash, 8) * 1.8 + Math.max(0, cash - 8) * 0.5 + Math.min(cash, rules.cashRequired) * 2;
  if (done >= rules.setsToWin) v += cash >= rules.cashRequired ? 10000 : 80;
  else if (done === rules.setsToWin - 1) v += 45;
  return v;
}

// Everyone at once: mine, less a share of the others', most of all the leader's.
function balance(me, others, rules) {
  const theirs = others.map((p) => standing(p, rules)).sort((a, b) => b - a);
  return standing(me, rules) - theirs.reduce((t, v, i) => t + v * (i ? 0.12 : 0.45), 0);
}

/* ---------- my turn ---------- */

// Each legal move with what it is worth to me now.
function options(v, me) {
  const { rules, playsLeft } = v;
  const others = v.players.filter((p) => p.id !== me.id);
  const now = balance(me, others, rules);
  const out = [];
  // Runs a change on a sketch and says how much better off that leaves me.
  const gain = (change) => {
    const mine = sketch(me), them = new Map(others.map((p) => [p.id, sketch(p)]));
    change(mine, them);
    return balance(mine, [...them.values()], rules) - now;
  };
  const consider = (msg, score) => out.push({ msg, score });
  const crowded = me.hand.length - playsLeft > HAND - 1;
  const hold = (action) => (crowded ? HOLD[action] * 0.3 : HOLD[action]);
  const refusal = 0.88; // now and then somebody has a refusal ready

  const collect = (targets, amount) => gain((mine, them) => {
    for (const p of targets) pay(them.get(p.id), mine, suggestPayment(them.get(p.id), amount));
  }) * refusal;

  for (const id of new Set(me.hand)) {
    const card = cardById(id), { action } = card;

    if (isProperty(card)) {
      for (const color of Object.keys(COLORS)) if (canBeColor(card, color)) consider({ type: 'property', cardId: id, color }, 6 + gain((mine) => add(mine, color, id)));
      continue;
    }

    if (card.kind === 'money') { consider({ type: 'bank', cardId: id }, 2 + gain((mine) => mine.bank.push(id))); continue; }

    // Banking anything else gives up what it does.
    const spare = action === 'justSayNo' ? 40 : HOLD[action] ?? HOLD.rent;
    if (action !== 'justSayNo' || crowded) consider({ type: 'bank', cardId: id }, gain((mine) => mine.bank.push(id)) - spare * (crowded ? 0.6 : 1.4) - 2);

    if (action === 'passGo') consider({ type: 'passGo', cardId: id }, playsLeft > 1 ? 26 : me.hand.length <= HAND - 1 ? 12 : 3);

    if (card.kind === 'rent') {
      const double = me.hand.find((x) => cardById(x).action === 'doubleRent');
      for (const s of me.sets) {
        if (card.colors !== 'any' && !card.colors.includes(s.color)) continue;
        const due = rentFor(s.color, s.cards.length, !!s.house, !!s.hotel);
        for (const targets of card.colors === 'any' ? others.map((p) => [p]) : [others]) {
          const base = { type: 'rent', cardId: id, color: s.color, ...(card.colors === 'any' && { targetId: targets[0].id }) };
          consider({ ...base, doubleIds: [] }, collect(targets, due) - hold('rent'));
          if (double && playsLeft > 1) consider({ ...base, doubleIds: [double] }, (collect(targets, due * 2) - hold('rent') - hold('doubleRent')) * 0.8);
        }
      }
    }
    if (action === 'birthday') consider({ type: 'birthday', cardId: id }, collect(others, 2) - hold('birthday'));

    for (const p of others) {
      if (action === 'debtCollector') consider({ type: 'debtCollector', cardId: id, targetId: p.id }, collect([p], 5) - hold('debtCollector'));
      p.sets.forEach((s, stackIndex) => {
        if (action === 'dealBreaker' && isFull(s)) {
          consider({ type: 'dealBreaker', cardId: id, targetId: p.id, stackIndex }, gain((mine, them) => { const t = them.get(p.id); mine.sets.push(...t.sets.splice(stackIndex, 1)); }) * refusal - hold('dealBreaker'));
        }
        if (isFull(s)) return;
        for (const want of s.cards) {
          if (action === 'slyDeal') consider({ type: 'slyDeal', cardId: id, targetId: p.id, targetCardId: want }, gain((mine, them) => add(mine, take(them.get(p.id), want), want)) * refusal - hold('slyDeal'));
          if (action !== 'forcedDeal') continue;
          for (const mySet of me.sets) {
            if (isFull(mySet)) continue;
            for (const give of mySet.cards) {
              consider({ type: 'forcedDeal', cardId: id, targetId: p.id, targetCardId: want, myCardId: give }, gain((mine, them) => {
                const t = them.get(p.id), got = take(t, want), gave = take(mine, give);
                add(mine, got, want); add(t, gave, give);
              }) * refusal - hold('forcedDeal'));
            }
          }
        }
      });
    }

    me.sets.forEach((s, stackIndex) => {
      if (!isFull(s) || !canBuildOn(s.color)) return;
      if (action === 'house' && !s.house) consider({ type: 'house', cardId: id, stackIndex }, 9);
      if (action === 'hotel' && s.house && !s.hotel) consider({ type: 'hotel', cardId: id, stackIndex }, 10);
    });
  }
  return out;
}

// Turning a wild card costs no play, so it is done whenever it plainly helps.
function regroup(v, me) {
  const others = v.players.filter((p) => p.id !== me.id);
  const now = balance(me, others, v.rules);
  let best = { score: 6 };
  for (const s of me.sets) {
    for (const id of s.cards) {
      const card = cardById(id);
      if (!card.wild) continue;
      for (const color of Object.keys(COLORS)) {
        if (color === s.color || !canBeColor(card, color)) continue;
        const mine = sketch(me);
        take(mine, id); add(mine, color, id);
        const score = balance(mine, others, v.rules) - now;
        if (score > best.score) best = { score, msg: { type: 'move', cardId: id, color } };
      }
    }
  }
  return best.msg;
}

const keepWorth = (id) => { const c = cardById(id); return c.kind === 'money' ? c.value : isProperty(c) ? 12 + (c.wild ? 8 : 0) : (HOLD[c.action] ?? HOLD.rent) + (c.action === 'passGo' ? 12 : 0); };

/* ---------- somebody played on me, or refused me ---------- */

// What letting it through costs the one it is aimed at, in the same measure as everything else.
function damage(v, targetId) {
  const { type, actor, amount, payload } = v.pending;
  const from = sketch(v.players.find((p) => p.id === targetId)), to = sketch(v.players.find((p) => p.id === actor));
  const swing = () => standing(from, v.rules) - 0.6 * standing(to, v.rules);
  const before = swing();
  if (DEBTS.includes(type)) pay(from, to, suggestPayment(from, amount));
  else if (type === 'slyDeal') add(to, take(from, payload.targetCardId), payload.targetCardId);
  else if (type === 'forcedDeal') {
    const got = take(from, payload.targetCardId), gave = take(to, payload.myCardId);
    add(to, got, payload.targetCardId); add(from, gave, payload.myCardId);
  } else to.sets.push(...from.sets.splice(payload.stackIndex, 1));
  return before - swing();
}

function answer(v, me) {
  const { type, actor, amount, targets } = v.pending;
  const shields = me.hand.filter((id) => cardById(id).action === 'justSayNo');
  const bar = shields.length > 1 ? 16 : 30; // with one to spare it is used more freely
  if (actor === me.id) {
    const targetId = Object.keys(targets).find((id) => targets[id].status !== 'done' && targets[id].jsnCount % 2 === 1);
    if (!targetId) return null;
    return shields.length && damage(v, targetId) > bar + 12 ? { type: 'respond', action: 'jsn', cardId: shields[0], targetId } : { type: 'respond', action: 'accept', targetId };
  }
  const mine = targets[me.id];
  if (!mine || mine.status === 'done' || mine.jsnCount % 2 === 1) return null;
  if (shields.length && damage(v, me.id) > bar) return { type: 'respond', action: 'jsn', cardId: shields[0] };
  if (DEBTS.includes(type)) return { type: 'respond', action: 'pay', cardIds: payables(me).length ? suggestPayment(me, amount) : [] };
  return { type: 'respond', action: 'accept' };
}

function hard(v) {
  const me = v.players.find((p) => p.id === v.you);
  if (!me || v.winner) return null;
  if (v.pending) return answer(v, me);
  if (v.turn !== v.you) return null;
  const turned = regroup(v, me);
  if (turned) return turned;
  if (v.playsLeft > 0) {
    const best = options(v, me).reduce((a, b) => (b.score > a.score ? b : a), { score: 0 });
    if (best.msg) return best.msg;
  }
  if (me.hand.length > HAND) return { type: 'discard', cardIds: [...me.hand].sort((a, b) => keepWorth(a) - keepWorth(b)).slice(0, me.hand.length - HAND) };
  return { type: 'endTurn' };
}

export const decide = (view, level = 'easy') => (level === 'hard' ? hard : easy)(view);
