// The back of every deck's cards, each one its own design. Written in the drawing language of
// kit/draw.jsx on a 200 x 280 card: `half` is the top half, drawn again upside down so a card never
// has a right way up, and `middle` is what covers the join.
// V is the back's own colour with tones e b a u v w z around it, and U is the deck's bright line.
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(';');
const rim = (gap = 7, r = 9, w = 3, c = 'U') => `l M${gap + r} ${gap} H${200 - gap - r} Q${200 - gap} ${gap} ${200 - gap} ${gap + r} V141 M${gap + r} ${gap} Q${gap} ${gap} ${gap} ${gap + r} V141 ${c}- ${w}`;
const at = (cx, cy, r, a) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
const ray = (cx, cy, n, i, wide, r) => { const a = (i * Math.PI * 2) / n; return `M${cx} ${cy} L${at(cx, cy, r, a - wide)} L${at(cx, cy, r, a + wide)} Z`; };
const petals = (n, inner, outer, wide, c) => many(n, (i) => { const a = (i * Math.PI * 2) / n; return `p M${at(100, 140, inner, a)} Q${at(100, 140, (inner + outer) / 2, a - wide)} ${at(100, 140, outer, a)} Q${at(100, 140, (inner + outer) / 2, a + wide)} ${at(100, 140, inner, a)} Z ${c}`; });

export const BACKS = {
  // a street plan: blocks, gardens and lanes around a circus
  city: {
    half: `r 0 0 200 141 0 v-;${many(5, (r) => many(6, (c) => { const x = 10 + c * 31, y = 10 + r * 27; return `r ${x} ${y} 25 21 2 ${['V', 'a', 'u'][(c * 2 + r) % 3]}-;${(c + r * 2) % 4 === 0 ? `c ${x + 7} ${y + 7} 3.6 L-;c ${x + 17} ${y + 12} 4.6 L-;c ${x + 9} ${y + 15} 2.6 L-` : `r ${x + 3} ${y + 3} 8 ${7 + ((c * 5) % 7)} 1 ${['R', 'Y', 'U', 'B', 'O'][(c + r) % 5]}-;r ${x + 13} ${y + 3} 9 6 1 ${['U', 'O', 'S', 'Y'][(c + r) % 4]}-;r ${x + 13} ${y + 11} 9 7 1 ${['b', 'R', 'U'][(c * r) % 3]}-`}`; }))};l M38 0 V141 M162 0 V141 v- 7;l M38 4 V141 M162 4 V141 U~ 1.2;${rim(4, 8, 3)}`,
    middle: `c 100 140 58 v-;l M100 82 A58 58 0 1 1 99.9 82 U- 2;c 100 140 45 L-;a 4 100 140;r 96 95 8 90 0 U-;/;a 12 100 140;c 100 107 3.6 G-;/;c 100 140 20 U-;c 100 140 15 C-;c 100 140 8 U-;c 100 140 4 C-`,
  },
  // a race track seen from above, with kerbs and a chequered line
  cars: {
    half: `${many(14, (i) => `l M${i * 20 - 60} 141 L${i * 20 + 40} 0 u- 6`)};p M0 0 H200 V141 H172 V74 Q172 40 138 40 H62 Q28 40 28 74 V141 H0 Z z-;l M28 141 V74 Q28 40 62 40 H138 Q172 40 172 74 V141 U- 5;${many(8, (i) => `l M28 ${134 - i * 9} v-4 M172 ${134 - i * 9} v-4 R- 5`)};${many(9, (i) => `l M${66 + i * 9} 40 h4 R- 5`)};l M14 141 V74 Q14 24 62 24 H138 Q186 24 186 74 V141 U~ 2;l M14 130 V112 M14 96 V78 M58 24 H78 M94 24 H112 M128 24 H146 M186 96 V78 M186 130 V112 U- 2.6;n 2 5 0;n 6 0 5;r 90 -1 2.5 2.5 0 U-;r 92.5 1.5 2.5 2.5 0 U-;/;/;${rim(3, 7, 3)};t 100 76;p M-26 6 q-2 -9 6 -10 l8 -9 q12 -5 22 0 l9 9 q8 1 7 10 Z U-;p M-10 -4 l6 -6 h4 v6 Z z-;p M3 -4 v-6 h5 l6 6 Z z-;c -14 7 5 z-;c 14 7 5 z-;/`,
    middle: 'r 28 134 144 12 0 z-;n 18 8 0;r 28 134 4 4 0 U-;r 32 138 4 4 0 U-;r 28 142 4 4 0 U-;/;c 100 140 27 z-;c 100 140 23 U-;c 100 140 19 V-;s 100 141 14 U-',
  },
  // ledger paper folded into a tie-pin pattern of chevrons and charts
  corporate: {
    half: `${many(8, (r) => many(11, (c) => `p M${c * 20 - 10} ${r * 20 + 6} l10 -8 l10 8 v5 l-10 -8 l-10 8 Z ${(c + r) % 3 ? 'u' : 'a'}-`))};r 24 24 152 117 4 v-;l M30 141 V34 Q30 30 34 30 H166 Q170 30 170 34 V141 U- 2;${many(6, (i) => `r ${40 + i * 21} ${112 - [14, 24, 20, 38, 34, 54][i]} 14 ${[14, 24, 20, 38, 34, 54][i]} 1 ${['a', 'b', 'a', 'b', 'a', 'U'][i]}-`)};l M36 112 H164 U- 1.6;l M46 90 L68 78 L88 84 L110 64 L130 68 L156 44 O- 3;p M150 40 L162 38 L160 50 Z O-;${rim(6, 7, 3)};n 2 164 0;c 18 18 4.6 U-;c 18 18 2 V-;/`,
    middle: 'p M100 96 L144 140 L100 184 L56 140 Z v-;l M100 96 L144 140 L100 184 L56 140 Z U- 2.4;r 74 124 52 34 4 U-;l M74 139 H126 V- 2.4;l M90 124 V117 H110 V124 U- 4;r 95 134 10 10 2 O-',
  },
  // grooves of a record under crossed light beams
  music: {
    half: `${many(20, (i) => `p ${ray(100, 140, 20, i, 0.075, 190)} ${i % 2 ? 'a' : 'u'}-`)};${rim(6, 9, 3)};n 5 0 5;l M14 24 Q50 8 86 24 T158 24 T186 20 U~ 1.4;/;t 40 38;e 0 0 6 4.6 U-;l M5 -1 V-20 L20 -24 V-6 U- 2.6;e 15 -5 6 4.6 U-;/;t 158 34;e 0 0 6 4.6 U-;l M5 -1 V-20 q10 4 8 12 U- 2.6;/`,
    middle: `c 100 140 80 z-;${many(9, (i) => `c 100 140 ${76 - i * 5.4} ${i % 2 ? '#241338' : 'z'}-`)};${many(5, (i) => `l M100 ${66 + i * 9} A${74 - i * 9} ${74 - i * 9} 0 0 1 ${at(100, 140, 74 - i * 9, -0.75)} e~ 2;l M100 ${214 - i * 9} A${74 - i * 9} ${74 - i * 9} 0 0 1 ${at(100, 140, 74 - i * 9, 2.39)} e~ 2`)};c 100 140 27 U-;c 100 140 23 O-;a 8 100 140;c 100 122 2 U-;/;c 100 140 9 U-;c 100 140 4 z-`,
  },
  // an old picture palace: curtain, fan-shaped plaster and a strip of film
  movie: {
    half: `${many(10, (i) => `r ${i * 20} 0 10 141 0 u-;r ${i * 20 + 14} 0 3 141 0 a-`)};${many(5, (i) => `p M${i * 40} 0 h40 v14 q-20 22 -40 0 Z v-;l M${i * 40} 14 q20 22 40 0 U- 2.4`)};${many(4, (i) => `l M${i * 40 + 40} 20 v14 U- 2.4;c ${i * 40 + 40} 37 3.4 U-`)};${rim(4, 7, 3)};${many(7, (i) => `p M100 141 L${at(100, 141, 84, Math.PI + 0.22 + i * 0.385)} A84 84 0 0 1 ${at(100, 141, 84, Math.PI + 0.6 + i * 0.385)} Z ${i % 2 ? 'v' : 'w'}-;c ${at(100, 141, 84, Math.PI + 0.41 + i * 0.385)} 7 ${i % 2 ? 'v' : 'w'}-`)};l M${at(100, 141, 60, Math.PI)} A60 60 0 0 1 ${at(100, 141, 60, 0)} U- 2`,
    middle: 'r 0 122 200 36 0 z-;n 17 12 0;r 3 126 6 5 1 U-;r 3 149 6 5 1 U-;/;c 100 140 42 U-;c 100 140 38 z-;a 5 100 140;c 100 118 10 U-;/;c 100 140 6 U-;n 2 0 0;/',
  },
  // a screen of tiles, with pads and hearts picked out in pixels
  gaming: {
    half: `${many(7, (r) => many(10, (c) => { const x = c * 20, y = r * 20, k = (c * 7 + r * 5) % 9; return `r ${x} ${y} 20 20 0 ${(c + r) % 2 ? 'V' : 'u'}-;${k === 0 ? `r ${x + 6} ${y + 6} 8 8 0 a-` : k === 4 ? `r ${x + 8} ${y + 4} 4 12 0 a-;r ${x + 4} ${y + 8} 12 4 0 a-` : k === 7 ? `r ${x + 4} ${y + 4} 4 4 0 b-;r ${x + 12} ${y + 12} 4 4 0 b-` : ''}`; }))};r 8 8 184 5 0 U-;r 8 8 5 133 0 U-;r 187 8 5 133 0 U-;r 8 8 14 14 0 U-;r 178 8 14 14 0 U-;r 12 12 6 6 0 V-;r 182 12 6 6 0 V-;t 100 50;r -20 -10 10 5 0 M-;r 10 -10 10 5 0 M-;r -25 -5 50 10 0 M-;r -20 5 40 5 0 M-;r -15 10 30 5 0 M-;r -10 15 20 5 0 M-;r -5 20 10 5 0 M-;r -20 -5 5 5 0 W-;r -5 -5 10 5 0 M-;/`,
    middle: `r 40 100 120 80 0 z-;r 35 105 130 70 0 z-;r 30 110 140 60 0 z-;r 40 105 120 70 0 U-;r 35 110 130 60 0 U-;r 45 110 110 60 0 z-;r 40 115 120 50 0 z-;r 58 134 26 9 0 U-;r 66.5 125.5 9 26 0 U-;c 126 146 7 M-;c 142 132 7 C-;r 94 137 5 5 0 b-;r 103 137 5 5 0 b-`,
  },
  // a pitch marked out in white with a badge on the centre spot
  sports: {
    half: `${many(7, (i) => `r 0 ${i * 20} 200 10 0 ${i % 2 ? 'u' : 'a'}-;r 0 ${i * 20 + 10} 200 10 0 V-`)};l M14 141 V14 H186 V141 U- 3;l M52 14 V56 H148 V14 M78 14 V32 H122 V14 M80 56 A24 24 0 0 0 120 56 M14 26 A12 12 0 0 0 26 14 M174 14 A12 12 0 0 0 186 26 U- 2.4;c 100 44 2.4 U-;${many(5, (i) => `l M${28 + i * 9} ${84 + (i % 2) * 4} l5 5 M${28 + i * 9 + 5} ${84 + (i % 2) * 4} l-5 5 a- 2.4`)};l M130 92 Q152 70 168 96 a- 2.4;p M168 96 l-9 -4 l8 -5 Z a-`,
    middle: 'l M14 140 H186 U- 2.6;c 100 140 45 U-;c 100 140 42 V-;p M72 112 H128 V146 Q124 168 100 178 Q76 168 72 146 Z U-;p M77 117 H123 V145 Q119 163 100 172 Q81 163 77 145 Z v-;s 100 142 20 U-;l M77 126 H123 U- 2',
  },
  // a patchwork quilt, stitched
  family: {
    half: `${many(4, (r) => many(5, (c) => { const x = c * 40, y = r * 40 - 10, k = (c + r * 2) % 5; const back = ['V', 'v', 'U', 'a', 'w'][k], mark = ['U', 'U', 'V', 'U', 'O'][k]; const motif = [`p M${x + 20} ${y + 32} q-20 -14 -11 -23 q8 -4 11 5 q3 -9 11 -5 q9 9 -11 23 Z ${mark}-`, `p M${x + 6} ${y + 20} L${x + 20} ${y + 6} L${x + 34} ${y + 20} H${x + 30} V${y + 33} H${x + 10} V${y + 20} Z ${mark}-;r ${x + 17} ${y + 24} 6 9 0 ${back}-`, `n 3 12 0;n 3 0 12;c ${x + 8} ${y + 8} 3 ${mark}-;/;/`, `s ${x + 20} ${y + 21} 14 ${mark}-`, `n 5 8 0;l M${x + 4} ${y + 3} V${y + 37} ${mark}- 2.6;/`][k]; return `r ${x} ${y} 40 40 0 ${back}-;${motif};l M${x + 2.5} ${y + 2.5} h35 v35 h-35 Z e~ 1`; }))};${rim(4, 8, 4)}`,
    middle: `r 46 98 108 84 10 U-;r 51 103 98 74 7 V-;n 13 7.4 0;l M56 108 h3.4 M56 172 h3.4 U- 1.4;/;p M66 138 L100 112 L134 138 H126 V168 H74 V138 Z U-;p M100 162 q-22 -15 -12 -25 q9 -5 12 5 q3 -10 12 -5 q10 10 -12 25 Z R-`,
  },
  // the network map, line over line, with a wheel at the interchange
  trains: {
    half: `${many(9, (i) => `r 0 ${i * 16} 200 1 0 a-`)};l M0 34 H54 L92 72 V141 R- 7;l M24 0 V60 L60 96 V141 C- 7;l M200 26 H150 L112 64 V141 U- 7;l M176 0 V70 L140 106 V141 L- 7;l M100 0 V46 L30 116 H0 O- 7;l M200 100 H166 L120 54 V0 M- 7;${[[54, 34], [24, 34], [24, 60], [150, 26], [176, 26], [100, 20], [120, 20], [30, 116], [60, 116], [140, 120], [166, 100], [180, 100], [79, 67], [130, 46]].map(([x, y]) => `c ${x} ${y} 5 z-;c ${x} ${y} 3.4 U-`).join(';')};${rim(4, 7, 4)}`,
    middle: 'c 100 140 52 z-;c 100 140 48 U-;c 100 140 41 V-;a 10 100 140;r 97.5 101 5 32 1 U-;/;c 100 140 14 U-;c 100 140 9 V-;c 100 140 4 U-;a 20 100 140;c 100 95.5 1.6 V-;/',
  },
  // a tiled diner floor, crossed cutlery and a plate
  food: {
    half: `${many(8, (r) => many(10, (c) => `r ${c * 20} ${r * 20 - 10} 20 20 0 ${(c + r) % 2 ? 'U' : 'V'}-;${(c + r) % 2 ? `c ${c * 20 + 10} ${r * 20} 3 V-` : `p M${c * 20 + 10} ${r * 20 - 5} l5 5 l-5 5 l-5 -5 Z a-`}`))};r 26 26 148 115 0 V-;l M32 141 V32 H168 V141 U- 2.4;t 60 72 -32;r -3 -4 6 46 3 U-;n 3 5.4 0;r -7 -30 2.6 20 1 U-;/;p M-7 -14 h13.4 q0 12 -6.7 14 q-6.7 -2 -6.7 -14 Z U-;/;t 140 72 32;r -3 -2 6 44 3 U-;e 0 -16 8.4 13 U-;/;${many(3, (i) => `t ${84 + i * 16} ${i === 1 ? 50 : 54} 0;c 0 0 6 O-;c -2 -2 1.2 N-;c 2 1 1.2 N-;c -1 3 1.2 N-;/`)};${rim(3, 6, 3, 'v')}`,
    middle: `c 100 140 50 v-;c 100 140 47 U-;${many(24, (i) => `c ${at(100, 140, 41, (i * Math.PI) / 12)} 2.2 V-`)};c 100 140 34 A-;c 100 140 31 U-;p M74 146 a26 24 0 0 1 52 0 Z V-;r 70 146 60 6 3 V-;c 100 119 4.4 V-;l M82 140 A20 18 0 0 1 92 127 U- 3`,
  },
  // damask wallpaper, except the flowers are bats and the leaves are bones
  haunted: {
    half: `${many(4, (r) => many(4, (c) => { const x = c * 60 + (r % 2 ? 40 : 10), y = r * 38 + 14; return `t ${x} ${y} 0 0.9;p M0 -5 L-4 -11 L-6 -5 Q-18 -14 -30 -4 Q-20 -4 -18 4 Q-10 0 0 9 Q10 0 18 4 Q20 -4 30 -4 Q18 -14 6 -5 L4 -11 Z u-;l M0 12 V24 M-6 14 q-6 8 0 12 M6 14 q6 8 0 12 u- 2.4;/`; }))};${rim(5, 9, 3)};l M12 60 Q12 12 60 12 M12 44 Q26 40 28 28 Q40 26 44 12 M140 12 Q188 12 188 60 M156 12 Q160 26 172 28 Q174 40 188 44 U- 1.6;l M12 12 L40 40 M12 12 L22 52 M12 12 L52 22 M188 12 L160 40 M188 12 L178 52 M188 12 L148 22 U- 1.2;g bob;l M100 8 V44 U- 1;c 100 50 7 U-;c 100 42 4.4 U-;l M94 48 l-9 -6 M94 51 l-10 0 M94 54 l-8 6 M106 48 l9 -6 M106 51 l10 0 M106 54 l8 6 U- 1.6;/`,
    middle: 'p M100 72 L146 104 V176 L100 208 L54 176 V104 Z z-;l M100 72 L146 104 V176 L100 208 L54 176 V104 Z M100 80 L139 108 V172 L100 200 L61 172 V108 Z U- 2;p M78 136 Q76 108 100 108 Q124 108 122 136 L114 142 V152 H86 V142 Z W-;p M122 144 Q124 172 100 172 Q76 172 78 144 L86 152 H114 Z W~;c 91 132 6 z-;c 109 132 6 z-;p M100 138 l3.4 6 h-6.8 Z z-;l M93 146 V152 M100 146 V152 M107 146 V152 z- 1.6',
  },
  // rows of waves, a compass and a pair of fish
  ocean: {
    half: `${many(8, (r) => many(7, (c) => { const x = c * 34 + (r % 2 ? -17 : 0), y = r * 19 + 14; return `c ${x} ${y} 17 ${r % 2 ? 'v' : 'V'}-;l M${x - 14} ${y} a14 14 0 0 1 28 0 M${x - 9} ${y} a9 9 0 0 1 18 0 M${x - 4} ${y} a4 4 0 0 1 8 0 ${r % 2 ? 'a' : 'b'}- 2`; }))};${rim(5, 9, 4)};t 100 48 0;p M-34 0 Q-10 -20 18 0 Q-10 20 -34 0 Z U-;p M14 0 L34 -12 Q28 0 34 12 Z U-;c -22 -3 2.4 v-;l M-12 -8 q5 8 0 16 M-3 -8 q5 8 0 16 V- 2;/`,
    middle: 'c 100 140 56 v-;l M100 86 A54 54 0 1 1 99.9 86 U- 3;a 32 100 140;l M100 91 V95 U- 1.4;/;a 4 100 140;p M100 99 L108 132 L100 140 Z U-;p M100 99 L92 132 L100 140 Z a-;/;a 4 100 140;p M129 111 L112 133 L106 128 Z O-;/;c 100 140 7 v-;c 100 140 4 U-',
  },
  // a painted vase: key pattern, tongues, rays and an all-seeing eye
  myths: {
    half: `r 0 0 200 24 0 z-;n 8 26 0;l M-2 19 V6 H18 V16 H6 V11 H12 U- 2.4;/;r 0 24 200 3 0 U-;${many(14, (i) => `p M${i * 15 - 2} 30 h11 v10 q-5.5 9 -11 0 Z ${i % 2 ? 'U' : 'O'}-`)};r 0 52 200 2 0 U-;${many(9, (i) => `l M${i * 26 - 10} 78 q0 -14 12 -14 q10 0 10 9 q0 7 -7 7 q-5 0 -5 -5 b- 2.6;l M${i * 26 - 10} 78 q0 8 13 8 b- 2.6`)};r 0 94 200 2 0 U-;${many(13, (i) => `p M${i * 17 - 8} 141 L${i * 17} 100 L${i * 17 + 8} 141 Z ${i % 2 ? 'u' : 'a'}-`)}`,
    middle: `c 100 140 48 z-;l M100 95 A45 45 0 1 1 99.9 95 U- 3;${many(16, (i) => `p ${ray(100, 140, 16, i, 0.1, 40)} ${i % 2 ? 'U' : 'O'}-`)};c 100 140 28 z-;p M74 140 Q100 116 126 140 Q100 164 74 140 Z W-;c 100 140 11 B-;c 100 140 5.4 z-;c 103 136 2 W-`,
  },
  // a star chart: rings, constellations and a ringed planet
  space: {
    half: `${many(44, (i) => `c ${(i * 73) % 196 + 2} ${(i * 47) % 138 + 2} ${0.8 + (i % 3) * 0.5} ${i % 5 ? 'e' : 'U'}-`)};${[150, 124, 98].map((r, i) => `l M${100 - r} 140 A${r} ${r} 0 0 1 ${100 + r} 140 ${['a', 'b', 'a'][i]}- 1.4`).join(';')};c 38 48 7 C-;c 36 46 2 W-;c 168 88 9 R-;l M155 92 Q168 82 182 82 U- 1.6;c 122 20 5 M-;l M34 88 L52 74 L70 82 L88 62 L112 58 L134 72 L128 50 L112 58 U- 1.2;${[[34, 88], [52, 74], [70, 82], [88, 62], [112, 58], [134, 72], [128, 50]].map(([x, y]) => `s ${x} ${y} 4 U-`).join(';')};${rim(6, 12, 3)};l M20 14 H50 M150 14 H180 M14 20 V50 M186 20 V50 U- 1.4`,
    middle: 'l M36 164 Q100 190 164 116 U- 7;c 100 140 42 O-;p M60 128 Q100 112 141 130 L142 138 Q100 122 58 138 Z Y-;p M60 152 Q100 138 140 153 L136 162 Q100 148 64 162 Z R-;c 84 122 6 Y-;c 118 146 4 Y-;l M36 164 Q30 178 60 170 Q130 152 160 122 Q176 104 164 102 Q156 102 142 112 U- 6;l M36 164 Q30 178 60 170 Q130 152 160 122 Q176 104 164 102 V- 1.6',
  },
  // the dig: bones laid in stone, leaves pressed round them
  dinos: {
    half: `${many(6, (r) => `p M0 ${r * 25} q25 -9 50 0 t50 0 t50 0 t50 0 V141 H0 Z ${['V', 'u', 'a', 'V', 'u', 'v'][r]}-`)};${rim(5, 9, 4)};${many(3, (k) => { const s = [1, -1, 1][k], x = [34, 166, 100][k], y = [66, 66, 48][k]; return `t ${x} ${y} ${[-30, 30, 0][k]} ${k === 2 ? 0.7 : 1};l M0 38 Q${4 * s} 4 0 -38 L- 3;${many(6, (i) => `p M0 ${26 - i * 11} q${-14} ${-2} ${-20 + i * 2} ${-14} q12 0 ${20 - i * 2} 14 Z L-;p M0 ${26 - i * 11} q14 -2 ${20 - i * 2} -14 q-12 0 ${-20 + i * 2} 14 Z L-`)};/`; })};c 72 100 4 b-;l M69 100 a3 3 0 1 1 3 3 v- 1.2;c 130 98 5 b-;l M127 98 a3 3 0 1 1 3 3 v- 1.2`,
    middle: 'p M52 132 Q60 104 98 98 Q142 96 152 128 Q156 160 122 178 Q74 188 54 164 Q46 148 52 132 Z v-;p M58 148 Q56 118 82 114 Q92 104 116 108 Q144 112 144 136 Q142 150 126 152 H106 L70 170 L68 162 L62 166 Z U-;c 122 130 9 v-;c 125 127 2.6 Y-;e 76 132 4 5 v-;l M72 156 l3 7 M80 154 l3 7 M88 151 l3 7 M96 148 l3 7 v- 2;p M74 178 l4 -8 l28 -12 h20 q4 8 -8 12 Z U-',
  },
};
