// What every deck looks like from the outside: its card back, and the colours of the page around it.
// These ship with the page, so the deck picker can show all of them before any deck is loaded.
import { PALETTE, svgOf, tints } from './kit/draw.jsx';
import { BACKS } from './backs.js';

const backTones = (bg) => { const { a, b, e, u, v, w, z } = tints(bg); return { a, b, e, u, v, w, z }; };

// id: [background, border, page colours light to dark]
export const COVERS = {
  city: ['#2f6f5e', '#fbe9c4', ['#4a7568', '#30564d', '#1d3a36', '#101f20']],
  cars: ['#b8352f', '#fbf6ea', ['#6b3340', '#46222f', '#2b1620', '#180d14']],
  corporate: ['#2f4a70', '#f7f5ef', ['#3d5272', '#2a3b56', '#1b283d', '#101827']],
  music: ['#5a2f86', '#ffc35c', ['#5a3a78', '#402659', '#28173a', '#160c22']],
  movie: ['#7d1f2e', '#f5d58a', ['#6d2c3c', '#4a1b29', '#2f101a', '#19080f']],
  gaming: ['#2c2a78', '#ffd84a', ['#40409a', '#2b2a70', '#1b1a4a', '#0f0e2c']],
  sports: ['#2f7d46', '#fbf6ea', ['#2f6a55', '#1f4c40', '#14322d', '#0a1c1a']],
  family: ['#c25348', '#fff7e8', ['#8a5058', '#633842', '#41252f', '#23131a']],
  space: ['#262a66', '#ffd35c', ['#3c3f86', '#282a62', '#17173f', '#0b0b24']],
  food: ['#c9582f', '#fffaf0', ['#4d8576', '#35645a', '#214640', '#122a28']],
  haunted: ['#3a2c5a', '#f0a848', ['#4a3c68', '#33284c', '#201932', '#100c1b']],
  ocean: ['#1f6f8a', '#fbe7c2', ['#2c6f88', '#1c4f68', '#103549', '#081e2d']],
  myths: ['#34508c', '#f0d48a', ['#6a6086', '#4a4467', '#2f2b48', '#19172a']],
  trains: ['#7a2f28', '#f6cf7a', ['#4a5a6c', '#33414f', '#212b38', '#11171f']],
  dinos: ['#4f7a45', '#fdf6e3', ['#5e7550', '#42563a', '#2a3a28', '#151f16']],
};

// The whole back: half of it drawn, the same half turned round, and whatever sits in the middle.
const svg = (id, bg, line) => {
  const { half, middle = '' } = BACKS[id], pal = { ...PALETTE, V: bg, U: line, ...backTones(bg) };
  const top = svgOf(half, pal, 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 280" preserveAspectRatio="none"><clipPath id="h"><rect width="200" height="140.4"/></clipPath><rect width="200" height="280" fill="${bg}"/><g clip-path="url(#h)">${top}</g><g transform="rotate(180 100 140)"><g clip-path="url(#h)">${top}</g></g>${svgOf(middle, pal, 0)}</svg>`;
};

document.head.append(Object.assign(document.createElement('style'), {
  textContent: Object.entries(COVERS).map(([id, [bg, line, page]]) => `
[data-pack='${id}'][data-pack] { --card-back: ${bg} url("data:image/svg+xml,${encodeURIComponent(svg(id, bg, line)).replace(/'/g, '%27')}") center / 100% 100%; }
html[data-pack='${id}'] { ${page.map((c, i) => `--felt-${i + 1}: ${c};`).join(' ')} }`).join(''),
}));
