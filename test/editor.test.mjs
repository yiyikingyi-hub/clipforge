import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ingestContent,
  directStoryboardOffline,
  buildTimeline,
  chunkNarrationForSubtitles,
  generateSrt,
  generateAss,
  formatSrtTime,
  formatAssTime,
  stylizeAssLine
} from '../src/index.mjs';

test('chunkNarrationForSubtitles splits long sentences into crisp short-video cues', () => {
  const zhChunks = chunkNarrationForSubtitles('只需要把你的原始文章丢给 ClipForge，它会自动提取高密度金句并按爆款节奏生成分镜脚本。', 'zh');
  assert.ok(zhChunks.length >= 2);
  for (const c of zhChunks) {
    assert.ok(c.length <= 20);
  }

  const enChunks = chunkNarrationForSubtitles('Drop any markdown article into ClipForge and get a complete viral timeline with highlighted subtitles in seconds.', 'en');
  assert.ok(enChunks.length >= 2);
});

test('buildTimeline aligns video, voice, subtitle, and bgm tracks with millisecond precision', () => {
  const brief = ingestContent(`# AI Video Automation
> Stop spending 4 hours editing one short video!
Manual subtitle timing is painful and slow.
ClipForge automates ingest, cuts, and dynamic subtitles in 30 seconds.
Star the repository to get started today.`);

  const storyboard = directStoryboardOffline(brief, { template: 'hook-pain-solution' });
  const fakeMedia = {
    rootDir: '/assets',
    ffprobeAvailable: false,
    assets: [
      {
        id: 'asset-1',
        kind: 'video',
        role: 'visual',
        path: '/assets/editing_clipforge.mp4',
        relativePath: 'editing_clipforge.mp4',
        filename: 'editing_clipforge.mp4',
        duration: 18,
        orientation: 'portrait',
        activeSegments: [{ startSec: 1.2, endSec: 9.0 }, { startSec: 10.5, endSec: 17.5 }],
        tags: ['editing', 'clipforge', 'video']
      },
      {
        id: 'asset-2',
        kind: 'image',
        role: 'visual',
        path: '/assets/workflow_chart.png',
        relativePath: 'workflow_chart.png',
        filename: 'workflow_chart.png',
        duration: 4,
        orientation: 'portrait',
        activeSegments: [],
        tags: ['workflow', 'chart', 'subtitle']
      },
      {
        id: 'asset-3',
        kind: 'audio',
        role: 'bgm',
        path: '/assets/bgm_beat.mp3',
        relativePath: 'bgm_beat.mp3',
        filename: 'bgm_beat.mp3',
        duration: 60,
        orientation: 'unknown',
        activeSegments: [],
        tags: ['bgm', 'beat']
      }
    ]
  };

  const timeline = buildTimeline(storyboard, fakeMedia, { aspect: '9:16', subtitleTheme: 'cyber-gold' });
  assert.equal(timeline.aspect.width, 1080);
  assert.equal(timeline.aspect.height, 1920);
  assert.equal(timeline.tracks.video.length, storyboard.scenes.length);
  assert.equal(timeline.tracks.bgm.length, 1);
  assert.equal(timeline.matchSummary.matchedMedia, storyboard.scenes.length);

  // Verify contiguous video track without gaps
  let cursor = 0;
  for (const clip of timeline.tracks.video) {
    assert.equal(clip.startMs, cursor);
    assert.ok(clip.endMs > clip.startMs);
    cursor = clip.endMs;
  }
  assert.equal(cursor, timeline.totalDurationMs);

  // Verify SRT & ASS output
  assert.equal(formatSrtTime(65432), '00:01:05,432');
  assert.equal(formatAssTime(65432), '0:01:05.43');
  const styled = stylizeAssLine('用 ClipForge 提速 10倍', ['ClipForge'], '&H0000D4FF');
  assert.match(styled, /\{\\c&H0000D4FF\\b1\\fscx110\\fscy110\}ClipForge\{\\r\}/);

  const srt = generateSrt(timeline);
  const ass = generateAss(timeline);
  assert.match(srt, /00:00:00,000 -->/);
  assert.match(ass, /PlayResX: 1080/);
  assert.match(ass, /PlayResY: 1920/);
  assert.match(ass, /Style: HookBanner/);
  assert.match(ass, /Dialogue: 1,/);
});

test('buildTimeline gracefully uses kinetic cards when no local media is provided', () => {
  const brief = ingestContent('# 测试标题\n别再浪费时间了，一键自动剪辑！');
  const sb = directStoryboardOffline(brief);
  const tl = buildTimeline(sb, null, { aspect: '16:9' });
  assert.equal(tl.aspect.width, 1920);
  assert.equal(tl.aspect.height, 1080);
  assert.equal(tl.matchSummary.kineticCards, tl.tracks.video.length);
});
