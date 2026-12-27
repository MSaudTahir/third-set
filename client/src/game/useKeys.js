// Playing from a keyboard. The arrows go through whatever can be chosen right now: your hand, the
// colours, the cards on the table a move could be aimed at, the cards to pay with, or the buttons that
// answer someone. Enter or space presses it (ui/press.js), and a few letters do the rest.
import { useEffect, useRef } from 'react';

const all = (css) => [...document.querySelectorAll(css)].filter((el) => el.getClientRects().length);
const OPEN = '.modal-backdrop, .howto, .card-viewer, .win-overlay, .react-pop'; // these have keys of their own

// What the arrows move through, the nearest question first.
function choices() {
  const tiles = all('.pick-tile');
  if (tiles.length) return tiles;
  const aims = all('.table-scene.choosing .targetable');
  if (aims.length && !all('.pay-tray').length) return aims;
  const answers = all('.action-dock.asking .ab-body .btn:not(:disabled)');
  if (all('.pay-tray').length) return [...all('.pay-card .card'), ...answers];
  if (answers.length || document.querySelector('.action-dock.asking')) return document.querySelector('.action-dock.discarding') ? [...all('.hand-slot'), ...answers] : answers;
  return all('.hand-slot');
}
// Where to start: the main answer if there is one, otherwise the first choice.
const main = (list) => list.find((el) => el.matches('.btn:not(.ghost, .double, .danger)')) || list[0];

export function useKeys({ question, onCancel, onBank, onEnd, onUndo, onView }) {
  const now = useRef({});
  now.current = { onCancel, onBank, onEnd, onUndo, onView };
  const byKey = useRef(false); // the last thing they did was press a key
  const at = useRef(0);        // where in the hand they were, for when that card is gone

  useEffect(() => {
    const cardAt = () => { const el = document.activeElement; return el.dataset.cardId || (el.matches('.hand-slot') && el.querySelector('[data-card-id]').dataset.cardId); };
    function onKey(e) {
      if (e.target.closest?.('input, textarea') || document.querySelector(OPEN)) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const command = e.metaKey || e.ctrlKey || e.altKey;
      const undo = command ? key === 'z' && !e.shiftKey && !e.altKey : key === 'u';
      if (command && !undo) return;
      byKey.current = true;
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key];
      if (step) {
        const list = choices();
        if (!list.length) return;
        e.preventDefault();
        const i = list.indexOf(document.activeElement);
        const inHand = list[0].matches('.hand-slot');
        const next = i >= 0 ? list[(i + step + list.length) % list.length] : inHand ? list[Math.min(at.current, list.length - 1)] : main(list);
        if (next.matches('.hand-slot')) at.current = list.indexOf(next);
        next.focus();
        return;
      }
      if (e.repeat) return;
      const id = cardAt();
      if (key === 'Escape') now.current.onCancel();
      else if (undo) { e.preventDefault(); now.current.onUndo(); }
      else if (key === 'e') now.current.onEnd();
      else if (key === 'b' && id) now.current.onBank(id);
      else if (key === 'v' && id) now.current.onView(id);
    }
    const touched = () => { byKey.current = false; };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', touched, true);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', touched, true); };
  }, []);

  // Your own next question takes the focus with it, for someone at the keyboard. Being asked to answer
  // another player does not: a key meant for something else must not answer for you.
  useEffect(() => {
    if (!byKey.current || !question) return undefined;
    document.activeElement.blur(); // until the answers are there, a quick second press does nothing
    const t = setTimeout(() => { const list = choices(); if (list.length) main(list).focus(); }, 220);
    return () => clearTimeout(t);
  }, [question]);
}
