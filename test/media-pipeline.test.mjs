import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { indexMediaDirectory, probeBinary } from '../src/ingest/media-indexer.mjs';
import { buildTimeline } from '../src/editor/timeline.mjs';
import { matchAssetsToStoryboard } from '../src/editor/matcher.mjs';
import { compileFfmpegPlan } from '../src/exporter/ffmpeg-compiler.mjs';

async function workspace(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'clipforge-media-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('warm indexes refresh tags, isolate returned segments and invalidate changed files', async (t) => {
  const dir = await workspace(t);
  const file = path.join(dir, 'sample.png');
  await writeFile(file, 'placeholder');
  const first = await indexMediaDirectory(dir);
  assert.equal(first.summary.cacheMisses, 1);
  first.assets[0].activeSegments.push({ startSec: 10 });
  const warm = await indexMediaDirectory(dir, { customTags: { 'sample.png': ['new'] } });
  assert.equal(warm.summary.cacheHits, 1);
  assert.ok(warm.assets[0].tags.includes('new'));
  assert.deepEqual(warm.assets[0].activeSegments, []);
  await writeFile(file, 'replacement with another size');
  assert.equal((await indexMediaDirectory(dir)).summary.cacheMisses, 1);
});

test('black frames override unsafe timestamps and scene cuts without exceeding source duration', () => {
  const asset = { id: 'a', role: 'visual', kind: 'video', duration: 10, subjectProfile: {},
    visualEvents: { sceneCutsSec: [1], blackFrames: [
      { startSec: 3, endSec: 5 }, { startSec: 0, endSec: 1.5 }, { startSec: 4, endSec: 6 }
    ] } };
  const match = (estimatedDurationSec, startSec) => {
    const scenes = [{ id: 's', estimatedDurationSec, sourceRef: { startSec } }];
    const [shot] = matchAssetsToStoryboard({ scenes }, { assets: [asset] }).assignments;
    return [shot.inSec, shot.outSec];
  };
  assert.deepEqual(match(3, 2), [6, 9]);
  assert.deepEqual(match(2, 7), [7, 9]);
  assert.deepEqual(match(12, 0), [6, 10]);
  asset.duration = 0.6;
  assert.deepEqual(match(3, 0), [0, 0.6]);
});

function fixture() {
  return { totalDurationMs: 6000, aspect: { width: 160, height: 90, fps: 24 }, tracks: {
    video: [{ sourceType: 'video', assetPath: 'source.mp4', inMs: 0, outMs: 500, durationMs: 6000 }],
    voice: [{ audioPath: 'voice.wav', startMs: 2000 }],
    bgm: [{ assetPath: 'bed.wav', volumeDb: -12, ducking: true }]
  } };
}

test('only enable sidechain compression when requested and a real voice track exists', () => {
  const tl = fixture();
  const graph = () => compileFfmpegPlan(tl, { outputPath: 'test.mp4' }).filterComplex;
  assert.match(graph(), /sidechaincompress/);
  tl.tracks.bgm[0].ducking = false;
  assert.doesNotMatch(graph(), /sidechaincompress/);
  tl.tracks.bgm[0].ducking = true;
  tl.tracks.voice = [];
  assert.doesNotMatch(graph(), /sidechaincompress/);
});

test('FFmpeg holds short shots, attenuates a test tone under voice and restores it afterward', async (t) => {
  const ff = await probeBinary('ffmpeg');
  if (!ff.available) return t.skip('FFmpeg unavailable');
  const dir = await workspace(t);
  const run = (...args) => execFileSync(ff.bin, ['-loglevel', 'error', ...args], { cwd: dir, timeout: 30000 });
  run('-f', 'lavfi', '-i', 'color=red:s=160x90:r=24:d=1', '-c:v', 'libx264', 'source.mp4');
  run('-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', 'bed.wav');
  run('-f', 'lavfi', '-i', 'sine=frequency=1000:duration=1', 'voice.wav');
  const tl = fixture();
  tl.tracks.voice.push({ audioPath: 'voice.wav', startMs: 3000 });
  const plan = compileFfmpegPlan(tl, { outputPath: path.join(dir, 'render.mp4') });
  run(...plan.args);
  const frames = run('-i', 'render.mp4', '-map', '0:v', '-vf', 'scale=2:2', '-pix_fmt', 'gray', '-f', 'rawvideo', '-');
  assert.equal(frames.length / 4, 144);
  const audio = run('-i', 'render.mp4', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-');
  function level(at, hz) {
    let x = 0, y = 0;
    for (let i = 0; i < 1600; i++) {
      const value = audio.readFloatLE(4 * (Math.round(at * 8000) + i));
      const angle = 2 * Math.PI * i * hz / 8000;
      x += value * Math.cos(angle);
      y += value * Math.sin(angle);
    }
    return Math.hypot(x, y) / 800;
  }
  const before = level(1.4, 440), during = level(2.6, 440), after = level(4.6, 440);
  t.diagnostic(JSON.stringify({ before, during, after }));
  assert.ok(level(2.6, 1000) > 0.01);
  assert.ok(before > during * 1.5 && after > during * 1.5);
});

test('source windows cover beat-snapped scenes when footage is available', () => {
  const scenes = [{ id: 's', index: 1, estimatedDurationSec: 2 }];
  const assets = [{ id: 'a', role: 'visual', kind: 'video', duration: 8, subjectProfile: {} }];
  const timeline = buildTimeline({ scenes }, { assets }, { beatAnalysis: { bpm: 100, beatsMs: [2300] } });
  const [clip] = timeline.tracks.video;
  assert.equal(clip.durationMs, 2300);
  assert.equal(clip.outMs - clip.inMs, 2300);
  assert.equal(scenes[0].estimatedDurationSec, 2);
});

test('prefer usable footage even if overlapping blackouts cover a higher-scoring source', () => {
  const scenes = [{ id: 's', estimatedDurationSec: 2, visualKeywords: ['City'] }];
  const blackFrames = [{ startSec: 2, endSec: 4 }, { startSec: 0, endSec: 3 }];
  const black = { id: 'black', kind: 'video', role: 'visual', duration: 4,
    subjectProfile: {}, tags: ['city'], visualEvents: { blackFrames } };
  const clean = { ...black, id: 'clean', tags: [], visualEvents: {} };
  const assets = [black, clean];
  const result = matchAssetsToStoryboard({ scenes }, { assets });
  assert.equal(result.assignments[0].assetId, 'clean');
  assert.equal(blackFrames[0].startSec, 2);
  assert.equal(matchAssetsToStoryboard({ scenes }, { assets: [black] }).assignments[0].outSec, 2);
});

test('duration bonus depends on continuous clean time, not total file length', () => {
  const scenes = [{ id: 's', estimatedDurationSec: 3 }];
  const video = { kind: 'video', role: 'visual', duration: 5, subjectProfile: {} };
  const assets = [
    { ...video, id: 'split', visualEvents: { blackFrames: [{ startSec: 2, endSec: 3 }] } },
    { ...video, id: 'continuous' }
  ];
  assert.equal(matchAssetsToStoryboard({ scenes }, { assets }).assignments[0].assetId, 'continuous');
});

function slideshow(dir) {
  const video = ['red', 'blue'].map((color, i) => ({
    sourceType: 'image', assetPath: path.join(dir, color + '.png'),
    motion: i ? 'pan-right' : 'zoom-in', durationMs: 1000
  }));
  return compileFfmpegPlan({
    totalDurationMs: 2000, aspect: { width: 160, height: 90, fps: 24 }, tracks: { video }
  }, { outputPath: path.join(dir, 'slides.mp4') });
}

test('each still feeds exactly one input frame to zoompan', () => {
  const plan = slideshow('.');
  assert.ok(!plan.args.includes('-loop'));
  assert.equal(plan.filterComplex.match(/trim=end_frame=1,/g)?.length, 2);
  assert.equal(plan.filterComplex.match(/:d=24:s=160x90:fps=24/g)?.length, 2);
});

test('FFmpeg cuts to the next still at the exact scene boundary', async (t) => {
  const ff = await probeBinary('ffmpeg');
  if (!ff.available) return t.skip('FFmpeg unavailable');
  const dir = await workspace(t);
  const run = (...args) => execFileSync(ff.bin, ['-loglevel', 'error', ...args], { cwd: dir, timeout: 30000 });
  for (const color of ['red', 'blue']) {
    run('-f', 'lavfi', '-i', 'color=c=' + color + ':s=160x90', '-frames:v', '1', color + '.png');
  }
  run(...slideshow(dir).args);
  const pixels = run('-i', 'slides.mp4', '-map', '0:v', '-vf', 'scale=1:1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-');
  assert.equal(pixels.length, 48 * 3);
  for (let frame = 0; frame < 48; frame++) {
    const red = pixels[frame * 3], blue = pixels[frame * 3 + 2];
    assert.ok(frame < 24 ? red > blue : blue > red, 'wrong image at frame ' + frame);
  }
});
