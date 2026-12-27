import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Spinner from '../../ui/Spinner.jsx';
import { MAX_PLAYERS } from '@shared/cards.js';
import { useAppStore, waitingOn } from '../../store/useAppStore.js';
import { practise, send } from '../../net/connection.js';
import PackPicker from '../../packs/PackPicker.jsx';
import Avatar from '../../ui/Avatar.jsx';
import Icon from '../../ui/Icon.jsx';
import Logo from '../../ui/Logo.jsx';
import Faves from './Faves.jsx';
import { lastGame } from './story.js';

// `asMe(fn)` runs fn once you have a name, asking for one first if need be.
export default function PlayTab({ startCode, asMe, online, onCards, onTable }) {
  const roomList = useAppStore((s) => s.roomList);
  const connected = useAppStore((s) => s.connected);
  const packId = useAppStore((s) => s.packId);
  const choosePack = useAppStore((s) => s.choosePack);
  const last = useAppStore((s) => s.profile.last);
  const showHelp = useAppStore((s) => s.showHelp);
  const isNew = useAppStore((s) => !s.learned && !s.profile.games);
  const asked = useAppStore((s) => waitingOn(s)?.msg);
  const hosting = asked?.type === 'hostGame';
  const joining = asked?.type === 'joinRoom' && asked.roomId;
  const [code, setCode] = useState(startCode);
  const [kind, setKind] = useState('open'); // who you play with: 'open', 'code' or 'computer'
  const rival = useAppStore((s) => s.rival);
  const setRival = useAppStore((s) => s.setRival);
  const codeBox = useRef(null);

  const me = () => { const { name, icon } = useAppStore.getState(); return { name, icon }; };
  const host = () => asMe(() => send({ type: 'hostGame', ...me(), isPublic: kind === 'open', pack: packId }));
  const alone = () => asMe(() => practise({ ...me(), ...rival, pack: packId }));
  const learn = () => asMe(() => practise({ ...me(), guide: true, pack: packId }));
  const joinRoom = (roomId) => asMe(() => send({ type: 'joinRoom', roomId, ...me() }));
  function joinByCode() {
    if (code.trim().length < 4) { codeBox.current.focus(); return; }
    joinRoom(code.trim());
  }

  return (
    <div className="play-tab">
      <section className="play-hero">
        <Logo />
        {last && <p className="home-line">{lastGame(last)}</p>}
        <div className="how-row">
          {isNew && <button className="btn small learn-btn" onClick={learn}>First game with hints</button>}
          <button className="btn ghost small how-btn" onClick={() => showHelp(true)}>How to play</button>
        </div>
        <Faves onOpen={onCards} />
      </section>

      <div className="play-side scroll-y">
        <section className="glass home-panel">
          <h2>Start a game</h2>
          <PackPicker value={packId} onPick={choosePack} />
          <div className="seg vis-seg">
            {[['open', 'globe', 'Anyone'], ['code', 'lock', 'Code only'], ['computer', 'computer', 'Computer']].map(([id, icon, label]) => (
              <button key={id} className={kind === id ? 'on' : ''} aria-pressed={kind === id} onClick={() => setKind(id)}><Icon name={icon} size={15} /> {label}</button>
            ))}
          </div>
          {kind === 'computer' && (
            <div className="rival-row">
              <div className="seg tiny" role="group" aria-label="Computer players">
                {[1, 2, 3, 4].map((n) => <button key={n} className={rival.count === n ? 'on' : ''} aria-pressed={rival.count === n} aria-label={`${n} computer player${n > 1 ? 's' : ''}`} onClick={() => setRival({ count: n })}>{n}</button>)}
              </div>
              <span>{rival.count > 1 ? 'opponents' : 'opponent'}</span>
              <div className="seg tiny" role="group" aria-label="How well they play">
                {[['easy', 'Easy'], ['hard', 'Hard']].map(([id, label]) => <button key={id} className={rival.level === id ? 'on' : ''} aria-pressed={rival.level === id} onClick={() => setRival({ level: id })}>{label}</button>)}
              </div>
            </div>
          )}
          {kind === 'computer' ? <button className="btn block big" onClick={alone}>Play the computer</button> : <button className="btn block big" onClick={host} disabled={!connected || !!asked}>{hosting && <Spinner />} {connected ? 'Host a game' : online ? 'Connecting…' : 'You are offline'}</button>}
        </section>

        <section className="glass home-panel">
          <h2>Join a game</h2>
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
      </div>
    </div>
  );
}
