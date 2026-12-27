import { useRef, useState } from 'react';
import { PACKS } from '@shared/cards.js';
import { useAppStore } from '../../store/useAppStore.js';
import DeckBox from '../../cards/solid/DeckBox.jsx';
import Turntable from '../../cards/solid/Turntable.jsx';
import { DeckMark, DeckProgress } from '../../packs/DeckMark.jsx';
import Icon from '../../ui/Icon.jsx';

const REST = [-24, -12];

// Every deck on a shelf. Tapping one makes it yours; the box beside them turns when dragged and opens when tapped.
export default function DecksTab({ onCards }) {
  const packId = useAppStore((s) => s.packId);
  const choosePack = useAppStore((s) => s.choosePack);
  const [wanted, setWanted] = useState(null); // the one being fetched
  const [opened, setOpened] = useState(false);
  const box = useRef(null);
  const pack = PACKS.find((p) => p.id === packId);

  function lid() { setOpened(!opened); box.current.turnTo(REST[0], opened ? REST[1] : -28); }
  async function pick(id) {
    if (id === packId) { lid(); return; }
    setWanted(id); setOpened(false);
    await choosePack(id);
    setWanted((w) => (w === id ? null : w));
  }
  return (
    <div className="decks-tab">
      <section className="decks-held">
        <Turntable key={packId} ref={box} className="held-box" label={`${pack.name} box, ${opened ? 'open' : 'closed'}`} onTap={lid} rest={REST} from={[-100, -12]}><DeckBox id={packId} open={opened} /></Turntable>
        <div className="held-text">
          <strong>{pack.name}</strong>
          <p className="held-about">{pack.about}</p>
          <button className="btn small home-deck" onClick={() => onCards(null)}>See cards <Icon name="right" size={15} /></button>
        </div>
      </section>
      <div className="glass shelf-boxes scroll-y">
        {PACKS.map((p) => (
          <button key={p.id} className={`shelf-box${p.id === (wanted || packId) ? ' on' : ''}`} data-deck={p.id} aria-pressed={p.id === packId} onClick={() => pick(p.id)}>
            <span className="box-thumb"><DeckBox id={p.id} still /><DeckMark id={p.id} /></span>
            <strong>{p.name}</strong>
          </button>
        ))}
        <DeckProgress />
      </div>
    </div>
  );
}
