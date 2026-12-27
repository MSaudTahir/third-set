// Where everything goes on the table, as plain numbers. Every player has a mat, the deck and the
// discard pile have a place of their own, and together they fill the table. Nobody's cards are
// bigger than anybody else's: the size is the largest at which every mat fits.
//
// Everything is in table units (a card is CW wide). `px` is how many units one screen pixel takes,
// for the few things that must stay readable however small the cards get.
export const CW = 116;
export const CH = 163;
export const GAP = 12;
export const BANK_GAP = 24;
export const FAN = 30;            // how far a bank's cards fan out past the first
const PAD = 14;
const GROW = 63;                  // room kept under every card, so a set can grow without moving the table
const MAX_SCALE = 1.1;
const MAX_COLS = 6;
export const PILE_GAP = 26;

export const stackLayers = (s) => s.cards.length + (s.house ? 1 : 0) + (s.hotel ? 1 : 0);
// A tall stack (a full set plus its buildings) overlaps more, so it stays on its mat.
export const stackStep = (s) => (stackLayers(s) > 3 ? 21 : 30);
const fan = (s) => (stackLayers(s) - 1) * stackStep(s);

// Ways to seat everybody, best first. 0 is you, 1 onwards go round the table from your left, P is
// the piles. `side` puts the piles in a column of their own. The key is how many others there are:
// none, once everybody else has left.
const WIDE = {
  0: [{ side: true, rows: [[0]] }],
  1: [{ side: true, rows: [[1], [0]] }],
  2: [{ rows: [[1, 'P', 2], [0]] }],
  3: [{ rows: [[1, 2, 3], ['P', 0]] }],
  4: [{ rows: [[2, 'P', 3], [1, 0, 4]] }],
};
const TALL = {
  0: [{ rows: [['P'], [0]] }],
  1: [{ rows: [[1], ['P'], [0]] }],
  2: [{ rows: [[1], [2], ['P'], [0]] }, { rows: [[1, 2], ['P'], [0]] }],
  3: [{ rows: [[1, 2], [3, 'P'], [0]] }, { rows: [[1], [2], [3], ['P'], [0]] }],
  4: [{ rows: [[1, 2], [3, 4], ['P'], [0]] }],
};

// On a screen of its own everybody sits round the table and nobody is nearest. The key is how many
// players there are, and they go clockwise.
const SHARED = {
  1: [{ side: true, rows: [[0]] }],
  2: [{ side: true, rows: [[0], [1]] }, { rows: [[0], ['P'], [1]] }, { rows: [[0, 'P', 1]] }],
  3: [{ rows: [[0, 1], ['P', 2]] }, { rows: [[0], [1], ['P'], [2]] }],
  4: [{ side: true, rows: [[0, 1], [3, 2]] }, { rows: [[0, 1], ['P'], [3, 2]] }],
  5: [{ rows: [[0, 1, 2], [4, 'P', 3]] }, { rows: [[0, 1], [4, 2], ['P', 3]] }, { rows: [[0, 1], ['P', 2], [4, 3]] }],
};

// A phone on its side is all width: everybody may go in one row, with no room kept for growing.
const isStrip = (h) => h < 330;
const strip = (n) => ({ rows: [[...Array.from({ length: n - 1 }, (_, i) => i + 1), 'P', 0]] });
const isCompact = (w, h) => w < 640 || isStrip(h);
const tagRoom = (px) => Math.max(32, 21 * px);
export const colsWidth = (cols) => cols * CW + (cols - 1) * GAP;
const matWidth = (cols) => PAD * 2 + colsWidth(cols) + BANK_GAP + CW + FAN;

// How far down each line of sets starts, and how tall they all are together.
export function lines(sets, cols, px) {
  const tops = [];
  let y = 0;
  for (let i = 0; i < Math.max(1, sets.length); i += cols) {
    tops.push(y);
    y += CH + Math.max(GROW, ...sets.slice(i, i + cols).map(fan)) + tagRoom(px);
  }
  return { tops, height: y };
}

// `s` is screen pixels to a table unit. `ui` makes what must stay readable bigger, for a TV across the room.
function measure(plan, players, w, h, s, { shared, ui }) {
  const unit = 1 / s, px = ui / s, compact = isCompact(w, h);
  const frame = (compact ? 9 : 15) * px, gap = (compact ? 6 : 10) * px;
  const head = (isStrip(h) ? 24 : compact ? 30 : 36) * px;
  const pile = { w: CW * 2 + PILE_GAP + PAD * 2 + 10, h: CH + PAD * 2 };
  const H = h * unit - frame * 2 - gap * 2;
  const left = frame + gap + (plan.side ? pile.w + gap : 0);
  const W = w * unit - left - frame - gap;
  const rows = [];
  for (const cells of plan.rows) {
    const free = W - gap * (cells.length - 1);
    let row = null;
    // More than six across only when somebody has more sets than that and there is room.
    for (let cols = Math.max(MAX_COLS, ...cells.map((c) => (c === 'P' ? 0 : players[c].sets.length))); cols >= 2 && !row; cols--) {
      const sized = cells.map((c) => (c === 'P' ? pile.w : matWidth(cols)));
      const need = sized.reduce((t, x) => t + x, 0);
      if (need > free) continue;
      const heights = cells.map((c) => (c === 'P' ? pile.h : (c || shared ? head : 0) + PAD * 2 + lines(players[c].sets, cols, px).height));
      row = { cells, cols, sized, spare: free - need, height: Math.max(...heights) };
    }
    if (!row) return null;
    rows.push(row);
  }
  const tall = rows.reduce((t, r) => t + r.height, 0) + gap * (rows.length - 1);
  if (tall > H) return null;
  return { px, frame, gap, head, pile, left, rows, spareH: H - tall, H };
}

function place(plan, players, w, h, s, how) {
  const m = measure(plan, players, w, h, s, how);
  const { px, frame, gap, head, rows } = m;
  const mats = [];
  let piles = null, y = frame + gap;
  for (const row of rows) {
    const height = row.height + m.spareH / rows.length;
    const seats = row.cells.filter((c) => c !== 'P').length;
    let x = m.left;
    row.cells.forEach((c, i) => {
      const width = row.sized[i] + (seats ? (c === 'P' ? 0 : row.spare / seats) : row.spare);
      if (c === 'P') piles = { x, y, w: width, h: height };
      else {
        const top = c || how.shared ? head : 0;
        const { height: tall } = lines(players[c].sets, row.cols, px);
        const block = colsWidth(row.cols) + BANK_GAP + CW + FAN * 0.5;
        mats[c] = { x, y, w: width, h: height, head: top, cols: row.cols, ox: (width - block) / 2, oy: top + Math.max(PAD, (height - top - tall) / 2) };
      }
      x += width + gap;
    });
    y += height + gap;
  }
  if (!piles) piles = { x: frame + gap, y: frame + gap, w: m.pile.w, h: m.H };
  return { scale: s, px, frame, PW: w / s, PH: h / s, mats, piles, compact: isCompact(w, h) };
}

// `players` starts with you, then everybody else in turn order. On a `shared` screen it is just the turn order.
export function tableLayout(players, w, h, { shared = false, ui = 1 } = {}) {
  const how = { shared, ui };
  const plans = shared ? SHARED[players.length] : [...(isStrip(h) ? [strip(players.length)] : []), ...(w > h * 1.05 ? WIDE : TALL)[players.length - 1]];
  let best = null;
  for (const plan of plans) {
    let lo = 0.05, hi = MAX_SCALE * ui;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      if (measure(plan, players, w, h, mid, how)) lo = mid; else hi = mid;
    }
    if (measure(plan, players, w, h, lo, how) && (!best || lo > best.s * 1.08)) best = { plan, s: lo };
  }
  return best && place(best.plan, players, w, h, best.s, how);
}
