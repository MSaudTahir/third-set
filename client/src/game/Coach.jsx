import { useEffect, useRef, useState } from 'react';

// The guided game's next step. It has a place of its own above your hand, always the same height, so
// the table never moves. The words come from guide.js.
export function useHint(view, on) {
  const [guide, setGuide] = useState(null);
  const [hint, setHint] = useState(null);
  const told = useRef(new Set());
  useEffect(() => { if (on && !guide) import('./guide.js').then((m) => setGuide(m)).catch(() => {}); }, [on, guide]);
  useEffect(() => {
    if (!on || !guide || !view) { setHint(null); return; }
    const next = guide.hintFor(view, told.current);
    // While the other one plays, what was said about it stays.
    setHint((was) => (was && next && was.kind === 'wait' && next.kind === 'wait' ? was : next));
    if (next) told.current.add(next.kind);
  }, [view, on, guide]);
  return on ? hint : null;
}

export default function Coach({ text }) {
  return <div className="coach" role="status">{text && <p key={text}>{text}</p>}</div>;
}
