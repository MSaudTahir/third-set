// Pieces the scenery of several decks is built from. The horizon is y = 0 and a card is 200 wide.
// Tones of the set's own colour, light to dark: e b a T u v w z.
export const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(';');
export const box = (x, w, h, c = 'u') => `r ${x} ${-h} ${w} ${h} 0 ${c}-`;
export const gable = (x, w, h, roof, c = 'u') => `p M${x} 0 V${-h} L${x + w / 2} ${-h - roof} L${x + w} ${-h} V0 Z ${c}-`;
export const hill = (x, w, h, c = 'u') => `p M${x} 0 Q${x + w / 2} ${-2 * h} ${x + w} 0 Z ${c}-`;
export const peak = (x, w, h, c = 'u') => `p M${x} 0 L${x + w / 2} ${-h} L${x + w} 0 Z ${c}-`;
export const pine = (x, w, h, c = 'v') => `p M${x} -6 L${x + w / 2} ${-h} L${x + w} -6 Z ${c}-;r ${x + w / 2 - 2} -8 4 8 0 ${c}-`;
export const tree = (x, r, h, c = 'v') => `r ${x - 2.5} ${-h} 5 ${h} 0 ${c}-;c ${x} ${-h} ${r} ${c}-;c ${x - r * 0.7} ${-h + r * 0.5} ${r * 0.7} ${c}-;c ${x + r * 0.7} ${-h + r * 0.5} ${r * 0.7} ${c}-`;
export const panes = (x, y, across, down, dx, dy, w = 5, h = 7, c = 'b') => `n ${across} ${dx} 0;n ${down} 0 ${dy};r ${x} ${y} ${w} ${h} 0 ${c}-;/;/`;
export const puff = (x, y, k = 1, c = 'a') => `t ${x} ${y} 0 ${k};c -16 0 10 ${c}-;c 0 -7 15 ${c}-;c 17 0 11 ${c}-;r -26 0 54 11 5 ${c}-;/`;
export const wave = (y, w = 12, h = 5) => `M-6 ${y} q${w / 2} ${-h} ${w} 0${` t${w} 0`.repeat(Math.ceil(212 / w))}`;
export const stars = (c = 'e') => `g twinkle;c 58 58 1.6 ${c}-;c 176 74 2 ${c}-;c 22 96 1.5 ${c}-;/;c 150 54 1.3 ${c}-;c 92 52 1.2 ${c}-;c 186 118 1.4 ${c}-;c 12 66 1.8 ${c}-;c 120 62 1 ${c}-`;
