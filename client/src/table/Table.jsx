import { useEffect, useMemo, useRef, useState } from 'react';
import { cardById, COLORS } from '../packs/active.js';
import CardFace from '../cards/CardFace.jsx';
import { useAppStore } from '../store/useAppStore.js';
import Icon from '../ui/Icon.jsx';
import { CH, CW, PILE_GAP, tableLayout } from './layout.js';
import Seat, { FeltCard } from './Seat.jsx';
import { seatColor } from './seatColor.js';
import Surface from './Surface.jsx';
import { themeVars } from './tableThemes.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function useBox(ref) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

// The table, seen from above: a mat for each player and a place for the piles, laid out by
// layout.js and scaled to fill the screen. It can be zoomed and dragged for a closer look.
export default function Table({ view, connectedMap, icons = {}, theme, targeting, dragCard, onTarget, valid, refuses, onView, pendingText, quiet, aims, only }) {
  const sceneRef = useRef(null);
  const { w, h } = useBox(sceneRef);
  const me = view.players.find((p) => p.id === view.you);
  const at = view.order.indexOf(view.you);
  const shared = !view.you; // a TV or tablet: everybody has a name, and nobody is nearest
  // `only` leaves out the players a choice has nothing to do with, so the others are bigger.
  const ordered = [me, ...[...view.order.slice(at + 1), ...view.order.slice(0, Math.max(0, at))].map((pid) => view.players.find((p) => p.id === pid))].filter((p) => p && (p === me || !only || only.includes(p.id)));
  const layout = useMemo(() => (w && h ? tableLayout(ordered, w, h, { shared, ui: shared ? parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 : 1 }) : null), [view, w, h, only?.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [gliding, setGliding] = useState(false);
  const [focused, setFocused] = useState(null);
  const last = useAppStore((s) => (focused && ordered[focused] ? s.moves[ordered[focused].id] : null));
  const gesture = useRef({ pointers: new Map(), mode: null, startDist: 0, startZoom: 1, start: null, captured: false });
  const glideTimer = useRef(null);
  // The card this one was played on top of, still visible while the new one is on its way.
  const [pile, setPile] = useState({ top: view.discardTop, under: null });
  if (pile.top !== view.discardTop) setPile({ top: view.discardTop, under: view.discardTop ? pile.top : null });

  function startGlide() {
    setGliding(true);
    clearTimeout(glideTimer.current);
    glideTimer.current = setTimeout(() => setGliding(false), 460);
  }
  function resetView() { startGlide(); setZoom(1); setPan({ x: 0, y: 0 }); setFocused(null); }
  // Tapping a name brings that player's mat up close; tapping it again goes back.
  function focusOn(i) {
    if (focused === i) { resetView(); return; }
    const mat = layout.mats[i], s = layout.scale;
    const k = clamp(Math.min((w * 0.95) / (mat.w * s), (h * 0.9) / (mat.h * s)), 1, 2.6);
    startGlide();
    setZoom(k);
    setPan({ x: -(mat.x + mat.w / 2 - layout.PW / 2) * s * k, y: -(mat.y + mat.h / 2 - layout.PH / 2) * s * k });
    setFocused(i);
  }

  function onWheel(e) {
    setZoom((z) => clamp(z * (1 - e.deltaY * 0.0016), 1, 4));
  }
  function onPointerDown(e) {
    // Anything clickable keeps its own taps; panning only claims the pointer once it really moves.
    if (e.target.closest('[data-card-id], .felt-stack, .color-slot, button')) return;
    const g = gesture.current;
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.pointers.size === 2) {
      const [a, b] = [...g.pointers.values()];
      g.mode = 'pinch';
      g.startDist = Math.hypot(a.x - b.x, a.y - b.y);
      g.startZoom = zoom;
    } else {
      g.mode = 'maybe-pan';
      g.start = { x: e.clientX, y: e.clientY, pan: { ...pan } };
    }
  }
  function onPointerMove(e) {
    const g = gesture.current;
    if (!g.pointers.has(e.pointerId) && g.mode !== 'maybe-pan' && g.mode !== 'pan') return;
    if (g.pointers.has(e.pointerId)) g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.mode === 'pinch' && g.pointers.size >= 2) {
      const [a, b] = [...g.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      setZoom(clamp(g.startZoom * (dist / (g.startDist || dist)), 1, 4));
      return;
    }
    if (!g.start || zoom <= 1) return; // the whole table is in view: there is nowhere to drag it to
    const dx = e.clientX - g.start.x;
    const dy = e.clientY - g.start.y;
    if (g.mode === 'maybe-pan') {
      if (Math.hypot(dx, dy) < 7) return;
      g.mode = 'pan';
      g.captured = true;
      sceneRef.current?.setPointerCapture?.(e.pointerId);
    }
    setPan({ x: g.start.pan.x + dx, y: g.start.pan.y + dy });
  }
  function onPointerUp(e) {
    const g = gesture.current;
    g.pointers.delete(e.pointerId);
    if (g.captured) { sceneRef.current?.releasePointerCapture?.(e.pointerId); g.captured = false; }
    if (g.pointers.size === 0) { g.mode = null; g.start = null; }
  }

  const slotColors = (() => {
    if (dragCard && dragCard.kind === 'property' && (dragCard.wild || dragCard.colors === 'any')) {
      // only the colours you have nowhere to put yet: the others go on their set
      const open = new Set(me.sets.filter((s) => s.cards.length < COLORS[s.color].size).map((s) => s.color));
      return (dragCard.colors === 'any' ? Object.keys(COLORS) : dragCard.colors).filter((c) => !open.has(c));
    }
    return [];
  })();

  const deckLayers = Math.min(7, Math.ceil(view.deckCount / 14));
  const piles = layout?.piles;
  // Zoomed in, the table never leaves its edges behind.
  const lim = { x: (w * (zoom - 1)) / 2, y: (h * (zoom - 1)) / 2 };
  const shift = { x: clamp(pan.x, -lim.x, lim.x), y: clamp(pan.y, -lim.y, lim.y) };

  return (
    <div
      className={`table-scene${targeting && targeting.kind !== 'discard' ? ' choosing' : ''}`}
      ref={sceneRef}
      style={themeVars(theme)}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={(e) => { if (!e.target.closest('[data-card-id], button')) resetView(); }}
    >
      {layout && (
        <div
          className={`table-plane${gliding ? ' gliding' : ''}${layout.compact ? ' compact' : ''}`}
          data-scale={layout.scale * zoom}
          style={{
            width: layout.PW, height: layout.PH, left: (w - layout.PW) / 2, top: (h - layout.PH) / 2, '--px': layout.px,
            transform: `translate(${shift.x}px, ${shift.y}px) scale(${layout.scale * zoom})`,
          }}
        >
          <Surface layout={layout} />

          <div className="center-piles" data-glide="piles" style={{ left: piles.x + piles.w / 2 - CW - PILE_GAP / 2, top: piles.y + (piles.h - CH) / 2 }}>
            <div className="pile" data-anchor="deck">
              {Array.from({ length: deckLayers }, (_, i) => <div key={i} className="c3-back" style={{ top: (deckLayers - 1 - i) * 2.4 }} />)}
              {!view.deckCount && <div className="place" />}
              <div className="pile-tag">{view.deckCount}</div>
            </div>
            <div className="pile" data-anchor="discard" style={{ left: CW + PILE_GAP }}>
              <div className="place" />
              {pile.under && <div className="c3 card" style={{ transform: 'rotate(3deg)' }}><CardFace card={cardById(pile.under)} /></div>}
              {view.discardTop && <FeltCard key={view.discardTop} id={view.discardTop} turn={-4} style={{ transform: 'rotate(-4deg)' }} onView={() => onView(view.discardTop)} />}
            </div>
          </div>

          {ordered.map((p, i) => (
            <Seat
              key={p.id}
              player={p}
              view={view}
              mine={p === me}
              mat={layout.mats[i]}
              px={layout.px}
              icon={icons[p.id]}
              colour={seatColor(view, p.id)}
              away={connectedMap[p.id] === false}
              slotColors={p === me ? slotColors : undefined}
              movable={view.turn === view.you && !view.pending && !targeting && !dragCard}
              onTarget={onTarget}
              valid={valid}
              refuses={refuses}
              aims={aims}
              onView={onView}
              onFocus={() => focusOn(i)}
            />
          ))}
        </div>
      )}

      {last?.did.length > 0 && !pendingText && !targeting && !quiet && (
        <div className="table-bubble" style={{ bottom: 12 }}><span><b>{ordered[focused].name}</b> {view.turn === ordered[focused].id ? 'this turn' : 'last turn'}: {last.did.join(', ')}</span></div>
      )}
      {pendingText && !quiet && layout && (
        <div className="table-bubble" style={{ top: clamp((piles.y + piles.h) * layout.scale - (layout.compact ? 40 : 52), 8, h - 60) }}><span>{pendingText}</span></div>
      )}
      {zoom > 1.01 && <button className="zbtn zoom-out" onClick={resetView} title="See the whole table" aria-label="See the whole table"><Icon name="reset" size={18} /></button>}
    </div>
  );
}
