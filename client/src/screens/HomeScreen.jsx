import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import { practise, send } from '../net/connection.js';
import { offerInstall, useInstall } from '../net/install.js';
import Collection from '../cards/Collection.jsx';
import { useSmall } from '../ui/useSmall.js';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';
import NameDialog from '../ui/NameDialog.jsx';
import DecksTab from './home/DecksTab.jsx';
import { STARTER_FAVES } from './home/Faves.jsx';
import HelpSheet from './home/HelpSheet.jsx';
import { me } from './home/me.js';
import PlayTab from './home/PlayTab.jsx';
import TableSheet from './home/TableSheet.jsx';
import ProfileTab from './home/ProfileTab.jsx';

function useOnline() {
  return useSyncExternalStore((fn) => {
    window.addEventListener('online', fn);
    window.addEventListener('offline', fn);
    return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); };
  }, () => navigator.onLine);
}

// Home is three screens that each fit the window: play, decks, and you. The tabs sit along the
// bottom on a phone and along the top anywhere wider.
export default function HomeScreen() {
  const [tab, setTab] = useState('play');
  const [deck, setDeck] = useState(null);     // the open collection: { slot }, the card it was opened from
  const [asking, setAsking] = useState(null); // the name dialog: { then }, what to do once there is a name
  const [going, setGoing] = useState(null);   // on a phone, the screen a button on the play tab opened: 'host' or 'join'
  const [helping, setHelping] = useState(false);
  const [table, setTable] = useState(null);   // making this browser the table: the code typed so far, if any
  const [asked, setAsked] = useState(() => !!useAppStore.getState().asTable); // a table has no name
  const connected = useAppStore((s) => s.connected);
  const name = useAppStore((s) => s.name);
  const icon = useAppStore((s) => s.icon);
  const opened = useAppStore((s) => s.opened);
  const profile = useAppStore((s) => s.profile);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const online = useOnline();
  const small = useSmall();
  const isNew = useAppStore((s) => !s.learned && !s.profile.games);
  const showHelp = useAppStore((s) => s.showHelp);
  const away = small && tab === 'play' && going;
  const how = useInstall();

  // Opened from an invite: straight to that table, once there is a name and a line.
  const invited = useAppStore((s) => s.invited);
  const [code, setCode] = useState('');
  useEffect(() => {
    if (!invited || !connected || !opened) return;
    useAppStore.setState({ invited: '' });
    setAsked(true);
    setGoing('join');
    setCode(invited); // also typed in for them, in case they close the name dialog
    asMe(() => { const s = useAppStore.getState(); send({ type: 'joinRoom', roomId: invited, name: s.name, icon: s.icon }); });
  }, [invited, connected, opened]); // eslint-disable-line react-hooks/exhaustive-deps

  // First visit: say hello once the opening is over.
  if (opened && !asked && !invited) { setAsked(true); if (!name) setAsking({}); }
  const asMe = (then) => { if (name) then(); else setAsking({ then }); };
  const learn = () => asMe(() => practise({ ...me(), guide: true, pack: useAppStore.getState().packId }));
  useEffect(() => {
    if (!away) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setGoing(null); }; // whatever is open over it answers first
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [away]);
  const onCards = (slot) => setDeck({ slot });

  return (
    <div className={`screen home-screen${away ? ' away' : ''}`}>
      <header className="home-top">
        <span className={`conn-pill${connected ? ' on' : ''}`}><span className="conn-dot" />{connected ? 'Connected' : online ? 'Connecting…' : 'Offline'}</span>
        {offerInstall(how) && tab !== 'you' && <button className="btn ghost small get-app" onClick={() => setTab('you')}>Get the app</button>}
        {tab === 'play' && <button className={`btn ghost small help-btn${isNew ? ' new' : ' icon'}`} aria-label={isNew ? undefined : 'How to play'} onClick={() => (isNew ? setHelping(true) : showHelp(true))}><Icon name="help" size={18} />{isNew && ' New here?'}</button>}
      </header>

      <main className="home-main">
        <motion.div key={tab} className="home-tab" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          {tab === 'play' && <PlayTab startCode={code} asMe={asMe} online={online} going={going} onGo={setGoing} onCards={onCards} onTable={setTable} />}
          {tab === 'decks' && <DecksTab onCards={onCards} />}
          {tab === 'you' && <ProfileTab />}
        </motion.div>
      </main>

      <nav className="home-tabs" aria-label="Home">
        {[['play', 'Play', <Icon key="i" name="dice" size={20} />], ['decks', 'Decks', <Icon key="i" name="cards" size={20} />], ['you', name || 'Profile', <Avatar key="i" icon={icon} size={22} />]].map(([id, label, picture]) => (
          <button key={id} data-tab={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{picture}<span>{label}</span></button>
        ))}
      </nav>

      <AnimatePresence>
        {deck && (
          <Collection
            faves={profile.faves || STARTER_FAVES}
            startSlot={deck.slot}
            onFaves={(next) => updateProfile((p) => ({ ...p, faves: next }))}
            onClose={() => setDeck(null)}
          />
        )}
        {asking && <NameDialog key="name" then={asking.then} onTable={() => { setAsking(null); setTable(''); }} onClose={() => setAsking(null)} />}
        {helping && <HelpSheet key="help" onLearn={learn} onClose={() => setHelping(false)} />}
        {table !== null && <TableSheet key="table" startCode={table} onClose={() => setTable(null)} />}
      </AnimatePresence>
    </div>
  );
}
