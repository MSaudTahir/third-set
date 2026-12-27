// A game against the computer runs in the page itself: the same hub the server uses, with one
// connection, so it starts at once and needs no internet. The table is kept in this browser after
// every move, so a reload comes back to it.
import { createHub } from '@server/hub.js';
import { paced } from '../ui/speed.js';

const KEY = 'md-practice';
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

// `hear(raw)` gets each message as text, as if it came down a line.
export function openTable(hear) {
  const hub = createHub({
    pace: () => paced(1),
    save: (room) => { try { localStorage.setItem(KEY, JSON.stringify(room)); } catch { /* private window: it just won't survive a reload */ } },
    drop: () => localStorage.removeItem(KEY),
  });
  const conn = { send: (msg) => { const raw = typeof msg === 'string' ? msg : JSON.stringify(msg); setTimeout(() => hear(raw)); } };
  hub.open(conn);
  return { send: (raw) => hub.message(conn, raw), hub, conn };
}

// Back to the table this browser was playing at. Returns whether there was one it could use.
export function resumeTable(table) {
  const room = kept();
  try {
    if (room.phase === 'lobby') throw new Error('not dealt');
    table.hub.restore([room]);
    table.send(JSON.stringify({ type: 'reconnect', token: room.tokens[0][0] }));
    return !!table.conn.roomId;
  } catch {
    localStorage.removeItem(KEY); // from an older version, or spoiled
    return false;
  }
}
