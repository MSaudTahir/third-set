// What each player did on their latest turn, in a few words, gathered from the events as they come.
import { ACTION_NAMES, cardById, money } from '../packs/active.js';

// `moves` is { pid: { turnNo, did: [text] } }; returns the same thing with this view's plays added.
export function addMoves(moves, view) {
  const pid = view.turn, nameOf = (id) => (id === view.you ? 'you' : view.players.find((p) => p.id === id)?.name);
  const did = [];
  for (const ev of view.events || []) {
    if (ev.type === 'action' && ev.pid === pid) did.push(`${ACTION_NAMES[ev.action] || ev.action}${ev.targetId ? ` on ${nameOf(ev.targetId)}` : ''}`);
    if (ev.type === 'cardsMoved' && ev.to.zone === 'hand') return moves[pid] ? { ...moves, [pid]: { ...moves[pid], did: moves[pid].did.slice(0, -1) } } : moves; // taken back
    if (ev.type !== 'cardsMoved' || ev.from.zone !== 'hand' || ev.from.pid !== pid) continue;
    const card = cardById(ev.cardIds[0]);
    if (ev.to.zone === 'bank') did.push(`banked ${money(card.value)}`);
    if (ev.to.zone === 'property') did.push(card.action ? ACTION_NAMES[card.action] : card.name);
  }
  if (!did.length) return moves;
  const same = moves[pid]?.turnNo === view.turnNo;
  return { ...moves, [pid]: { turnNo: view.turnNo, did: same ? [...moves[pid].did, ...did] : did } };
}
