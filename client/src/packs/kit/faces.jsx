import { W, H, FONT, FONTS, districtHex, fitSize, inkOn, mix, wrapText } from '../../cards/cardArt.js';
import { COLORS, moneyWords, PROPERTY_NAMES } from '../active.js';
import { Art, PALETTE, tints } from './draw.jsx';

// The card faces of every deck written in the drawing language. A deck brings a place for each set, a
// name plate, a foot, a way of drawing rent and a font (looks/<id>.js), and the pictures themselves.
const BADGES = {
  disc: 'c 0 0 17 K-;c 0 0 14.5 W-',
  tag: 'r -17 -17 34 34 7 K-;r -14 -14 28 28 5 W-',
  shield: 'p M-17 -16 H17 V3 Q14 15 0 20 Q-14 15 -17 3 Z K-;p M-14 -13 H14 V2 Q11 12 0 16 Q-11 12 -14 2 Z W-',
  ticket: 'p M-19 -15 H19 V-5 a5 5 0 0 0 0 10 V15 H-19 V5 a5 5 0 0 0 0 -10 Z K-;p M-16 -12 H16 V-7 a8 8 0 0 0 0 14 V12 H-16 V7 a8 8 0 0 0 0 -14 Z W-',
  gem: 'p M-9 -18 H9 L18 -9 V9 L9 18 H-9 L-18 9 V-9 Z K-;p M-8 -15 H8 L15 -8 V8 L8 15 H-8 L-15 8 V-8 Z W-',
  bolt: 'a 8 0 0;r -3.5 -20 7 8 2 K-;/;c 0 0 16 K-;c 0 0 13 W-',
};

// The fewest lines that fit, broken as evenly as possible so no word ends up alone.
function balance(text, most) {
  let best = wrapText(text, most);
  for (let n = most - 1; n > 8; n--) {
    const next = wrapText(text, n);
    if (next.length > best.length) break;
    best = next;
  }
  return best;
}

// Darker, and still a hex colour, so it can be mixed again.
const darker = (hex, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

export function makeFaces(deck) {
  const pal = { ...PALETTE, ...deck.colours };
  const { K: INK, W: PAPER } = pal;
  const font = FONTS[deck.font] || FONT;
  const LIT = deck.lit;
  const tinted = (hex) => ({ ...pal, ...tints(hex, INK) });

  const Face = ({ bg, children }) => (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ display: 'block' }} fontFamily={font}>
      <rect width={W} height={H} fill={bg} />
      {children}
    </svg>
  );
  const Badge = ({ value }) => (
    <g>
      <Art src={BADGES[deck.badge]} pal={pal} transform="translate(23 23)" />
      <text x="23" y={value > 9 ? 29 : 30.5} textAnchor="middle" fontSize={value > 9 ? 16 : 21} fontWeight="800" fill={INK}>{value}</text>
    </g>
  );
  const Title = ({ lines, x = W / 2, y, width, size, fill, anchor = 'middle' }) => {
    const fs = fitSize(lines, width, size, font);
    return (
      <text textAnchor={anchor} fontSize={fs} fontWeight="800" fill={fill}>
        {lines.map((l, i) => <tspan key={i} x={x} y={y + (i - (lines.length - 1) / 2) * (fs + 1) + fs * 0.35}>{l}</tspan>)}
      </text>
    );
  };
  const { look } = deck;
  const dark = !!look.dark;

  // The name beside the badge, on whatever this deck writes names on.
  const Name = ({ text, hex, flat }) => {
    const width = 142 - (look.narrow || 0) - (look.nudge || 0);
    const one = fitSize([text], width, 19, font) >= 14.5;
    const fill = look.ink === 'K' ? INK : (flat && !look.plaque ? '' : look.ink) || inkOn(hex);
    const x = look.plaque ? 117 + (look.nudge || 0) / 2 - (look.narrow || 0) / 2 : 46;
    return (
      <>
        {look.plaque && <Art src={look.plaque} edge={0} pal={tinted(hex)} tag="name" />}
        <Title lines={one ? [text] : wrapText(text, 11)} x={x} y={24} width={width} size={one ? 19 : 16.5} fill={fill} anchor={look.plaque ? 'middle' : 'start'} />
      </>
    );
  };

  // Every set has a place of its own. Cards of one set see it from different spots, so no two
  // cards share a background.
  const spots = ['', `translate(${W} 0) scale(-1 1)`, 'translate(-46 0) scale(1.26)', `translate(${W + 34} 0) scale(-1.2 1.2)`];
  const Scene = ({ district, nth = 0, flat = false }) => {
    const hex = districtHex(district), pal2 = tinted(hex), src = look.places[Object.keys(COLORS).indexOf(district)];
    if (flat) return (
      <g>
        {look.plaque && <Art src={look.sky} edge={0} pal={pal2} tag="s" transform="translate(0 -64)" />}
        {[0, 1].map((i) => <Art key={i} src={src} edge={0} pal={pal2} tag="s" transform={`translate(${i ? 200 : 0} 50) scale(${i ? -0.5 : 0.5} 0.5)`} />)}
        {!look.plaque && <rect width={W} height="60" fill={hex} opacity="0.45" />}
      </g>
    );
    return (
      <g>
        <Art src={look.sky} edge={0} pal={pal2} tag="s" transform={nth % 2 ? spots[1] : ''} />
        <g transform="translate(0 156)"><Art src={src} edge={0} pal={pal2} tag="s" transform={spots[nth]} /></g>
        <Art src={look.ground} edge={0} pal={pal2} tag="s" transform="translate(0 156)" />
      </g>
    );
  };

  // Rent climbs by one step for each card held; the last step is lit, because the set is complete.
  const Meter = ({ district, base, step, x = 16, width = W - 32 }) => {
    const { rent, size } = COLORS[district];
    const gap = 7, w = (width - gap * (size - 1)) / size, hex = districtHex(district);
    return rent.map((r, i) => {
      const done = i === size - 1, left = x + i * (w + gap), h = (i + 1) * step + (look.lift || 0);
      const Q = done ? LIT : mix(hex, dark ? '#ffffff' : INK, dark ? 0.15 : 0.08), J = mix(done ? LIT : hex, INK, 0.42);
      return (
        <g key={i}>
          <g className={done ? 'm-twinkle' : ''}><Art src={look.meter(w, h, i, done)} edge={dark ? 0 : 2} pal={{ ...pal, Q, J }} tag={Q} transform={`translate(${left} ${base})`} /></g>
          <text x={left + w / 2} y={base - h - 4 - (look.lift ? 3 : 0)} textAnchor="middle" fontSize="17" fontWeight="800" fill={dark ? (done ? LIT : PAPER) : INK}>{r}</text>
        </g>
      );
    });
  };

  const Street = ({ card, k, hex }) => {
    const nth = PROPERTY_NAMES[k].indexOf(card.name);
    const [px, py, ps] = look.at || [102, 109, 1.02];
    const [turn, sx, sy, sw, sh] = look.snap || [];
    const id = `snap-${deck.night.slice(1)}`;
    return (
      <Face bg={hex}>
        {look.snap ? (
          <>
            <Art src="n 10 20 0;r 0 0 10 180 0 u-;/;n 9 0 20;r 0 0 200 10 0 u~;/" edge={0} pal={tinted(hex)} tag="s" />
            <Art src={look.under} edge={0} pal={tinted(hex)} tag="s" />
            <clipPath id={id}><rect x={sx - sw / 2} y={sy - sh / 2} width={sw} height={sh} /></clipPath>
            <g transform={`rotate(${turn} ${sx} ${sy})`}><g clipPath={`url(#${id})`}><rect width={W} height="180" fill={hex} /><Scene district={k} nth={nth} /></g></g>
          </>
        ) : <Scene district={k} nth={nth} />}
        <Art src={deck.pictures[card.name]} pal={tinted(hex)} transform={`translate(${px} ${py}) scale(${ps})`} />
        {look.over && <Art src={look.over} edge={0} pal={tinted(hex)} tag="s" />}
        <Art src={look.foot} edge={0} pal={tinted(hex)} tag="s" transform="translate(0 178)" />
        <Name text={card.name} hex={hex} />
        <text x="16" y={209 - (look.lift || 0)} fontSize="11" fontWeight="700" fill={dark ? mix(hex, '#ffffff', 0.6) : mix(hex, INK, 0.6)}>{COLORS[k].name} rent</text>
        <Meter district={k} base={271} step={COLORS[k].size > 3 ? 12.5 : 15.5} />
        <Badge value={card.value} />
      </Face>
    );
  };

  const Half = ({ district, value }) => {
    const hex = districtHex(district), id = `half-${district}`;
    return (
      <g>
        <clipPath id={id}><rect width={W} height={H / 2} /></clipPath>
        <g clipPath={`url(#${id})`}>
          <rect width={W} height="60" fill={hex} /><Scene district={district} flat />
          <Art src={look.foot} edge={0} pal={tinted(hex)} tag="s" transform="translate(0 50)" />
        </g>
        <Name text={COLORS[district].name} hex={hex} flat />
        <Meter district={district} base={132} step={COLORS[district].size > 3 ? 11 : 13} />
        <Badge value={value} />
      </g>
    );
  };
  const Both = ({ card, color }) => {
    const [a, b] = color === card.colors[1] ? [card.colors[1], card.colors[0]] : card.colors;
    return (
      <Face bg={PAPER}>
        <Half district={a} value={card.value} />
        <g transform={`rotate(180 ${W / 2} ${H / 2})`}><Half district={b} value={card.value} /></g>
        <rect y={H / 2 - 2} width={W} height="4" fill={LIT} />
      </Face>
    );
  };
  // Any set at all: the ten colours, arranged the deck's own way, behind its mascot.
  const spectrum = () => Object.fromEntries(Object.keys(COLORS).map((k, i) => [i, districtHex(k)]));
  const Any = ({ card, color }) => (
    <Face bg={deck.night}>
      <Art src={look.any} edge={0} pal={{ ...pal, ...spectrum() }} tag={`any-${deck.night}`} transform="translate(0 92)" />
      <circle cx="100" cy="104" r="57" fill={deck.night} stroke={LIT} strokeWidth="4" />
      <Art src={deck.wild} pal={pal} transform="translate(100 104) scale(0.92)" />
      <g transform="translate(0 194)"><rect width={W} height={H - 194} fill={look.paper || PAPER} /><Art src={look.edge} edge={0} pal={tinted(deck.night)} tag="s" /></g>
      <Title lines={[card.name]} y={214} width={W - 24} size={21} fill={INK} />
      {color ? (
        <><rect x="12" y="230" width={W - 24} height="40" rx="7" fill={districtHex(color)} stroke={INK} strokeWidth="2.5" /><Title lines={[COLORS[color].name]} y={250} width={W - 46} size={20} fill={inkOn(districtHex(color))} /></>
      ) : (
        <text textAnchor="middle" fontSize="12" fontWeight="600" fill={INK}><tspan x={W / 2} y="245">Fits any set.</tspan><tspan x={W / 2} y="261">Never spent as money.</tspan></text>
      )}
    </Face>
  );

  const Stage = ({ bg }) => <Art src={look.stage} edge={0} pal={tinted(bg)} tag="s" />;
  const Paper = ({ y, bg }) => (
    <g transform={`translate(0 ${y})`}><rect width={W} height={H - y} fill={look.paper || PAPER} /><Art src={look.edge} edge={0} pal={tinted(bg)} tag="s" /></g>
  );
  const Caption = ({ title, text, bg }) => (
    <>
      <Paper y={180} bg={bg} />
      <Title lines={[title]} y={204} width={W - 24} size={22} fill={INK} />
      <text textAnchor="middle" fontSize="12" fontWeight="600" fill={mix(INK, PAPER, 0.15)}>{balance(text, deck.font === 'mono' ? 23 : 28).map((l, i) => <tspan key={i} x={W / 2} y={232 + i * 15}>{l}</tspan>)}</text>
    </>
  );

  return {
    property({ card, color }) {
      if (card.colors === 'any') return <Any card={card} color={color} />;
      if (card.wild) return <Both card={card} color={color} />;
      const k = card.colors[0];
      return <Street card={card} k={k} hex={districtHex(k)} />;
    },
    action({ card }) {
      const [bg, src] = deck.actions[card.action];
      return (
        <Face bg={pal[bg] || bg}>
          <Stage bg={pal[bg] || bg} />
          <Art src={src} pal={{ ...pal, ...tints(pal[bg] || bg, INK) }} transform="translate(104 100) scale(1.08)" />
          <Caption title={card.name} text={card.desc} bg={pal[bg] || bg} /><Badge value={card.value} />
        </Face>
      );
    },
    rent({ card }) {
      const any = card.colors === 'any', keys = any ? Object.keys(COLORS) : card.colors, h = 84 / keys.length;
      return (
        <Face bg={deck.night}>
          <Stage bg={deck.night} />
          <Art src={deck.sign} pal={pal} transform="translate(108 98)" />
          {keys.map((k, i) => (
            <g key={k}>
              <rect className={any ? `m-twinkle m-d${i % 4}` : ''} x="57" y={56 + i * h} width="102" height={h} fill={districtHex(k)} />
              {!any && <><Title lines={[COLORS[k].name]} x={108} y={56 + (i + 0.5) * h} width={92} size={18} fill={inkOn(districtHex(k))} /></>}
            </g>
          ))}
          <path d="M57 56 h102 v84 h-102 Z" fill="none" stroke={INK} strokeWidth="3" />
          <Caption title={any ? 'Rent, any set' : card.name} text={card.desc} bg={deck.night} /><Badge value={card.value} />
        </Face>
      );
    },
    // Count them: a card worth four shows four.
    money({ card }) {
      const rows = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [2, 3], 10: [5, 5] }[card.value];
      const k = card.value === 1 ? 2 : card.value === 2 ? 1.5 : card.value === 3 ? 1.15 : card.value === 10 ? 0.74 : 1.05;
      const hue = { 1: 'lightblue', 2: 'green', 3: 'yellow', 4: 'pink', 5: 'darkblue', 10: 'red' }[card.value];
      const tone = darker(districtHex(hue), 0.78);
      return (
        <Face bg={tone}>
          <Stage bg={tone} />
          {rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => (
            <Art key={`${r}${i}`} src={deck.coin} pal={pal} transform={`translate(${102 + (i - (n - 1) / 2) * 48 * k} ${112 + (r - (rows.length - 1) / 2) * 62 * k}) scale(${k})`} />
          )))}
          <Paper y={196} bg={tone} />
          <Title lines={[moneyWords(card.value)]} y={239} width={W - 30} size={34} fill={INK} />
          <Badge value={card.value} />
        </Face>
      );
    },
  };
}
