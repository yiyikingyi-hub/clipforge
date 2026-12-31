import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { createStudioServer } from '../src/studio/server.mjs';
import { createMp4Renderer } from '../src/studio/mp4.mjs';
import { probeBinary } from '../src/ingest/media-indexer.mjs';

async function setup(t) {
  const server = await createStudioServer({ port: 0 });
  t.after(() => server.close());
  return (route, data) => fetch(server.url + '/api/' + route, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data)
  });
}

const project = {
  aspect: '16:9', storyboard: { language: 'en', title: 'Movie test', scenes: [
    { id: 'a', index: 1, estimatedDurationSec: 1.2, narration: 'Hello Studio', beatLabel: 'Start' }
  ] }
};

test('Studio only renders recent timelines and known quality modes', async (t) => {
  const post = await setup(t);
  const plan = await (await post('plan', { content: '# Demo\n\nStart with one shot. Then cut to the next.', forceOffline: true })).json();
  assert.ok(plan.renderId);
  assert.equal((await post('mp4', { timeline: plan.timeline })).status, 410);
  assert.equal((await post('mp4', { renderId: plan.renderId, quality: 'unknown' })).status, 400);
  const renderer = createMp4Renderer();
  const oldest = renderer.remember(plan.timeline);
  for (let i = 0; i < 12; i++) renderer.remember(plan.timeline);
  assert.equal((await renderer.serve({ renderId: oldest })).status, 410);
});

test('Studio returns playable preview and full MP4 with video, audio and visible captions', async (t) => {
  const ff = await probeBinary('ffmpeg'), probe = await probeBinary('ffprobe');
  if (!ff.available || !probe.available) return t.skip('requires FFmpeg and ffprobe');
  const post = await setup(t);
  const plan = await (await post('rebuild', project)).json();
  assert.ok(plan.renderId);
  for (const [quality, width, height] of [['preview', 960, 540], ['full', 1920, 1080]]) {
    const response = await post('mp4', { renderId: plan.renderId, quality });
    if (!response.ok) assert.fail(await response.text());
    assert.equal(response.headers.get('content-type'), 'video/mp4');
    const input = Buffer.from(await response.arrayBuffer());
    assert.equal(input.length, Number(response.headers.get('content-length')));
    const { streams } = JSON.parse(execFileSync(probe.bin, [
      '-v', 'error', '-show_streams', '-of', 'json', 'pipe:0'
    ], { input }));
    const video = streams.find((s) => s.codec_type === 'video');
    assert.deepEqual([video.width, video.height, video.codec_name], [width, height, 'h264']);
    assert.ok(streams.some((s) => s.codec_name === 'aac'));
    const pixels = execFileSync(ff.bin, [
      '-v', 'error', '-i', 'pipe:0', '-ss', '0.5', '-frames:v', '1',
      '-vf', 'crop=iw:ih/2:0:ih*0.45', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'
    ], { input, maxBuffer: 4 * 1024 * 1024 });
    assert.ok(pixels.some((p) => p > 180), 'caption pixels expected above the bottom bar');
  }
});

test('Studio rejects non-local media before invoking FFmpeg', async () => {
  const renderer = createMp4Renderer();
  const renderId = renderer.remember({ tracks: { video: [{ assetPath: 'https://example.invalid/clip.mp4' }] } });
  assert.equal((await renderer.serve({ renderId })).status, 400);
});

test('a disconnected request releases the single render slot', async (t) => {
  if (!(await probeBinary('ffmpeg')).available) return t.skip('requires FFmpeg');
  const renderer = createMp4Renderer();
  const post = await setup(t);
  const { timeline } = await (await post('rebuild', project)).json();
  const renderId = renderer.remember(timeline);
  const startAndCancel = async () => {
    const response = new PassThrough();
    const pending = renderer.serve({ renderId }, response);
    response.emit('close');
    return pending;
  };
  const first = startAndCancel();
  assert.equal((await renderer.serve({ renderId })).status, 409);
  assert.equal(await first, undefined);
  assert.equal(await startAndCancel(), undefined);
});
