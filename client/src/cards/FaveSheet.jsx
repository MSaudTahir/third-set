import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cardById } from '../packs/active.js';
import { FAVES_SHOWN } from '../store/profile.js';
import Sheet from '../ui/Sheet.jsx';
import CardFace from './CardFace.jsx';

const MOVE = { type: 'spring', stiffness: 260, damping: 26 };

// Which of the three on your home screen makes way for this card. The card goes to the place you tap,
// the old one drops out of it, and the sheet closes behind them.
export default function FaveSheet({ id, faves: now, onPlace, onClose }) {
  const [faves] = useState(now); // as they were when this opened
  const [put, setPut] = useState(null); // { slot, x, y, scale }: the place chosen, and the way there
  const held = useRef(null);
  function place(slot, e) {
    if (put) return;
    const from = held.current.getBoundingClientRect(), to = e.currentTarget.getBoundingClientRect();
    setPut({ slot, x: to.left + to.width / 2 - from.left - from.width / 2, y: to.top + to.height / 2 - from.top - from.height / 2, scale: to.width / from.width });
    onPlace(slot);
    setTimeout(onClose, 900);
  }
  return (
    <Sheet title={faves.length < FAVES_SHOWN ? 'Where should it go?' : 'Swap with which card?'} className="fave-sheet" onClose={onClose}>
      <div className="fave-new">
        <motion.span ref={held} className="card" initial={false} animate={put ? { x: put.x, y: put.y, scale: put.scale } : { x: 0, y: 0, scale: 1 }} transition={MOVE}><CardFace card={cardById(id)} /></motion.span>
      </div>
      <div className="fave-row">
        {Array.from({ length: FAVES_SHOWN }, (_, i) => {
          const old = faves[i];
          const open = i <= faves.length; // the next free place, never one with a gap before it
          return (
            <button key={i} className="fave-place" disabled={!open} aria-label={old ? `Swap with ${cardById(old).name}` : 'Empty place'} onClick={(e) => place(i, e)}>
              {old && <motion.span className="card" initial={false} animate={put?.slot === i ? { y: 90, rotate: 14, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.3 }}><CardFace card={cardById(old)} /></motion.span>}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
