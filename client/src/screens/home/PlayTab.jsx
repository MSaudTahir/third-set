import { motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../../ui/Icon.jsx';
import Logo from '../../ui/Logo.jsx';
import { useSmall } from '../../ui/useSmall.js';
import Faves from './Faves.jsx';
import HostPanel from './HostPanel.jsx';
import JoinPanel from './JoinPanel.jsx';
import { lastGame } from './story.js';

const TITLES = { host: 'New game', join: 'Join a game' };

// `asMe(fn)` runs fn once you have a name, asking for one first if need be. A phone has two buttons,
// each opening a screen of its own (`going`: 'host', 'join' or null); anything bigger shows both.
export default function PlayTab({ startCode, asMe, online, going, onGo, onCards, onTable }) {
  const small = useSmall();
  const last = useAppStore((s) => s.profile.last);
  const openGames = useAppStore((s) => s.roomList.length);
  const host = <HostPanel title={small ? '' : 'Start a game'} asMe={asMe} online={online} />;
  const join = <JoinPanel key={startCode} title={small ? '' : 'Join a game'} startCode={startCode} asMe={asMe} onTable={onTable} />;

  if (small && going) {
    return (
      <motion.div key={going} className="play-screen" initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.3, 1] }}>
        <header><button className="btn ghost icon" onClick={() => onGo(null)} aria-label="Back"><Icon name="left" size={20} /></button><h1>{TITLES[going]}</h1></header>
        <div className="scroll-y">{going === 'host' ? host : join}</div>
      </motion.div>
    );
  }
  return (
    <div className={`play-tab${small ? ' small' : ''}`}>
      <section className="play-hero">
        <Logo />
        {last && <p className="home-line">{lastGame(last)}</p>}
        <Faves onOpen={onCards} />
      </section>
      {small ? (
        <div className="go-row">
          <button className="btn go-host" onClick={() => onGo('host')}><Icon name="cards" size={26} /> Host a game</button>
          <button className="btn secondary go-join" onClick={() => onGo('join')}><Icon name="people" size={26} /> Join a game{openGames > 0 && <small>{openGames} open</small>}</button>
        </div>
      ) : (
        <div className="play-side scroll-y">
          {host}
          {join}
        </div>
      )}
    </div>
  );
}
