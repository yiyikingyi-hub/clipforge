import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ingestContent,
  directStoryboard,
  directStoryboardOffline,
  estimateSpokenDuration,
  pickHighlightWords,
  parseJsonFromModel,
  VIRAL_TEMPLATES
} from '../src/index.mjs';

test('estimateSpokenDuration handles zh and en pacing', () => {
  const zhDur = estimateSpokenDuration('为什么90%的创作者都在浪费时间手动剪辑视频？', 'zh');
  const enDur = estimateSpokenDuration('Stop wasting three hours editing short videos manually every single day.', 'en');
  assert.ok(zhDur >= 2.0 && zhDur <= 8.0);
  assert.ok(enDur >= 2.5 && enDur <= 8.0);
});

test('pickHighlightWords prioritizes numbers and brief keywords', () => {
  const words = pickHighlightWords('只需 30 秒，用 ClipForge 把效率提升 10倍！', ['ClipForge', 'FFmpeg']);
  assert.ok(words.includes('30秒') || words.includes('30') || words.includes('10倍'));
  assert.ok(words.includes('ClipForge'));
});

test('directStoryboardOffline works across all 6 viral templates', async () => {
  const sample = `# 开源 AI 自动剪辑引擎实战

> 为什么 90% 的短视频剪辑效率上不去？

## 痛点
手动整理素材、切除静音停顿、逐条打字幕太耗时。

## 核心解法
一键高精度采集资料与本地视频素材，自动编排时间轴与爆款高亮字幕。

## 实测结果
单条短视频从 3 小时压缩到 5 分钟，同时支持导出剪映草稿二次精修。

## 立即体验
点赞收藏，评论区交流你的自动化剪辑工作流！
`;
  const brief = ingestContent(sample);

  for (const templateId of Object.keys(VIRAL_TEMPLATES)) {
    const sb = directStoryboardOffline(brief, { template: templateId });
    assert.equal(sb.mode, 'offline-heuristic');
    assert.equal(sb.templateId, templateId);
    assert.ok(sb.scenes.length >= 4);
    assert.ok(sb.totalDurationSec > 8);
    assert.ok(sb.viralScore.total >= 50 && sb.viralScore.total <= 100);
    assert.ok(sb.titles.douyin);
    assert.ok(sb.publishPack.hashtags.length >= 3);
    assert.equal(sb.hookAlternatives.length, 3);
  }
  assert.equal(Object.keys(VIRAL_TEMPLATES).length, 6);

  // directStoryboard with forceOffline returns same deterministic mode
  const sbAsync = await directStoryboard(brief, { forceOffline: true });
  assert.equal(sbAsync.mode, 'offline-heuristic');
});

test('parseJsonFromModel extracts fenced JSON cleanly', () => {
  const raw = 'Here is your storyboard:\n```json\n{"titles":{"douyin":"Test"},"scenes":[{"role":"hook","narration":"Hi"}]}\n```';
  const parsed = parseJsonFromModel(raw);
  assert.equal(parsed.titles.douyin, 'Test');
  assert.equal(parsed.scenes.length, 1);
});
