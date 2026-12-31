import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, chunkNarrationForSubtitles } from '../src/editor/timeline.mjs';
import { applyTimelinePatch } from '../src/editor/patcher.mjs';
import { inspectTimelineQuality } from '../src/inspect/inspector.mjs';
import { generateSrt, generateAss } from '../src/editor/subtitle-engine.mjs';

function project() {
  return buildTimeline({ language: 'en', scenes: [1, 2].map((index) => ({
    id: 'scene-' + index, index, role: 'hook', beatLabel: 'Intro', visualPrompt: 'City', estimatedDurationSec: 1.2,
    narration: 'Long narration for a short clip. '.repeat(6)
  })) });
}

function checkBounds(timeline) {
  for (const clip of timeline.tracks.video) {
    const cues = timeline.tracks.subtitles.filter((s) => s.sceneId === clip.sceneId);
    assert.equal(cues.length, 6);
    let cursor = clip.startMs;
    for (const cue of cues) {
      assert.equal(cue.startMs, cursor);
      assert.ok(cue.endMs > cursor);
      cursor = cue.endMs;
    }
    assert.equal(cursor, clip.endMs);
  }
}

test('dense narration stays inside each scene, even after a 400ms trim', () => {
  const original = project();
  checkBounds(original);
  const result = applyTimelinePatch(original, { ops: [{ op: 'trim', clipId: 'v-1', durationMs: 400 }] });
  assert.ok(result.ok);
  checkBounds(result.timeline);
  assert.equal(generateSrt(result.timeline).match(/ --> /g).length, 12);
  assert.equal(generateAss(result.timeline).match(/Dialogue: 1,/g).length, 12);
});

test('scene retiming fixes overlapping cues without touching video, text or other scenes', () => {
  const original = project();
  const damaged = structuredClone(original);
  damaged.tracks.subtitles[0].endMs = 3000;
  const result = applyTimelinePatch(damaged, { ops: [{ op: 'retime-subtitles', sceneId: 'scene-1' }] });
  assert.equal(result.receipt.appliedOps[0].count, 6);
  assert.deepEqual(result.timeline.tracks, original.tracks);
  assert.equal(damaged.tracks.subtitles[0].endMs, 3000);
  assert.equal(result.diff.subtitlesModified, 1);
});

test('retiming follows text weights and rejects missing scenes atomically', () => {
  const tl = project();
  tl.tracks.subtitles = tl.tracks.subtitles.slice(0, 2);
  tl.tracks.subtitles[0].text = 'abc';
  tl.tracks.subtitles[1].text = 'abcdefghi';
  const result = applyTimelinePatch(tl, { ops: [{ op: 'retime-subtitles' }] });
  assert.equal(result.timeline.tracks.subtitles[0].endMs, 400);
  const bad = applyTimelinePatch(tl, { ops: [
    { op: 'trim', clipId: 'v-1', durationMs: 800 },
    { op: 'retime-subtitles', sceneId: 'missing' }
  ] });
  assert.equal(bad.ok, false);
  assert.equal(tl.tracks.video[0].durationMs, 1200);
});

test('trim reserves manually timed cues and rejects conflicting anchors', () => {
  const ops = [
    { op: 'trim', clipId: 'v-1', durationMs: 2000 },
    { op: 'update-subtitle', subtitleId: 'sub-2', startMs: 500, endMs: 900 }
  ];
  const result = applyTimelinePatch(project(), { ops });
  checkBounds(result.timeline);
  assert.equal(result.timeline.tracks.subtitles[1].endMs, 900);
  ops[1].endMs = 2100;
  assert.equal(applyTimelinePatch(project(), { ops }).code, 'INVALID_SUBTITLE_TIMING');
});

test('reading speed counts visible graphemes and reports invalid intervals separately', () => {
  const tl = project();
  tl.language = 'zh';
  tl.tracks.subtitles = [
    { id: 'ok', text: '👩‍💻 你好', startMs: 0, endMs: 500 },
    { id: 'fast', text: '这是一段字幕', startMs: 500, endMs: 1000 },
    { id: 'bad', text: '越界', startMs: 1500, endMs: 2500 }
  ];
  const report = inspectTimelineQuality(tl);
  assert.equal(report.passed, false);
  assert.deepEqual(report.metrics.subtitleReadability, {
    maxCps: 9, peakCps: 12, fastSubtitles: [{ id: 'fast', startMs: 500, cps: 12 }], invalidSubtitleIds: ['bad']
  });
  const line = '一'.repeat(13) + '👩‍💻' + '二'.repeat(12);
  const chunks = chunkNarrationForSubtitles(line, 'zh');
  assert.ok(chunks[0].endsWith('👩‍💻'));
  assert.equal(chunks.join(''), line);
});
