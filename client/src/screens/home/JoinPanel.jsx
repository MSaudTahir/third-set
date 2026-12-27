import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MAX_PLAYERS } from '@shared/cards.js';
import { useAppStore, waitingOn } from '../../store/useAppStore.js';
import { send } from '../../net/connection.js';
import Avatar from '../../ui/Avatar.jsx';
import Icon from '../../ui/Icon.jsx';
import Spinner from '../../ui/Spinner.jsx';
import { me } from './me.js';

// A code from a friend, or a game that is open to anyone.
export default function JoinPanel({ title, startCode, asMe, onTable }) {
  const roomList = useAppStore((s) => s.roomList);
  const connected = useAppStore((s) => s.connected);
  const asked = useAppStore((s) => waitingOn(s)?.msg);
  const joining = asked?.type === 'joinRoom' && asked.roomId;
  const [code, setCode] = useState(startCode);
  const codeBox = useRef(null);
  const joinRoom = (roomId) => asMe(() => send({ type: 'joinRoom', roomId, ...me() }));
  function joinByCode() {
    if (code.trim().length < 4) { codeBox.current.focus(); return; }
    joinRoom(code.trim());
  }

  return (
    <section className="glass home-panel join-panel">
      {title && <h2>{title}</h2>}
      <div className="join-row">
        <input
          ref={codeBox}
          id="code-input"
          className="field code"
          type="text"
          maxLength={4}
          placeholder="CODE"
          aria-label="Room code"
          autoComplete="off"
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => { if (e.key === 'Enter' && connected) joinByCode(); }}
        />
        <button className="btn secondary" onClick={joinByCode} disabled={!connected || !!asked}>{joining && joining === code.trim() && <Spinner />} {code.trim().length < 4 ? 'Enter a code' : 'Join'}</button>
      </div>
      <button className="btn ghost small block tv-btn" onClick={() => onTable(code.trim())}><Icon name="tv" size={17} /> Use this screen as the table</button>
      <AnimatePresence mode="wait">
        {roomList.length === 0 ? (
          <motion.p key="empty" className="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            No open games
          </motion.p>
        ) : (
          <motion.div key="list" className="room-rows scroll-y">
            <AnimatePresence>
              {roomList.map((r) => (
                <motion.div key={r.roomId} className="room-row" layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }}>
                  <Avatar icon={r.hostIcon} size={34} />
                  <div className="room-row-name">
                    <strong>{r.hostName}'s game</strong>
                    <span className="room-sub">
                      <span className="seat-pips">
                        {Array.from({ length: MAX_PLAYERS }, (_, i) => <i key={i} className={i < r.playerCount ? 'on' : ''} />)}
                      </span>
                      {r.playerCount}/{MAX_PLAYERS} · <code>{r.roomId}</code>
                    </span>
                  </div>
                  <button className="btn secondary small" onClick={() => joinRoom(r.roomId)} disabled={!connected || !!asked}>{joining === r.roomId ? <Spinner /> : 'Join'}</button>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
