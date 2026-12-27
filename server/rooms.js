// Room housekeeping, kept free of sockets so it can be tested on its own.
//
// Closing every tab used to leave a room in the list forever: only its host may close a room, and
// its host was gone. Rooms nobody is connected to are therefore swept. A waiting room goes quickly
// because it is cheap to recreate; a game in progress is held far longer so players can close a
// tab, come back, and carry on.
export const EMPTY_LOBBY_MS = 2 * 60 * 1000;
export const EMPTY_GAME_MS = 30 * 60 * 1000;

// Somebody is connected, or a screen is on and waiting for people to sit down.
export const inUse = (room) => [...room.connected.values()].some(Boolean) || (!room.players.length && room.screens?.size > 0);

// `clear(room)` empties a room whose time is up, and takes it out of `rooms` unless a screen still shows it.
export function sweepRooms(rooms, now = Date.now(), clear = (room) => rooms.delete(room.id)) {
  let removed = 0;
  for (const room of [...rooms.values()]) {
    if (inUse(room)) { room.emptySince = null; continue; }
    if (room.emptySince == null) { room.emptySince = now; continue; }
    const limit = room.phase === 'lobby' ? EMPTY_LOBBY_MS : EMPTY_GAME_MS;
    if (now - room.emptySince >= limit) {
      clear(room);
      removed++;
    }
  }
  return removed;
}
