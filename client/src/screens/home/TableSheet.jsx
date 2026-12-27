import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useAppStore, useWaiting } from '../../store/useAppStore.js';
import { beTable } from '../../net/connection.js';
import Icon from '../../ui/Icon.jsx';
import Spinner from '../../ui/Spinner.jsx';

// Makes this browser the table: a new one, or one that people are already at.
export default function TableSheet({ startCode, onClose }) {
  const connected = useAppStore((s) => s.connected);
  const waiting = useWaiting('openTable', 'watch');
  const [code, setCode] = useState(startCode);
  const first = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    first.current.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); before?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const off = !connected || waiting;
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div className="modal-sheet table-sheet" role="dialog" aria-modal="true" aria-label="Use this screen as the table" initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 24 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }}>
        <header><h2>Use this screen as the table</h2><button className="btn ghost icon" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button></header>
        <p>Everybody plays from a phone, which shows only their hand.</p>
        <button ref={first} className="btn block big" disabled={off} onClick={() => beTable()}>{waiting && <Spinner />} Open a new table</button>
        <form className="join-row" onSubmit={(e) => { e.preventDefault(); if (code.length === 4) beTable(code); }}>
          <input className="field code" type="text" maxLength={4} placeholder="CODE" aria-label="Code of a game that is already open" autoComplete="off" autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value.trim().toUpperCase())} />
          <button className="btn secondary" disabled={off || code.length < 4}>Show an open game</button>
        </form>
      </motion.div>
    </motion.div>
  );
}
