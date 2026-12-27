import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MAX_PLAYERS, PACKS } from '@shared/cards.js';
import { useAppStore } from '../store/useAppStore.js';
import { leaveRoom } from '../net/connection.js';
import { inviteLink, onlyHere } from '../net/invite.js';
import { ask } from '../ui/ask.js';
import { useScreenOn } from '../ui/attention.js';
import { eventCardIds } from '../table/flight.js';
import { useShow } from '../table/useShow.js';
import { statusFor } from '../game/status.js';
import TableBoard from '../table/Table.jsx';
import CardViewer from '../cards/CardViewer.jsx';
import Reactions from '../game/Reactions.jsx';
import AwayBar from '../game/AwayBar.jsx';
import Stencils from '../cards/Stencils.jsx';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';
import Spinner from '../ui/Spinner.jsx';
import { QrCode } from '../ui/InviteSheet.jsx';

// A TV or tablet that shows the table to everybody round it. Nobody plays on it: the phones do that.
// `html.tv` makes everything larger, since it is read from across a room.
function useBigScreen() {
  useScreenOn(true);
  useLayoutEffect(() => {
    document.documentElement.classList.add('tv');
    return () => document.documentElement.classList.remove('tv');
  }, []);
}

// Out of the way until somebody touches the screen or moves a mouse.
function Tools() {
  const [awake, setAwake] = useState(true);
  const timer = useRef(null);
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const wake = () => { setAwake(true); clearTimeout(timer.current); timer.current = setTimeout(() => setAwake(false), 4000); };
    const onFull = () => setFull(!!document.fullscreenElement);
    wake();
    const heard = ['pointermove', 'pointerdown', 'keydown'];
    heard.forEach((e) => window.addEventListener(e, wake));
    document.addEventListener('fullscreenchange', onFull);
    return () => { clearTimeout(timer.current); heard.forEach((e) => window.removeEventListener(e, wake)); document.removeEventListener('fullscreenchange', onFull); };
  }, []);
  async function stop() {
    if (!(await ask('Stop showing the table?', { body: 'The phones show it instead.', yes: 'Stop' }))) return;
    if (document.fullscreenElement) document.exitFullscreen();
    leaveRoom();
  }
  return (
    <div className={`tv-tools${awake ? ' awake' : ''}`}>
      {document.fullscreenEnabled && <button className="btn secondary small" onClick={() => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}))}>{full ? 'Leave full screen' : 'Full screen'}</button>}
      <button className="btn secondary small" onClick={stop}>Stop showing the table</button>
    </div>
  );
}

export function SharedTable() {
  const view = useAppStore((s) => s.view);
  const { connectedMap, icons, tableTheme } = useAppStore();
  const [viewing, setViewing] = useState(null);
  const { quiet, dealing } = useShow(view);
  useBigScreen();
  return (
    <div className={`screen game-screen tv-game${dealing ? ' dealing' : ''}`}>
      <div className="table-wrap">
        <AwayBar view={view} />
        <TableBoard
          view={view}
          connectedMap={connectedMap}
          icons={icons}
          theme={tableTheme}
          onTarget={() => {}}
          valid={() => false}
          onView={setViewing}
          pendingText={view.pending ? statusFor(view) : null}
          quiet={quiet}
        />
      </div>
      <Tools />
      <CardViewer id={viewing} onClose={() => setViewing(null)} />
      <Reactions view={view} />
      <Stencils ids={eventCardIds(view)} />
    </div>
  );
}

export function SharedLobby() {
  const lobby = useAppStore((s) => s.lobby);
  const connected = useAppStore((s) => s.connected);
  useBigScreen();
  const { players, hostId, roomId, pack } = lobby;
  const host = players.find((p) => p.id === hostId);
  const link = inviteLink(roomId);
  return (
    <div className="screen tv-lobby">
      {!connected && <div className="away-bar" role="status"><Spinner /><span>Reconnecting…</span></div>}
      <section className="glass tv-join">
        <h1>Scan to join</h1>
        <QrCode text={link} />
        <p>or type this code at <b>{location.host}</b></p>
        <div className="room-code-btn">{roomId.split('').map((ch, i) => <span key={i} className="code-tile">{ch}</span>)}</div>
        {onlyHere && <p className="invite-warn">You opened the game on this computer only, so phones cannot reach it. Open the game at its shared address.</p>}
      </section>
      <section className="glass tv-players">
        <h2 className="gold-text">Third Set: {PACKS.find((p) => p.id === pack)?.name}</h2>
        <ul>
          <AnimatePresence initial={false}>
            {players.map((p) => (
              <motion.li key={p.id} layout className={p.connected ? '' : 'offline'} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <Avatar icon={p.icon} size="2.6em" /><strong>{p.name}</strong>
                {p.id === hostId && <span className="host-tag">HOST</span>}
                {p.bot && <span className="host-tag bot">COMPUTER</span>}
              </motion.li>
            ))}
          </AnimatePresence>
          {Array.from({ length: MAX_PLAYERS - players.length }, (_, i) => <li key={`free-${i}`} className="free"><i />Free seat</li>)}
        </ul>
        <p className="hint">{!host ? 'The first to join is the host' : players.length < 2 ? `${host.name} can add a computer player, or wait for others` : `${host.name} can start the game`}</p>
      </section>
      <Tools />
    </div>
  );
}
