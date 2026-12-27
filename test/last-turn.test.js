import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDeck, cardById, deckFor } from '../shared/cards.js';

// The module takes its words from the deck in play, which only the client's build can load, so here
// it is given the default deck instead.
const source = readFileSync(new URL('../client/src/game/lastTurn.js', import.meta.url), 'utf8').replace(/^import .*$/m, '').replace('export function', 'return function');
const { ACTION_NAMES, money } = deckFor();
const addMoves = new Function('ACTION_NAMES', 'cardById', 'money', source)(ACTION_NAMES, cardById, money);

test('a turn is told play by play, and the next one starts afresh', () => {
  const cash = buildDeck().find((id) => cardById(id).kind === 'money');
  const view = (turnNo, events) => ({ turn: 'b', turnNo, you: 'a', players: [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Ben' }], events });
  const banked = { type: 'cardsMoved', cardIds: [cash], from: { pid: 'b', zone: 'hand' }, to: { pid: 'b', zone: 'bank' } };
  const debt = { type: 'action', pid: 'b', action: 'debtCollector', targetId: 'a' };
  let moves = addMoves({}, view(2, [banked]));
  moves = addMoves(moves, view(2, [debt]));
  assert.deepEqual(moves.b.did, [`banked ${money(cardById(cash).value)}`, `${ACTION_NAMES.debtCollector} on you`]);
  assert.equal(addMoves(moves, view(2, [])), moves);
  assert.equal(addMoves(moves, view(4, [banked])).b.did.length, 1);
});

test('a move taken back is no longer told', () => {
  const cash = buildDeck().find((id) => cardById(id).kind === 'money');
  const view = (from, to) => ({ turn: 'b', turnNo: 2, you: 'a', players: [], events: [{ type: 'cardsMoved', cardIds: [cash], from: { pid: 'b', zone: from }, to: { pid: 'b', zone: to } }] });
  const moves = addMoves({}, view('hand', 'bank'));
  assert.equal(moves.b.did.length, 1);
  assert.deepEqual(addMoves(moves, view('bank', 'hand')).b.did, []);
});
