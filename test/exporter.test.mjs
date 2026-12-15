import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  ingestContent,
  directStoryboardOffline,
  buildTimeline,
  compileFfmpegPlan,
  escapeFfmpegFilterPath,
  buildCapCutDraft,
  writeCapCutDraft
} from '../src/index.mjs';

test('escapeFfmpegFilterPath properly escapes Windows drive colons and backslashes', () => {
  const escaped = escapeFfmpegFilterPath('C:\\Users\\demo\\subtitles.ass');
  assert.ok(!escaped.includes('\\Users'));
  assert.ok(escaped.includes('subtitles.ass'));
});

test('compileFfmpegPlan generates valid filter_complex, bash & powershell scripts', () => {
  const brief = ingestContent(`# 30秒做一条爆款视频
别再手动对字幕了！
ClipForge 自动匹配画面并生成高亮 ASS 字幕。
一键导出 MP4 和剪映草稿。`);
  const sb = directStoryboardOffline(brief);
  const tl = buildTimeline(sb, null, { aspect: '9:16' });

  const plan = compileFfmpegPlan(tl, {
    outputPath: './out/final.mp4',
    assPath: './out/subtitles.ass'
  });

  assert.ok(plan.args.includes('-filter_complex'));
  assert.ok(plan.args.includes('libx264'));
  assert.match(plan.filterComplex, /concat=n=/);
  assert.match(plan.filterComplex, /ass='/);
  assert.match(plan.filterComplex, /anull/);
  assert.match(plan.bashScript, /^#!\/usr\/bin\/env bash/);
  assert.match(plan.powershellScript, /\$ErrorActionPreference/);
});

test('buildCapCutDraft & writeCapCutDraft create microsecond-accurate CapCut/Jianying project files', async () => {
  const brief = ingestContent(`# CapCut Draft Test
> 为什么剪辑师都爱可二次精修的工作流？
因为黑盒视频改不了，而导出剪映草稿能 100% 保留每个轨道。`);
  const sb = directStoryboardOffline(brief);
  const tl = buildTimeline(sb, null, { aspect: '9:16' });

  const { draftContent, draftMetaInfo } = buildCapCutDraft(tl);
  assert.equal(draftContent.canvas_config.width, 1080);
  assert.equal(draftContent.canvas_config.height, 1920);
  assert.equal(draftContent.duration, tl.totalDurationMs * 1000);
  assert.equal(draftContent.tracks[0].type, 'video');
  assert.equal(draftContent.tracks[1].type, 'text');
  assert.equal(draftContent.tracks[0].segments.length, tl.tracks.video.length);
  assert.equal(draftMetaInfo.draft_id, draftContent.id);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-capcut-'));
  try {
    const written = await writeCapCutDraft(tl, tmpDir);
    const contentRaw = await fs.readFile(written.contentPath, 'utf8');
    const metaRaw = await fs.readFile(written.metaPath, 'utf8');
    assert.equal(JSON.parse(contentRaw).id, written.draftId);
    assert.equal(JSON.parse(metaRaw).draft_id, written.draftId);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
