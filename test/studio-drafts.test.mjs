import test from 'node:test';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { createDraftStore } from '../src/studio/drafts.mjs';
import { renderStudioHtml } from '../src/studio/ui.mjs';
import { createStudioServer } from '../src/studio/server.mjs';
import { VERSION } from '../src/version.mjs';

function fixture() {
  const values = new Map();
  const storage = {
    get length() { return values.size; },
    key: (i) => [...values.keys()][i],
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
  const data = { title: '字幕 🎞', source: 'script', brief: { title: 'test' }, storyboard: { scenes: [{ narration: '初稿' }] } };
  return { storage, data, store: createDraftStore(storage) };
}

test('drafts survive reopening, ignore unrelated and broken entries and delete individually', () => {
  const { storage, data, store } = fixture();
  storage.setItem('other', 'example');
  storage.setItem('clipforge:studio:v1:bad', '{');
  store.save('a', 0, data);
  data.storyboard.scenes[0].narration = '修改';
  store.save('b', 0, data);
  const reopened = createDraftStore(storage);
  assert.equal(reopened.list().length, 2);
  assert.equal(reopened.read('a').storyboard.scenes[0].narration, '初稿');
  reopened.remove('a');
  assert.equal(reopened.read('b').storyboard.scenes[0].narration, '修改');
  assert.equal(storage.getItem('other'), 'example');
});

test('stale tabs cannot overwrite a newer draft or resurrect a deleted one', () => {
  const { storage, data, store } = fixture();
  const other = createDraftStore(storage);
  const rev = store.save('a', 0, data);
  other.save('a', rev, { ...data, title: 'newer' });
  assert.throws(() => store.save('a', rev, data));
  assert.equal(store.read('a').title, 'newer');
  other.remove('a');
  assert.throws(() => store.save('a', rev, data));
  assert.equal(store.list().length, 0);
});

test('failed browser storage writes preserve the last saved revision', () => {
  const { storage, data, store } = fixture();
  store.save('a', 0, data);
  storage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => store.save('a', 1, { ...data, title: 'changed' }), /quota/);
  assert.equal(store.read('a').revision, 1);
  assert.equal(store.read('a').title, data.title);
});

test('the offline starter produces a working timeline without media and reports the package version', async (t) => {
  const html = renderStudioHtml();
  new Script(html.split('<script>')[1].split('</script>')[0]);
  assert.ok(html.includes('v' + VERSION));
  const studio = await createStudioServer({ port: 0 });
  t.after(() => studio.close());
  const get = async (route) => (await fetch(studio.url + route)).json();
  assert.equal((await get('/api/status')).version, VERSION);
  const sample = await get('/api/sample?id=ai-tool');
  const response = await fetch(studio.url + '/api/plan', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: sample.content, template: sample.recommendedTemplate, forceOffline: true })
  });
  assert.equal(response.status, 200);
  const plan = await response.json();
  assert.equal(plan.timeline.generator, 'ClipForge/' + VERSION);
  assert.ok(plan.timeline.tracks.video.length > 0);
  assert.ok(plan.timeline.tracks.subtitles.length > 0);
  assert.equal(plan.mediaIndex, null);
});
