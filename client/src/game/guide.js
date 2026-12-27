// The hints in the guided first game. The hard computer player says what it would do with what you
// can see, and this puts it into words: in full the first time something comes up, briefly after that.
// Loaded only when a guided game starts.
import { decide } from '@server/brain.js';
import { ACTION_NAMES, cardById, COLORS, money } from '../packs/active.js';

const me = (view) => view.players.find((p) => p.id === view.you);
const nameOf = (view, pid) => view.players.find((p) => p.id === pid)?.name;
const setOf = (view, color) => me(view).sets.find((s) => s.color === color && s.cards.length < COLORS[color].size);

// What to do about a card somebody played on you.
function answer(view, move, first) {
  const { type, actor, amount } = view.pending;
  const who = nameOf(view, actor === view.you ? Object.keys(view.pending.targets).find((pid) => view.pending.targets[pid].jsnCount % 2) : actor), no = ACTION_NAMES.justSayNo;
  if (move.action === 'jsn') return `${who} ${amount ? `wants ${money(amount)} from you` : actor === view.you ? `refused with ${no}` : `played ${ACTION_NAMES[type] || type} on you`}. Press ${no} to stop it.`;
  if (actor === view.you) return `${who} refused with ${no}. Press Back down to let it go.`;
  if (move.action === 'pay') return first ? `You owe ${who} ${money(amount)}. The cards to pay with are already picked, so press Pay.` : `You owe ${who} ${money(amount)}. Press Pay.`;
  const kept = me(view).hand.some((id) => cardById(id).action === 'justSayNo');
  return `${who} played ${ACTION_NAMES[type] || type} on you. ${kept ? `Keep ${no} for something worse and press Allow it.` : 'Press Allow it.'}`;
}

const WORDS = {
  property(view, move, first) {
    const { name, size } = COLORS[move.color];
    const have = (setOf(view, move.color)?.cards.length || 0) + 1;
    const card = cardById(move.cardId);
    if (first) return `Finish ${view.rules.setsToWin} sets to win. ${card.name} starts one: tap it, then tap it again.`;
    const place = card.wild ? `Play this wild card as ${name}` : `Play ${card.name}`;
    return have >= size ? `${place}. It finishes your ${name} set.` : `${place}: ${have} of ${size} for ${name}.`;
  },
  bank(view, move, first) {
    const { kind, value } = cardById(move.cardId);
    if (kind !== 'money') return `Tap this card, then Bank. It becomes ${money(value)} to pay with.`;
    return first ? `Tap ${money(value)} twice to bank it. Your bank pays when someone charges you.` : `Put ${money(value)} in your bank.`;
  },
  rent(view, move, first) {
    const { name } = COLORS[move.color];
    return first ? `Charge rent for ${name}. The fuller the set, the more they owe you.` : `Charge rent for ${name}${move.doubleIds?.length ? `, with ${ACTION_NAMES.doubleRent}` : ''}.`;
  },
  passGo: () => `Play ${ACTION_NAMES.passGo} to draw two more cards.`,
  birthday: () => `Play ${ACTION_NAMES.birthday}. Everyone gives you ${money(2)}.`,
  debtCollector: (view, move) => `Play ${ACTION_NAMES.debtCollector}. ${nameOf(view, move.targetId)} owes you ${money(5)}.`,
  slyDeal: (view, move) => `Play ${ACTION_NAMES.slyDeal} and take ${cardById(move.targetCardId).name} from ${nameOf(view, move.targetId)}.`,
  forcedDeal: (view, move) => `Play ${ACTION_NAMES.forcedDeal}: take ${cardById(move.targetCardId).name} and give ${cardById(move.myCardId).name}.`,
  dealBreaker: (view, move) => `Play ${ACTION_NAMES.dealBreaker} and take a whole finished set.`,
  house: (view, move) => `Put ${ACTION_NAMES.house} on your finished set. It adds ${money(3)} to the rent.`,
  hotel: (view, move) => `Put ${ACTION_NAMES.hotel} on the same set. It adds ${money(4)} to the rent.`,
  move: (view, move) => `Tap ${cardById(move.cardId).name} on the table and turn it to ${COLORS[move.color].name}. That costs no play.`,
  discard: () => 'You may keep seven cards. Tap the ones to throw away.',
  endTurn: (view, move, first) => (first ? `${view.playsLeft ? 'Nothing else is worth playing now.' : 'You have played three cards.'} Press End turn.` : 'Press End turn.'),
};

// `told` remembers which kinds of hint have been given. Returns { text, cardId, end }: the card to
// light up, or whether it is the end-turn button, and for a choice of colours which card and
// colour, and the cards on the table it is about.
export function hintFor(view, told) {
  if (view.phase !== 'playing') return null;
  const move = decide(view, 'hard');
  if (!move) {
    if (view.turn === view.you) return null;
    const who = nameOf(view, view.turn);
    return { text: told.has('wait') ? `${who} is playing.` : `${who} draws two cards and plays up to three, just like you.`, kind: 'wait' };
  }
  const kind = move.type === 'respond' ? move.action : move.type;
  const first = !told.has(kind);
  const text = move.type === 'respond' ? answer(view, move, first) : WORDS[kind](view, move, first);
  return { text, kind, color: move.color, moved: move.cardId, aims: [move.targetCardId, move.myCardId, kind === 'move' && move.cardId].filter(Boolean), cardId: move.type === 'respond' || kind === 'move' ? null : move.cardId, end: kind === 'endTurn' };
}
