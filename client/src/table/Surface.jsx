import { packArt } from '../packs/index.js';
import { Art, PALETTE } from '../packs/kit/draw.jsx';

// The table under the cards: a thick frame, the deck's own floor pattern inside it, its centrepiece
// under the piles and a piece of it in each corner of the frame. Everything is in table units, with
// `px` units to one screen pixel.
export default function Surface({ layout }) {
  const { PW: w, PH: h, px, frame, piles, compact } = layout;
  const { board, lamp } = packArt();
  const [fw, fh, floor] = board.floor;
  const pal = { ...PALETTE, T: '#ffffff', ...board.colours };
  const lip = (compact ? 4 : 8) * px;                       // the front edge of the table top
  const bottom = h - lip;
  const inner = { x: frame, y: frame, width: w - frame * 2, height: bottom - frame * 2 + lip * 0.4, rx: 14 * px };
  const cx = piles.x + piles.w / 2, cy = piles.y + piles.h / 2;
  const size = Math.max(250, Math.min(piles.h * 0.62, piles.w * 0.8));
  const at = frame * 0.5 + 4 * px;
  const stud = (compact ? 0.42 : 0.7) * px;
  return (
    <svg className="surface" viewBox={`0 0 ${w} ${h}`} style={{ width: w, height: h }} aria-hidden="true">
      <defs>
        <linearGradient id="rimGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--rim-a)' }} /><stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--rim-a) 55%, var(--rim-b))' }} />
        </linearGradient>
        <radialGradient id="feltGrad" gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={Math.max(w, h) * 0.72}>
          <stop offset="0" style={{ stopColor: 'var(--felt-a)' }} /><stop offset="0.5" style={{ stopColor: 'var(--felt-b)' }} /><stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--felt-b) 45%, var(--felt-c))' }} />
        </radialGradient>
        <clipPath id="boardShape"><rect {...inner} /></clipPath>
        <pattern id="boardFloor" width={fw} height={fh} patternUnits="userSpaceOnUse" patternTransform={`scale(${compact ? px * 0.55 : 1.1})`}>
          <Art src={floor} pal={pal} edge={0} tag="board" />
        </pattern>
      </defs>
      <rect width={w} height={h} rx={24 * px} style={{ fill: 'var(--rim-b)' }} />
      <rect width={w} height={bottom} rx={24 * px} fill="url(#rimGrad)" />
      <rect x={px} y={px} width={w - 2 * px} height={bottom - 2 * px} rx={23 * px} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth={1.6 * px} />
      <rect {...inner} fill="url(#feltGrad)" />
      <g clipPath="url(#boardShape)">
        <rect width={w} height={h} fill="url(#boardFloor)" opacity={Math.min(0.6, (board.floorOpacity || 0.1) * 1.5)} />
        <g opacity={Math.min(0.7, (board.medalOpacity || 0.2) * 1.7)}><Art src={board.medal} pal={pal} edge={0} tag="board" transform={`translate(${cx} ${cy}) scale(${size / 100})`} /></g>
        <rect {...inner} fill="none" stroke="#000" strokeOpacity="0.28" strokeWidth={10 * px} />
      </g>
      <rect {...inner} fill="none" style={{ stroke: 'var(--line)' }} strokeWidth={2.5 * px} />
      {[[at, at, -45], [w - at, at, 45], [at, bottom - at, -135], [w - at, bottom - at, 135]].map(([x, y, turn]) => (
        <Art key={turn} src={board.rim[1]} pal={{ ...PALETTE, T: lamp }} edge={0} tag="rim" transform={`translate(${x} ${y}) rotate(${turn}) scale(${stud})`} />
      ))}
    </svg>
  );
}
