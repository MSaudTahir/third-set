import { useState } from 'react';
import { isFast, setFast } from './speed.js';

export default function SpeedSwitch() {
  const [fast, set] = useState(isFast);
  const pick = (v) => { setFast(v); set(v); };
  return (
    <div className="seg" role="group" aria-label="Game speed">
      <button className={fast ? '' : 'on'} aria-pressed={!fast} onClick={() => pick(false)}>Normal</button>
      <button className={fast ? 'on' : ''} aria-pressed={fast} onClick={() => pick(true)}>Fast</button>
    </div>
  );
}
