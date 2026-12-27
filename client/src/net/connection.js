import { ACTION_NAMES } from '../packs/active.js';
import { loadPack, packReady, wait } from '../packs/index.js';
import { addMoves } from '../game/lastTurn.js';
import { addGame } from '../store/profile.js';
import { useAppStore, waitingOn } from '../store/useAppStore.js';
import { reducedMotion, snapshot, flightsLeft } from '../table/flight.js';
import { onNudge, watchTouches } from './nudge.js';
import { getDevice, onProfile } from './device.js';

let ws = null;
let table = null; // the practice table, while one is being played (see practice.js)
let reconnectTimer = null;

// By default the game server is whatever served this page, which is how `bun start` works. When the
// client is hosted separately (a static host like Vercel cannot run a WebSocket server), point it
// at the real server with VITE_WS_URL at build time, e.g. wss://deal.example.com/ws
function wsUrl() {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured) {
    const url = configured.replace(/^http/, 'ws');
    return /\/ws\/?$/.test(url) ? url.replace(/\/$/, '') : `${url.replace(/\/$/, '')}/ws`;
  }
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}

// Housekeeping: nobody is waiting for an answer to these.
const QUIET = new Set(['reconnect', 'listRooms', 'saveProfile', 'forgetMe', 'clearGames', 'setPack', 'setRules', 'kick', 'nudge', 'here', 'react', 'addComputer']);

// Returns whether it went out. Anything a player asked for is remembered until it is answered, so
// the screen can show it is on its way and a second press of the same thing does nothing.
export function send(msg) {
  const open = !!table || lineOpen();
  const quiet = QUIET.has(msg.type);
  const raw = JSON.stringify(msg);
  const store = useAppStore.getState();
  if (!open) {
    if (!quiet && msg.type !== 'leaveRoom') store.pushToast('Not connected. Try again in a moment.');
    return false;
  }
  if (!quiet) {
    const before = waitingOn(store);
    if (before?.raw === raw) return false;
    const cards = [...(before?.cards || []), msg.cardId, ...(msg.cardIds || []), ...(msg.doubleIds || [])].filter(Boolean);
    const sent = { raw, msg, cards, view: store.view, lobby: store.lobby };
    store.setSent(sent);
    // No answer for a while: make sure the line is alive, and in the end let them press again.
    setTimeout(() => { if (waitingOn(useAppStore.getState()) === sent) checkLine(); }, 4000);
    setTimeout(() => { if (useAppStore.getState().sent === sent) useAppStore.getState().setSent(null); }, 12000);
  }
  (table || ws).send(raw);
  return true;
}

const lineOpen = () => !!ws && ws.readyState === WebSocket.OPEN;
// Losing the line is no matter at the practice table.
const setLine = (up) => { if (!table) useAppStore.getState().setConnected(up); };

/* ---------- practice ---------- */

function hearTable(raw) {
  const { type } = JSON.parse(raw);
  if (type === 'lobby' || type === 'joined') return; // straight to the cards, and no seat to come back to on the server
  if (type !== 'roomList') { take(raw); return; }
  table = null;
  const store = useAppStore.getState();
  store.setSent(null);
  leaving = false;
  store.setGuided(false);
  useAppStore.setState({ practice: false, connected: lineOpen() });
  store.showHome([]);
  if (lineOpen()) send({ type: 'listRooms' });
}

async function sitDown() {
  const { openTable } = await import('./practice.js');
  table = openTable(hearTable);
  useAppStore.setState({ practice: true, connected: true });
  return table;
}

// `count` computer players of that `level`, or with `guide` the first game with hints, dealt straight away.
export async function practise(how) {
  if (table) return;
  await sitDown();
  useAppStore.getState().setGuided(!!how.guide);
  send({ type: 'practise', ...how });
}

export async function resumePractice() {
  if (table || localStorage.getItem('md-token') || useAppStore.getState().invited || !localStorage.getItem('md-practice')) return;
  const { resumeTable } = await import('./practice.js');
  if (resumeTable(await sitDown())) return;
  table = null;
  useAppStore.setState({ practice: false, connected: lineOpen() });
}

// Leaves the room, from the waiting room or in the middle of a game.
let leaving = false;
export function leaveRoom() {
  leaving = true;
  localStorage.removeItem('md-token');
  localStorage.removeItem('md-screen');
  // With the line down there is nobody to tell: the others can play on without you after a minute.
  if (!send({ type: 'leaveRoom' }) && !useAppStore.getState().connected) useAppStore.getState().showHome([]);
}

// This browser shows the table for everyone: a new one, or the one with that code.
export const beTable = (roomId) => send(roomId ? { type: 'watch', roomId } : { type: 'openTable', pack: useAppStore.getState().packId });

function playerName(view, pid) {
  const p = view.players.find((x) => x.id === pid);
  return p ? p.name : '?';
}

function handleGameEvents(view, before) {
  const store = useAppStore.getState();
  const name = (pid) => before?.players.find((p) => p.id === pid)?.name || 'Someone';
  for (const ev of view.events || []) {
    if (ev.type === 'action') {
      if (!reducedMotion()) continue; // the card itself is shown centre stage with a caption
      const name = playerName(view, ev.pid);
      const label = ev.action === 'rent' ? 'charged Rent' : `played ${ACTION_NAMES[ev.action] || ev.action}`;
      store.pushToast(`${name} ${label}${ev.targetId ? ' on ' + playerName(view, ev.targetId) : ''}`);
    } else if (ev.type === 'jsn') {
      store.stampRefusal(ev.pid === view.you ? 'by you' : `by ${playerName(view, ev.pid)}`);
    } else if (ev.type === 'skipped') {
      store.pushToast(ev.pid === view.you ? 'You were skipped' : `${playerName(view, ev.pid)} was skipped`);
    } else if (ev.type === 'left') {
      store.pushToast(`${name(ev.pid)} left the game`);
    } else if (ev.type === 'win') {
      const winner = playerName(view, ev.pid);
      const others = view.players.filter((p) => p.id !== view.you && !store.bots.includes(p.id)).map((p) => p.name); // the computer is only practice
      store.setWinInfo({ name: winner });
      if (others.length && view.you) store.updateProfile((p) => addGame(p, { won: ev.pid === view.you, winner, others, at: Date.now() }));
    }
  }
}

// The server says how long ago, because no two clocks agree.
function hearIdle(idle) {
  if (!idle) return;
  const now = Date.now();
  const { idle: before, myPid, setIdle } = useAppStore.getState();
  const nudged = idle.nudged && { pid: idle.nudged.pid, by: idle.nudged.by, at: now - idle.nudged.ago };
  setIdle({ since: now - idle.ago, nudged, dozing: idle.dozing });
  if (nudged?.pid === myPid && before?.nudged?.pid !== myPid) onNudge();
}

if (typeof window !== 'undefined') window.__mdSend = send; // for the scripted browser checks

let loading = null; // a deck being fetched, with the messages waiting behind it
const without = new Set(); // decks we stopped waiting for: the default deck stands in until they come
const DECK_WAIT = 8000;

async function tableDeck(id) {
  if (packReady(id)) return;
  const store = useAppStore.getState();
  const coming = loadPack(id);
  if (!without.has(id)) {
    useAppStore.setState({ gettingDeck: id });
    const here = await Promise.race([coming, wait(DECK_WAIT)]);
    useAppStore.setState({ gettingDeck: null });
    if (here) return;
    without.add(id);
    store.pushToast('This table’s deck did not download, so you see another one for now');
  }
  // It may still arrive, and can then simply take its place.
  coming.then((here) => {
    if (!here) return;
    without.delete(id);
    const { view, lobby, setPack } = useAppStore.getState();
    if ((view || lobby)?.pack === id) setPack(id);
  });
}

function onMessage(raw) {
  lastHeard = Date.now();
  if (raw.data === 'pong') return;
  if (table && JSON.parse(raw.data).type !== 'profile') return; // the list of open games can wait
  take(raw.data);
}

const NOT_YET = new Set(['profile', 'joined', 'watching']); // the room itself follows
function take(raw) {
  const msg = JSON.parse(raw);
  // Back in our seat only once the server has said where that is.
  if (!NOT_YET.has(msg.type) && !useAppStore.getState().connected) useAppStore.getState().setConnected(true);
  const pack = msg.pack || msg.view?.pack;
  if (!loading && (!pack || packReady(pack))) { handle(msg); return; }
  // The table's deck isn't here yet: fetch it, and keep everything that arrives meanwhile in order.
  const mine = (loading || Promise.resolve()).then(() => pack && tableDeck(pack)).then(() => handle(msg));
  loading = mine;
  mine.finally(() => { if (loading === mine) loading = null; });
}

// A shared screen has nobody waiting to play on it, so it finishes showing one move before it lays out
// the next. It never falls far behind: with several waiting it goes straight through them.
const MOST_WAITING = 3;
let waiting = [];
let nextUp = null;
function handle(msg) {
  const { view } = useAppStore.getState();
  if (!view || view.you || msg.type === 'roomList' || msg.type === 'roomClosed') {
    clearTimeout(nextUp);
    nextUp = null;
    waiting = [];
    apply(msg);
    return;
  }
  waiting.push(msg);
  if (!nextUp || waiting.length > MOST_WAITING) { clearTimeout(nextUp); nextUp = setTimeout(showNext, waiting.length > MOST_WAITING ? 0 : flightsLeft()); }
}
// One at a time, each in a turn of its own, so that every one is drawn.
function showNext() {
  nextUp = null;
  if (waiting.length) apply(waiting.shift());
  if (waiting.length) nextUp = setTimeout(showNext, waiting.length > MOST_WAITING ? 0 : flightsLeft());
}

function apply(msg) {
  const store = useAppStore.getState();
  if (store.rejoining && !NOT_YET.has(msg.type)) useAppStore.setState({ rejoining: false });

  switch (msg.type) {
    case 'joined': {
      localStorage.setItem('md-token', msg.token);
      localStorage.removeItem('md-screen');
      store.setIdentity(msg.pid, msg.roomId);
      break;
    }
    case 'watching': { // this browser is the table now, and still is after a reload
      localStorage.setItem('md-screen', msg.roomId);
      localStorage.removeItem('md-token');
      store.setIdentity(null, msg.roomId);
      break;
    }
    case 'profile': {
      onProfile(msg.player);
      break;
    }
    case 'error':
    case 'notice': {
      store.setSent(null);
      store.pushToast(msg.msg);
      break;
    }
    case 'roomList': {
      // Only someone who is in no room is sent this. If we thought we were, the room is gone.
      if ((store.screen === 'lobby' || store.screen === 'game') && !leaving) store.pushToast('That game has ended, or went on without you');
      if (store.screen !== 'home') localStorage.removeItem('md-token');
      localStorage.removeItem('md-screen');
      if (leaving) store.setSent(null);
      leaving = false;
      store.setWinInfo(null);
      store.showHome(msg.rooms);
      if (store.asTable) { useAppStore.setState({ asTable: '' }); beTable(store.asTable === 'new' ? '' : store.asTable); }
      break;
    }
    case 'roomClosed': {
      localStorage.removeItem('md-token');
      localStorage.removeItem('md-screen');
      store.pushToast(msg.msg || 'The host closed this game');
      store.showHome();
      send({ type: 'listRooms' });
      break;
    }
    case 'idle': {
      hearIdle(msg.idle);
      break;
    }
    case 'reaction': {
      store.setReaction({ pid: msg.pid, face: msg.face, to: msg.to });
      break;
    }
    case 'lobby': {
      if (store.asTable) useAppStore.setState({ asTable: '' }); // still at a table of our own
      store.setIdentity(msg.you, msg.roomId);
      if (store.invited) { const other = store.invited !== msg.roomId; useAppStore.setState({ invited: '' }); if (other) store.pushToast('You are still in this game. Leave it to join another.'); }
      store.setPack(msg.pack);
      store.showLobby(msg);
      store.setWinInfo(null);
      break;
    }
    case 'view': {
      store.setIdentity(msg.view.you, msg.roomId || store.myRoomId);
      const before = store.view;
      snapshot();
      if (store.asTable) useAppStore.setState({ asTable: '' });
      if (store.invited) { useAppStore.setState({ invited: '' }); store.pushToast('You are still in this game. Leave it to join another.'); }
      store.setPack(msg.view.pack);
      store.showGame(msg);
      useAppStore.setState({ moves: addMoves(!before || msg.view.turnNo < before.turnNo ? {} : store.moves, msg.view) });
      if (msg.view.phase === 'playing') store.setWinInfo(null);
      hearIdle(msg.idle);
      handleGameEvents(msg.view, before);
      // Coming back to a game that finished meanwhile.
      if (msg.view.phase === 'over' && !useAppStore.getState().winInfo) store.setWinInfo({ name: playerName(msg.view, msg.view.winner) });
      break;
    }
    default:
      break;
  }
}

// Phones drop the connection while the app is in the background, often without telling the page. A
// ping that goes unanswered means the line is dead: drop it and dial again.
const PING_EVERY = 25 * 1000;
const PONG_WITHIN = 5 * 1000;
let lastHeard = 0;
let pongTimer = null;

function checkLine() {
  if (document.hidden) return;
  if (!ws || ws.readyState !== WebSocket.OPEN) { connect(); return; }
  const asked = Date.now();
  ws.send('ping');
  clearTimeout(pongTimer);
  pongTimer = setTimeout(() => {
    if (lastHeard >= asked || document.hidden) return;
    const dead = ws;
    ws = null; // its own close event is ignored from here on
    dead?.close();
    setLine(false);
    connect();
  }, PONG_WITHIN);
}

let watching = false;
function watchNetwork() {
  if (watching) return;
  watching = true;
  watchTouches();
  window.addEventListener('online', connect);
  document.addEventListener('visibilitychange', checkLine);
  setInterval(checkLine, PING_EVERY);
}

export async function connect() {
  watchNetwork();
  await getDevice(); // the socket carries the cookie, so it has to be there first
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  ws = new WebSocket(wsUrl());

  ws.addEventListener('open', () => {
    const token = localStorage.getItem('md-token');
    if (token) { send({ type: 'reconnect', token }); return; }
    if (table) return;
    const screen = localStorage.getItem('md-screen');
    if (screen) { send({ type: 'watch', roomId: screen, again: true }); return; }
    setLine(true);
    send({ type: 'listRooms' });
  });

  ws.addEventListener('message', onMessage);

  const mine = ws;
  ws.addEventListener('close', () => {
    if (ws !== mine) return;
    setLine(false);
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 1500);
  });
}
