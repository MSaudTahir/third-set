import { useLayoutEffect } from 'react';
import { money } from '../packs/active.js';
import { bankTotal } from '../table/bank.js';
import Icon from '../ui/Icon.jsx';

// Above your hand while the table is on another screen. Your bank is still here to drop a card on;
// everything else lies past the top edge, so cards you play leave that way and cards you draw come in.
export default function HandRoom({ view, me, text, big, onTable }) {
  // The hand has the phone to itself, so its cards are bigger (`big`, unless you are paying). It measures itself again on a resize.
  useLayoutEffect(() => {
    if (!big) return undefined;
    const { style } = document.documentElement;
    const fit = () => style.setProperty('--card-w', `${Math.round(Math.min(innerWidth * 0.56, innerHeight * 0.36, 260))}px`);
    const again = () => window.dispatchEvent(new Event('resize'));
    window.addEventListener('resize', fit, true); // before the hand hears of it
    again();
    return () => { window.removeEventListener('resize', fit, true); style.removeProperty('--card-w'); again(); };
  }, [big]);
  const away = ['deck', 'discard', ...view.players.flatMap(({ id }) => [`props-${id}`, `seat-${id}`, ...(id === me.id ? [] : [`hand-${id}`, `bank-${id}`])])];
  return (
    <div className="hand-room">
      {away.map((key) => <i key={key} className="off-table" data-anchor={key} />)}
      <p>{text || 'The table is on another screen'}</p>
      <div className="room-bank" data-drop="bank" data-pid={me.id} data-anchor={`bank-${me.id}`}><Icon name="coins" size={26} /><b>{money(bankTotal(me.bank))}</b><span>Your bank</span></div>
      <button className="btn ghost small" onClick={onTable}>Show the table here</button>
    </div>
  );
}
