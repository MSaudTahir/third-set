// One small stroke-icon set, drawn inline so the app keeps working offline and adds no dependency.
// Drawn for this game on a 24x24 grid: a thick inked line with a tint inside it, like the cut-paper
// drawings on the cards, and one small solid shape.
const T = { fill: 'currentColor', fillOpacity: 0.3 };
const PATHS = {
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  sort: <><path d="M4 6h9M4 12h6.5M4 18h4" /><path d="M17 5v13.5M12.8 14.6 17 19l4.2-4.4" /></>,
  settings: <><path d="M3.5 7h7M17.5 7h3M3.5 17h3M13.5 17h7" /><circle cx="14" cy="7" r="3.2" {...T} /><circle cx="10" cy="17" r="3.2" {...T} /></>,
  download: <><path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5" /><path d="M4 16.5v4h16v-4" /></>,
  eye: <><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" {...T} /><circle cx="12" cy="12" r="2.6" fill="currentColor" /></>,
  dice: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" {...T} /><circle cx="8.3" cy="8.3" r="1.6" fill="currentColor" stroke="none" /><circle cx="15.7" cy="15.7" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /></>,
  globe: <><circle cx="12" cy="12" r="9" {...T} /><path d="M3 12h18" /><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z" /></>,
  share: <><path d="M12 14.5V3.5M8 7l4-3.8L16 7" /><path d="M8 10.5H5.5v10h13v-10H16" {...T} /></>,
  lock: <><rect x="4.5" y="10.5" width="15" height="10.5" rx="3" {...T} /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /><path d="M12 14.6v2.4" /></>,
  cards: <><path d="M8 6.5 15.5 4.4a1.6 1.6 0 0 1 2 1.1l3 10.8" /><rect x="3.5" y="7.5" width="11.5" height="13" rx="2.4" {...T} /><path d="M9.2 10.8 12 14l-2.8 3.2L6.5 14z" fill="currentColor" stroke="none" /></>,
  house: <><path d="M4.5 11v9.5h15V11" {...T} /><path d="M2.5 12.5 12 4l9.5 8.5" /><path d="M10.2 15h3.6v5.5h-3.6z" fill="currentColor" stroke="none" /></>,
  hotel: <><path d="M5 21V6l7-3 7 3v15z" {...T} /><path d="M9 9.5h.01M15 9.5h.01M9 13.5h.01M15 13.5h.01" strokeWidth="3" /><path d="M10.3 17h3.4v4h-3.4z" fill="currentColor" stroke="none" /><path d="M2.5 21h19" /></>,
  check: <><path d="M4.5 12.5 9.5 17.5 19.5 7" /></>,
  trophy: <><path d="M7 3.5h10v6.5a5 5 0 0 1-10 0z" {...T} /><path d="M7 5.5H3.5q0 5 4 5.5M17 5.5h3.5q0 5-4 5.5M12 15v3" /><path d="M8 18h8v3H8z" fill="currentColor" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  minus: <><path d="M5 12h14" /></>,
  reset: <><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" /><path d="M3.5 4.5V10h5.5" /></>,
  undo: <><path d="M8.5 4 3.5 9l5 5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H9" /></>,
  left: <><path d="M14.5 5.5 8 12l6.5 6.5" /></>,
  right: <><path d="M9.5 5.5 16 12l-6.5 6.5" /></>,
  close: <><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>,
  coins: <><ellipse cx="9.5" cy="8" rx="6" ry="3.4" {...T} /><path d="M3.5 8v5q0 3.4 6 3.4M15.5 8v2" /><ellipse cx="15" cy="14" rx="5.5" ry="3.2" {...T} /><path d="M9.5 14v4q0 3.2 5.5 3.2t5.5-3.2v-4" /></>,
  bolt: <><path d="M13.5 2.5 4.5 13.5h6l-1 8 9-11.5h-6z" {...T} /></>,
  ban: <><circle cx="12" cy="12" r="8.8" {...T} /><path d="M6 6l12 12" /></>,
  handshake: <><path d="M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19" /></>,
  trash: <><path d="M4 7h16" /><path d="M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" /><path d="M6 7l1 12.5a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1L18 7" {...T} /></>,
  arrowRight: <><path d="M4 12h15" /><path d="M13.5 6.5 20 12l-6.5 5.5" /></>,
  sound: <><path d="M4 9.5v5h3.5l5 4.5V5l-5 4.5z" fill="currentColor" /><path d="M16 9q2.4 3 0 6M18.8 6.5q4.4 5.5 0 11" /></>,
  mute: <><path d="M4 9.5v5h3.5l5 4.5V5l-5 4.5z" fill="currentColor" /><path d="m16.5 9.5 5 5M21.5 9.5l-5 5" /></>,
  computer: <><rect x="4" y="7.5" width="16" height="12.5" rx="3.5" {...T} /><path d="M12 7.5V4M9 16.2h6" /><path d="M8.8 11.8h.01M15.2 11.8h.01" strokeWidth="3.4" /><circle cx="12" cy="3.2" r="1" fill="currentColor" /></>,
  tv: <><rect x="2.5" y="4.5" width="19" height="12.5" rx="2.6" {...T} /><path d="M8 20.5h8M12 17v3.5" /><path d="M7 8.5h3v4.5H7zM11.5 8.5h3v4.5h-3z" fill="currentColor" stroke="none" /></>,
  expand: <><path d="M4 9.5V4h5.5M20 14.5V20h-5.5M14.5 4H20v5.5M9.5 20H4v-5.5" /></>,
  shrink: <><path d="M9.5 4v5.5H4M14.5 20v-5.5H20M20 9.5h-5.5V4M4 14.5h5.5V20" /></>,
  people: <><circle cx="8.5" cy="8" r="3.8" {...T} /><path d="M2 20.5q0-6.5 6.5-6.5t6.5 6.5z" {...T} /><path d="M15 4.6a3.6 3.6 0 0 1 0 6.8M17.6 14.4q4.4 1 4.4 6.1h-3" /></>,
  bulb: <><path d="M9 17.5c0-2.6-3-3.6-3-8a6 6 0 0 1 12 0c0 4.4-3 5.4-3 8z" {...T} /><path d="M9.5 21h5" /><path d="M10 10.5 12 13l2-2.5" /></>,
  book: <><path d="M12 6.5C9.5 4.5 6 4.3 3 5v13.5c3-.7 6.500-.5 9 1.500 2.500-2 6-2.200 9-1.500V5c-3-.7-6.500-.5-9 1.500z" {...T} /><path d="M12 6.500V20" /></>,
  help: <><circle cx="12" cy="12" r="9" {...T} /><path d="M9.3 9.4a2.8 2.8 0 1 1 4.2 2.4q-1.5.8-1.5 2.1" /><path d="M12 17h.01" strokeWidth="3" /></>,
  dot: <><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /></>,
};

export default function Icon({ name, size = 18, className = '', strokeWidth = 2.3, style }) {
  const d = PATHS[name];
  if (!d) return null;
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={style}
    >
      {d}
    </svg>
  );
}
