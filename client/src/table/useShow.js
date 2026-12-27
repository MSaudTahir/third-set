import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAppStore } from '../store/useAppStore.js';
import { clearFlights, dealHands, isOpening, reducedMotion, runFlights, stageLeft } from './flight.js';
import { runMoments } from './moments.js';
import { showTurn } from './turns.js';

// Plays out what the server says happened, once React has committed the new view: cards fly, the turn
// passes. `quiet` is true while a card is shown off or a turn announced, so nothing else is said.
export function useShow(view) {
  const [quiet, setQuiet] = useState(false);
  const quietTimer = useRef({ until: 0 });
  function hush(ms) {
    const q = quietTimer.current;
    const until = performance.now() + ms;
    if (ms <= 0 || until <= q.until) return;
    q.until = until;
    clearTimeout(q.t);
    setQuiet(true);
    q.t = setTimeout(() => setQuiet(false), ms);
  }

  const seenView = useRef(null);
  const [dealing, setDealing] = useState(() => isOpening(view) && !reducedMotion());
  useLayoutEffect(() => {
    if (view && seenView.current) {
      const before = seenView.current;
      const landed = runFlights(view);
      runMoments(before, view, landed);
      hush(Math.max(stageLeft(), showTurn(before, view, landed)));
    }
    seenView.current = view;
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new game opens with the deal, once the table and the hand have settled into their sizes.
  useEffect(() => {
    const t = dealing && setTimeout(() => { const now = useAppStore.getState().view; const dealt = dealHands(now); hush(Math.max(dealt, showTurn(null, now, dealt))); setDealing(false); }, 380);
    return () => { clearTimeout(t); clearTimeout(quietTimer.current.t); clearFlights(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { quiet, dealing };
}
