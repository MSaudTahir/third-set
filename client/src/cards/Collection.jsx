import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buildDeck } from '@shared/cards.js';
import { ACTION_NAMES, cardById, COLORS, money } from '../packs/active.js';
import { FAVES_SHOWN, placeFave } from '../store/profile.js';
import { useAppStore } from '../store/useAppStore.js';
import Icon from '../ui/Icon.jsx';
import Sheet from '../ui/Sheet.jsx';
import { useSmall } from '../ui/useSmall.js';
import PackPicker from '../packs/PackPicker.jsx';
import CardFace from './CardFace.jsx';
import FaveSheet from './FaveSheet.jsx';
import SolidCard from './solid/SolidCard.jsx';
import Turntable from './solid/Turntable.jsx';

// Every card in the deck, one of each. Tapping a card shows it large, beside the shelves or in a sheet
// over them on a phone, and from there it can go on your home screen (FaveSheet). Card ids and what
// they are never change between packs, so the shelves are worked out once.
const SHELVES = (() => {
  const seen = new Map();
  for (const id of buildDeck()) {
    const c = cardById(id);
    const key = [c.kind, c.action, c.name, c.colors, c.value].join('|');
    if (seen.has(key)) seen.get(key).copies += 1; else seen.set(key, { id, copies: 1 });
  }
  const all = [...seen.values()].map((e) => ({ ...e, card: cardById(e.id) }));
  const of = (test) => all.filter((e) => test(e.card));
  const sets = Object.keys(COLORS).map((color) => ({ color, cards: of((c) => c.kind === 'property' && !c.wild && c.colors[0] === color) }));
  return [
    { key: 'sets', label: 'Sets', groups: sets },
    { key: 'wild', label: 'Wild', groups: [{ title: 'Wild cards', cards: of((c) => c.kind === 'property' && c.wild) }] },
    { key: 'actions', label: 'Actions', groups: [{ title: 'Actions', cards: of((c) => c.kind === 'action') }] },
    { key: 'rent', label: 'Rent', groups: [{ title: 'Rent', cards: of((c) => c.kind === 'rent') }] },
    { key: 'money', label: 'Money', groups: [{ title: 'Money', cards: of((c) => c.kind === 'money').sort((a, b) => a.card.value - b.card.value) }] },
  ];
})();
const COPIES = new Map(SHELVES.flatMap((s) => s.groups.flatMap((g) => g.cards.map((c) => [c.id, c.copies]))));

const nameOf = (card) => (card.action ? ACTION_NAMES[card.action] : card.name);

function kindOf(card) {
  if (card.kind === 'money') return 'Money';
  if (card.kind !== 'property') return `${card.kind === 'rent' ? 'Rent' : 'Action'}, or ${money(card.value)} in the bank`;
  if (card.colors === 'any') return 'Fits any set, worth nothing as payment';
  return `${card.colors.map((c) => COLORS[c].name).join(' or ')}, worth ${money(card.value)}`;
}

// One card up close, and what you can do with it.
function OpenCard({ id, mine, onHome, titled }) {
  const table = useRef(null);
  const card = cardById(id);
  return (
    <div className="col-open">
      <Turntable ref={table} className="col-big" label={nameOf(card)} from={[-35, 0]} onTap={() => table.current.flip()}><SolidCard card={card} /></Turntable>
      <div className="col-about">
        {titled && <strong>{nameOf(card)}</strong>}
        <span>{kindOf(card)}</span>
        <span>{COPIES.get(id) > 1 ? `${COPIES.get(id)} in the deck` : 'Only one in the deck'}</span>
        <button className="btn secondary small fave-btn" onClick={onHome}><Icon name={mine ? 'minus' : 'house'} size={15} /> {mine ? 'Take off home screen' : 'Put on home screen'}</button>
      </div>
    </div>
  );
}

export default function Collection({ faves, startSlot = null, onFaves, onClose }) {
  const packId = useAppStore((s) => s.packId);
  const choosePack = useAppStore((s) => s.choosePack);
  const small = useSmall();
  const [picked, setPicked] = useState(startSlot === null ? null : faves[startSlot]);
  const [at, setAt] = useState('sets');       // the shelf you are looking at
  const [placing, setPlacing] = useState(false); // choosing which home card makes way
  const openId = picked || (small ? null : SHELVES[0].groups[0].cards[0].id); // beside the shelves there is always one out
  const shelf = useRef(null);
  const close = useRef(null);
  const sent = useRef(false); // a tab was pressed: it stays lit until you scroll by hand

  useEffect(() => {
    const before = document.activeElement;
    close.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); }; // sheets over this one answer first
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function jump(key) {
    sent.current = true;
    setAt(key);
    shelf.current.querySelector(`[data-shelf="${key}"]`).scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  // The line that decides moves down the window as the list goes by, so the last shelves, which can
  // never reach the top, still get their turn.
  function look() {
    if (sent.current) return;
    const el = shelf.current, box = el.getBoundingClientRect();
    const line = box.top + 8 + (el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)) * (box.height - 16);
    const here = [...el.querySelectorAll('[data-shelf]')].findLast((s) => s.getBoundingClientRect().top <= line);
    if (here) setAt(here.dataset.shelf);
  }
  const byHand = () => { sent.current = false; };

  const mine = faves.includes(openId);
  const onHome = () => { if (mine) onFaves(faves.filter((id) => id !== openId)); else setPlacing(true); };

  const shelves = useMemo(() => SHELVES.map((s) => (
    <section key={s.key} data-shelf={s.key} className="col-shelf">
      {s.groups.map((g) => (
        <div key={g.color || g.title} className={`col-group${g.cards.length > 4 ? ' wide' : ''}`}>
          <h3>{g.color && <i style={{ background: COLORS[g.color].hex }} />}{g.color ? COLORS[g.color].name : g.title}<small>{g.cards.reduce((n, c) => n + c.copies, 0)} cards</small></h3>
          <div className="col-cards">
            {g.cards.map(({ id }) => (
              <button key={id} data-pick={id} className="col-card" title={nameOf(cardById(id))} onClick={() => setPicked(id)}>
                <CardFace card={cardById(id)} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )), [packId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div className="collection" role="dialog" aria-modal="true" aria-label="The deck" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
      <motion.div className="col-frame" initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: 16 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }}>
        <header className="col-head">
          <h2>The deck</h2>
          <PackPicker compact value={packId} onPick={choosePack} />
          <button ref={close} className="btn ghost icon" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        </header>

        <div className="col-main">
          <nav className="col-jump" aria-label="Jump to">
            {SHELVES.map((s) => <button key={s.key} aria-current={at === s.key || undefined} onClick={() => jump(s.key)}>{s.label}</button>)}
          </nav>
          <div className="col-shelves scroll-y" ref={shelf} onScroll={look} onWheel={byHand} onTouchMove={byHand} onPointerDown={byHand} onKeyDown={byHand}>
            {!small && <style>{`[data-pick="${openId}"]{outline:3px solid var(--gold-2);outline-offset:2px}`}</style>}
            {shelves}
          </div>
        </div>

        {!small && <aside className="col-side"><OpenCard key={openId} id={openId} mine={mine} onHome={onHome} titled /></aside>}
      </motion.div>
      <AnimatePresence>
        {small && openId && <Sheet key="card" title={nameOf(cardById(openId))} className="card-sheet" onClose={() => setPicked(null)}><OpenCard id={openId} mine={mine} onHome={onHome} /></Sheet>}
      </AnimatePresence>
      <AnimatePresence>
        {placing && <FaveSheet key="fave" id={openId} faves={faves} onPlace={(slot) => onFaves(placeFave(faves, openId, slot))} onClose={() => setPlacing(false)} />}
      </AnimatePresence>
    </motion.div>
  );
}
