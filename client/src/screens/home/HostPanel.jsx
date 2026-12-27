import { useState } from 'react';
import { PACKS } from '@shared/cards.js';
import { useAppStore, waitingOn } from '../../store/useAppStore.js';
import { practise, send } from '../../net/connection.js';
import PackPicker from '../../packs/PackPicker.jsx';
import Icon from '../../ui/Icon.jsx';
import Spinner from '../../ui/Spinner.jsx';
import { me } from './me.js';

// Pick a deck and who you play with, then open the table. `asMe` is explained in PlayTab.
export default function HostPanel({ title, asMe, online }) {
  const connected = useAppStore((s) => s.connected);
  const packId = useAppStore((s) => s.packId);
  const choosePack = useAppStore((s) => s.choosePack);
  const asked = useAppStore((s) => waitingOn(s)?.msg);
  const hosting = asked?.type === 'hostGame';
  const [kind, setKind] = useState('open'); // who you play with: 'open', 'code' or 'computer'
  const rival = useAppStore((s) => s.rival);
  const setRival = useAppStore((s) => s.setRival);
  const host = () => asMe(() => send({ type: 'hostGame', ...me(), isPublic: kind === 'open', pack: packId }));
  const alone = () => asMe(() => practise({ ...me(), ...rival, pack: packId }));

  return (
    <section className="glass home-panel host-panel">
      {title && <h2>{title}</h2>}
      <PackPicker value={packId} onPick={choosePack} />
      <p className="held-about">{PACKS.find((p) => p.id === packId).about}</p>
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
  );
}
