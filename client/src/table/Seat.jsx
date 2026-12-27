import { cardById, COLORS, money } from '../packs/active.js';
import CardFace from '../cards/CardFace.jsx';
import { isTouch, useLongPress } from '../ui/useLongPress.js';
import { pressable } from '../ui/press.js';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';
import { bankTotal } from './bank.js';
import Goal from './Goal.jsx';
import { BANK_GAP, CH, colsWidth, CW, GAP, lines, stackLayers, stackStep } from './layout.js';

export function FeltCard({ id, style, className = '', onClick, onView, targetable, color, turn, ...rest }) {
  const lp = useLongPress(onView);
  return (
    <div
      className={`c3 card${targetable ? ' targetable' : ''} ${className}`}
      data-card-id={id}
      data-turn={turn}
      {...rest}
      {...(targetable && pressable(cardById(id).name, onClick))}
      style={style}
      onClick={(e) => { if (lp.didLongPress()) return; onClick?.(e); }}
      onDoubleClick={isTouch() ? undefined : onView}
      onPointerDown={lp.onPointerDown}
      onPointerMove={lp.onPointerMove}
      onPointerUp={lp.onPointerUp}
      onPointerLeave={lp.onPointerLeave}
      onContextMenu={lp.onContextMenu}
    >
      <CardFace card={cardById(id)} color={color} />
    </div>
  );
}

function Plate({ player, view, icon, colour, targetable, onClick }) {
  return (
    <button type="button" className={`seat-plate${targetable ? ' targetable' : ''}`} data-drop="player" data-pid={player.id} data-anchor={`hand-${player.id}`} onClick={onClick}>
      <Avatar icon={icon} size={undefined} className="plate-face" />
      <strong>{player.name}</strong>
      <span className="plate-hand" title={`${player.handCount} cards in hand`}><Icon name="cards" size="1.05em" />{player.handCount}</span>
      <Goal player={player} rules={view.rules} />
    </button>
  );
}

// One player's mat: who they are, a place for each set and a place for the bank. Yours carries the
// drop zones, and has no name on it because your picture is in the bar below.
export default function Seat({ player, view, mine, mat, px, icon, colour, away, slotColors = [], movable, onTarget, valid, refuses, aims = [], onView, onFocus }) {
  const { sets, bank, id: pid } = player;
  const { cols, ox, oy } = mat;
  const { tops, height } = lines(sets, cols, px);
  const propsWidth = colsWidth(cols);
  const who = { type: 'player', pid };
  const chosen = !mine && valid(who);

  return (
    <div
      className={`seat-zone${mine ? ' mine' : ''}${pid === view.turn ? ' turn' : ''}${away ? ' away' : ''}`}
      style={{ left: mat.x, top: mat.y, width: mat.w, height: mat.h, '--seat': colour, '--head': `${mat.head}px` }}
      data-anchor={`seat-${pid}`}
      data-glide={pid}
      data-drop={mine ? undefined : 'player'}
      data-pid={pid}
    >
      {!mine && <Plate player={player} view={view} icon={icon} colour={colour} targetable={chosen} onClick={() => (chosen ? onTarget([who]) : onFocus())} />}

      {mine && slotColors.length > 0 && (
        <div className="color-slots" style={{ bottom: mat.h - oy + 10 }}>
          {slotColors.map((c) => (
            <div key={c} className="color-slot" data-drop="color" data-color={c} style={{ background: COLORS[c].hex }} onClick={() => onTarget([{ type: 'colorChip', color: c }])}>
              <span>{COLORS[c].name}</span>
            </div>
          ))}
        </div>
      )}

      <div className="props-zone" data-pid={pid} data-anchor={`props-${pid}`} style={{ left: ox, top: oy, width: propsWidth, height: sets.length > cols ? height - 40 : CH }}>
        {Array.from({ length: Math.max(0, cols - sets.length) }, (_, k) => {
          const i = sets.length + k;
          return <div key={`slot-${i}`} className="place" style={{ left: (i % cols) * (CW + GAP) }}>{mine && !sets.length && i === 0 && 'Drop a property here'}</div>;
        })}
        {sets.map((s, i) => {
          const full = s.cards.length >= COLORS[s.color].size;
          const setDesc = { type: 'set', pid, index: i, color: s.color, full, house: !!s.house, hotel: !!s.hotel };
          const step = stackStep(s);
          const tall = CH + (stackLayers(s) - 1) * step;
          const no = mine && refuses?.(setDesc);
          return (
            <div
              key={`${s.color}-${sets.slice(0, i).filter((x) => x.color === s.color).length}`} // not its place in the row: that changes when a set before it goes
              className={`felt-stack${full ? ' full' : ''}${valid(setDesc) ? ' targetable' : ''}${no ? ' refuses' : ''}`}
              style={{ left: (i % cols) * (CW + GAP), top: tops[Math.floor(i / cols)], width: CW, height: tall, '--sc': COLORS[s.color].hex }} // the whole set catches a tap or a drop
              data-part="set"
              data-drop="set"
              data-pid={pid}
              data-color={s.color}
              data-index={i}
              onClick={() => onTarget([setDesc])}
              {...(valid(setDesc) && pressable(`${COLORS[s.color].name}, ${s.cards.length} of ${COLORS[s.color].size}`, () => onTarget([setDesc])))}
            >
              {s.cards.map((id, ci) => {
                const cardDesc = { type: 'card', pid, cardId: id, zone: 'props', inFullSet: full, value: cardById(id).value };
                const canMove = mine && movable && cardById(id).wild;
                return (
                  <FeltCard
                    key={id}
                    id={id}
                    color={s.color}
                    data-drop={mine ? undefined : 'card'}
                    data-pid={pid}
                    targetable={valid(cardDesc) || canMove}
                    className={aims.includes(id) ? 'hinted' : ''}
                    style={{ top: ci * step }}
                    onClick={(e) => { e.stopPropagation(); onTarget([cardDesc, setDesc]); }}
                    onView={() => onView(id)}
                  />
                );
              })}
              {[s.house, s.hotel].filter(Boolean).map((id, bi) => (
                <FeltCard key={id} id={id} className="building" style={{ top: (s.cards.length + bi) * step }} onView={() => onView(id)} />
              ))}
              {no && <div className="felt-no"><Icon name="ban" size={30} strokeWidth={3} />{no}</div>}
              <div className="felt-tag" style={{ top: tall }}>
                {s.cards.length}/{COLORS[s.color].size}
                {full && <Icon name="check" size="0.9em" className="tag-ic" strokeWidth={4} />}
                {s.house && <Icon name="house" size="0.95em" className="tag-ic" />}
                {s.hotel && <Icon name="hotel" size="0.95em" className="tag-ic" />}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className={`bank-zone${mine && valid({ type: 'bank', pid }) ? ' targetable' : ''}`}
        data-part="bank"
        data-drop={mine ? 'bank' : 'player'}
        data-pid={pid}
        data-anchor={`bank-${pid}`}
        style={{ left: ox + propsWidth + BANK_GAP, top: oy, width: CW, height: CH }}
      >
        {!bank.length && <div className="place bank"><Icon name="coins" size={34} />{mine && 'Bank'}</div>}
        {bank.slice(-6).map((id, i) => {
          const d = { type: 'card', pid, cardId: id, zone: 'bank', value: cardById(id).value };
          return <FeltCard key={id} id={id} targetable={valid(d)} style={{ left: i * 5, top: i * 5 }} onClick={() => onTarget([d])} onView={() => onView(id)} />;
        })}
        {bank.length > 0 && <div className="felt-tag bank" style={{ top: CH + (Math.min(bank.length, 6) - 1) * 5 }}><Icon name="coins" size="1em" className="tag-ic" />{money(bankTotal(bank))}</div>}
      </div>
    </div>
  );
}
