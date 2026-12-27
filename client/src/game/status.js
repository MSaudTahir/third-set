import { ACTION_NAMES, money } from '../packs/active.js';

// What the table is waiting for, in a sentence.
export function statusFor(view) {
  const nameOf = (pid) => view.players.find((p) => p.id === pid)?.name;
  const { pending } = view;
  if (pending) {
    const waiting = Object.entries(pending.targets).filter(([, t]) => t.status !== 'done').map(([pid]) => nameOf(pid)).join(', ');
    return `${nameOf(pending.actor)} played ${ACTION_NAMES[pending.type] || pending.type}${pending.amount ? ` for ${money(pending.amount)}` : ''} — waiting on ${waiting}`;
  }
  if (view.turn === view.you) return `Your turn — ${view.playsLeft} play${view.playsLeft === 1 ? '' : 's'} left`;
  return `${nameOf(view.turn)}'s turn`;
}
