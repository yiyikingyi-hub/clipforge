import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneEditor, dropPosition } from '../src/studio/scene-edits.mjs';
import { createStudioServer } from '../src/studio/server.mjs';

function setup(commit, limit) {
  const state = { board: { language: 'en', totalDurationSec: 999, scenes: ['A', 'B', 'C'].map((narration, i) => ({
    id: 'scene-' + (i + 1), index: i + 1, narration, highlightWords: [narration],
    estimatedDurationSec: 2 + i, sourceRef: { startSec: i * 5 }
  })) } };
  const editor = createSceneEditor(async (next) => {
    if (commit) await commit(next);
    state.board = next;
  }, limit);
  return { state, editor, edit: (type, index, to) => editor.apply(state.board, { type, index, to }),
    order: () => state.board.scenes.map((s) => s.narration).join('') };
}

test('drop positions account for the removed shot in both directions', () => {
  assert.equal(dropPosition(0, 2, true), 2);
  assert.equal(dropPosition(0, 2, false), 1);
  assert.equal(dropPosition(2, 0, false), 0);
  assert.equal(dropPosition(2, 0, true), 1);
  assert.equal(dropPosition(1, 1, true), 1);
});

test('move, undo and redo keep later narration changes with their shot', async () => {
  const { state, edit, order } = setup();
  const original = state.board;
  assert.equal(await edit('move', 2, 0), 0);
  assert.equal(order(), 'CAB');
  assert.equal(original.scenes[0].narration, 'A');
  state.board.scenes[0].narration = 'X';
  await edit('undo');
  assert.equal(order(), 'ABX');
  await edit('redo');
  assert.equal(order(), 'XAB');
  assert.equal(state.board.scenes[0].sourceRef.startSec, 10);
  assert.deepEqual(state.board.scenes.map((s) => [s.index, s.id]), [[1, 'scene-1'], [2, 'scene-2'], [3, 'scene-3']]);
});

test('duplicates have independent metadata and new edits invalidate redo', async () => {
  const { editor, state, edit, order } = setup();
  await edit('duplicate', 0);
  assert.equal(order(), 'AABC');
  state.board.scenes[1].highlightWords.push('new');
  assert.deepEqual(state.board.scenes[0].highlightWords, ['A']);
  await edit('undo');
  await edit('redo');
  assert.deepEqual(state.board.scenes[1].highlightWords, ['A', 'new']);
  await edit('undo');
  await edit('remove', 0);
  assert.equal(editor.canRedo, false);
  await edit('remove', 0);
  await assert.rejects(edit('remove', 0));
  await edit('undo');
  assert.equal(order(), 'BC');
  editor.reset();
  assert.equal(editor.canUndo, false);
  assert.equal(editor.canRedo, false);
});

test('failed rebuilds keep history and no-op moves never rebuild', async () => {
  let calls = 0;
  const { editor, edit, order } = setup(() => { if (++calls === 2) throw Error('offline'); });
  await edit('move', 0, 0);
  await edit('move', 0, -1);
  assert.equal(calls, 0);
  await edit('remove', 1);
  await assert.rejects(edit('undo'), /offline/);
  assert.equal(order(), 'AC');
  assert.equal(editor.canUndo, true);
  await edit('undo');
  assert.equal(order(), 'ABC');
});

test('history is bounded and overlapping edits are ignored', async () => {
  const { editor, edit, order } = setup(null, 1);
  const pending = edit('move', 0, 2);
  assert.equal(await edit('remove', 0), null);
  await pending;
  await edit('duplicate', 1);
  await edit('undo');
  assert.equal(order(), 'BCA');
  assert.equal(editor.canUndo, false);
});

test('Studio rebuild updates duration, voice, subtitles and shot IDs together', async (t) => {
  const server = await createStudioServer({ port: 0 });
  t.after(() => server.close());
  const post = (storyboard) => fetch(server.url + '/api/rebuild', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ storyboard })
  });
  const { state, edit } = setup();
  await edit('move', 2, 0);
  await edit('duplicate', 0);
  const res = await post(state.board);
  assert.equal(res.status, 200);
  const { storyboard, timeline } = await res.json();
  assert.equal(storyboard.totalDurationSec, 13);
  assert.equal(timeline.totalDurationMs, 13000);
  for (const track of ['voice', 'subtitles']) {
    assert.deepEqual(timeline.tracks[track].map((s) => s.text), ['C', 'C', 'A', 'B']);
    assert.deepEqual(timeline.tracks[track].map((s) => s.startMs), [0, 4000, 8000, 10000]);
  }
  assert.equal((await post({ scenes: [] })).status, 400);
});
