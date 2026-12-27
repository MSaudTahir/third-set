// How fast the table moves: how long a played card is held up, how quickly cards fly, and in a
// practice game how long the computer thinks. Yours alone, kept in this browser.
let fast = false;
try { fast = localStorage.getItem('md-speed') === 'fast'; } catch { /* private window */ }

export const isFast = () => fast;
export function setFast(v) {
  fast = v;
  try { localStorage.setItem('md-speed', v ? 'fast' : 'normal'); } catch { /* private window */ }
}
// Milliseconds at the chosen speed.
export const paced = (ms) => (fast ? ms * 0.5 : ms);
