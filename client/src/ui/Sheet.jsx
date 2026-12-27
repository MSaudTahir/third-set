import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, useDragControls, useIsPresent } from 'framer-motion';
import { useSmall } from './useSmall.js';
import Icon from './Icon.jsx';

// Sheets can sit on each other: only the top one answers to Escape.
const open = [];
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !open.length) return;
  e.stopImmediatePropagation();
  open.at(-1).current();
}, true);

// Something opened over the page: up from the bottom of a phone, where its top can also be pulled
// down to put it away, and in the middle of anything bigger. Put it inside an AnimatePresence.
export default function Sheet({ title, className = '', onClose, children }) {
  const small = useSmall();
  const drag = useDragControls();
  const here = useIsPresent(); // false while it leaves: it no longer takes taps or Escape
  const shut = useRef(null);
  const leave = useRef(onClose);
  leave.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    shut.current.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!here) return undefined;
    open.push(leave);
    return () => { open.splice(open.indexOf(leave), 1); };
  }, [here]);
  const away = small ? { y: window.innerHeight } : { y: 26, opacity: 0, scale: 0.96 };
  return createPortal(
    <motion.div className="sheet-back" style={{ pointerEvents: here ? 'auto' : 'none' }} initial={{ backgroundColor: 'rgba(6,9,20,0)' }} animate={{ backgroundColor: 'rgba(6,9,20,0.66)' }} exit={{ backgroundColor: 'rgba(6,9,20,0)' }} transition={{ duration: 0.22 }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.section
        className={`sheet ${className}`} role="dialog" aria-modal="true" aria-label={title}
        initial={away} animate={{ y: 0, opacity: 1, scale: 1 }} exit={away}
        transition={small ? { type: 'spring', stiffness: 380, damping: 38 } : { duration: 0.2, ease: [0.2, 0.8, 0.3, 1] }}
        drag={small ? 'y' : false} dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, { offset, velocity }) => { if (offset.y > 110 || velocity.y > 500) onClose(); }}
      >
        <header onPointerDown={(e) => { if (small && !e.target.closest('button')) drag.start(e); }}>
          <h2>{title}</h2>
          <button ref={shut} className="btn ghost icon" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        </header>
        {children}
      </motion.section>
    </motion.div>,
    document.body,
  );
}
