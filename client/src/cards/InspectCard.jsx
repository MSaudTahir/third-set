import { cardById } from '../packs/active.js';
import CardFace from './CardFace.jsx';
import { useAppStore } from '../store/useAppStore.js';
import { useLongPress } from '../ui/useLongPress.js';
import { pressable } from '../ui/press.js';
import Icon from '../ui/Icon.jsx';

// A card for choosing, which can always be inspected: long-press on touch, an eye button on desktop.
// No double-click: picking two cards quickly would set it off.
export default function InspectCard({ id, on, className = '', style, onTap }) {
  const setViewCardId = useAppStore((s) => s.setViewCardId);
  const lp = useLongPress(() => setViewCardId(id), 480, onTap);
  return (
    <div
      className={className}
      data-card-id={id}
      {...pressable(cardById(id).name, onTap)}
      aria-pressed={on}
      style={style}
      onPointerDown={lp.onPointerDown}
      onPointerMove={lp.onPointerMove}
      onPointerUp={lp.onPointerUp}
      onPointerLeave={lp.onPointerLeave}
      onPointerCancel={lp.onPointerCancel}
      onContextMenu={lp.onContextMenu}
    >
      <CardFace card={cardById(id)} />
      <button
        className="eye-btn"
        title="View card"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); setViewCardId(id); }}
      >
        <Icon name="eye" size={12} />
      </button>
    </div>
  );
}
