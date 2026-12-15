import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  ingestContent,
  parseSrtContent,
  coalesceSrtCues,
  parseSrtTimestamp,
  extractTextFromHtml,
  detectLanguage,
  extractKeywords,
  computeActiveSegments,
  extractTagsFromPath,
  readImageDimensions,
  indexMediaDirectory
} from '../src/index.mjs';

test('parseSrtTimestamp & parseSrtContent accurately parse cues', () => {
  assert.equal(parseSrtTimestamp('00:01:02,500'), 62.5);
  assert.equal(parseSrtTimestamp('01:00:00.250'), 3600.25);

  const srt = `1
00:00:00,000 --> 00:00:03,200
为什么 90% 的视频剪辑都太慢了？

2
00:00:03,200 --> 00:00:07,500
用开源工具 ClipForge 一键自动对齐字幕。
`;
  const cues = parseSrtContent(srt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 0);
  assert.equal(cues[0].endSec, 3.2);
  assert.match(cues[1].text, /ClipForge/);
});

test('ingestContent scores hooks, detects language, and extracts keywords', () => {
  const md = `# 为什么 90% 的开发者都在重复写剪辑脚本？

> 别再花 3 小时手动切视频了，这套 **ClipForge** 开源工具直接提速 10 倍！

## 痛点
手动打轴和找素材非常耗时、重复且容易出错。

## 解决方案
只需一键运行 **FFmpeg** 自动化流水线，自动生成高亮字幕和剪映草稿。
`;
  const brief = ingestContent(md);
  assert.equal(brief.language, 'zh');
  assert.equal(brief.format, 'markdown');
  assert.ok(brief.segments.length >= 3);
  assert.ok(brief.topHooks[0].hookScore >= 60);
  assert.ok(brief.keywords.includes('ClipForge'));
  assert.equal(detectLanguage('Build 10x faster viral videos with open source tools'), 'en');
  assert.ok(extractKeywords('**AI Video** automation with FFmpeg and CapCut').includes('AI Video'));
});

test('extractTextFromHtml strips scripts/styles and extracts title', () => {
  const html = '<html><head><title>Viral Workflow</title><style>body{color:red}</style></head><body><script>alert(1)</script><h1>Stop Editing Manually</h1><p>Automate everything in 30 seconds.</p></body></html>';
  const out = extractTextFromHtml(html);
  assert.equal(out.title, 'Viral Workflow');
  assert.match(out.text, /Stop Editing Manually/);
  assert.doesNotMatch(out.text, /alert/);
});

test('computeActiveSegments removes silence gaps cleanly', () => {
  const active = computeActiveSegments(12.0, [
    { startSec: 3.0, endSec: 5.0 },
    { startSec: 8.5, endSec: 10.0 }
  ]);
  assert.equal(active.length, 3);
  assert.equal(active[0].startSec, 0);
  assert.ok(active[0].endSec > 3.0 && active[0].endSec < 3.2);
  assert.ok(active[1].startSec < 5.0 && active[1].endSec > 8.5);
  assert.ok(active[2].endSec === 12);
});

test('indexMediaDirectory indexes synthetic image/video/audio assets and reads PNG dimensions', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-media-'));
  try {
    await fs.mkdir(path.join(tmpDir, 'broll'), { recursive: true });
    await fs.mkdir(path.join(tmpDir, 'bgm'), { recursive: true });

    // Minimal valid PNG header (1080x1920)
    const pngBuf = Buffer.alloc(32);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngBuf, 0);
    pngBuf.writeUInt32BE(13, 8);
    pngBuf.write('IHDR', 12, 'ascii');
    pngBuf.writeUInt32BE(1080, 16);
    pngBuf.writeUInt32BE(1920, 20);
    const pngPath = path.join(tmpDir, 'broll', 'coding_ai_demo.png');
    await fs.writeFile(pngPath, pngBuf);

    // Dummy audio & video files
    await fs.writeFile(path.join(tmpDir, 'bgm', 'upbeat_lofi_track.mp3'), Buffer.from('ID3dummy'));
    await fs.writeFile(path.join(tmpDir, 'broll', 'workflow_demo.mp4'), Buffer.from('00000018ftypmp42'));

    const dims = await readImageDimensions(pngPath);
    assert.deepEqual(dims, { width: 1080, height: 1920 });

    const tags = extractTagsFromPath('broll/coding_ai_demo.png');
    assert.ok(tags.includes('broll') && tags.includes('coding') && tags.includes('ai'));

    const indexed = await indexMediaDirectory(tmpDir);
    assert.equal(indexed.summary.total, 3);
    assert.equal(indexed.summary.images, 1);
    assert.equal(indexed.summary.videos, 1);
    assert.equal(indexed.summary.audios, 1);

    const imgAsset = indexed.assets.find((a) => a.kind === 'image');
    assert.equal(imgAsset.orientation, 'portrait');
    const bgmAsset = indexed.assets.find((a) => a.kind === 'audio');
    assert.equal(bgmAsset.role, 'bgm');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('v2 precision ingestor: readability HTML pruning, SRT coalescing, deduplication & WebP dimensions', async () => {
  // 1. Readability HTML isolation strips nav/footer/aside and decodes entities
  const richHtml = `<html><head><meta property="og:title" content="AI &amp; Video 10x" /></head><body>
    <nav><a href="/">Home</a><a href="/pricing">Pricing</a></nav>
    <article><h1>Stop Wasting 4 Hours Editing</h1><p>Use ClipForge to automate cuts &amp; subtitles in 30 seconds.</p></article>
    <footer>Copyright 2026 Example Inc. All rights reserved.</footer>
  </body></html>`;
  const htmlOut = extractTextFromHtml(richHtml);
  assert.equal(htmlOut.title, 'AI & Video 10x');
  assert.match(htmlOut.text, /Stop Wasting 4 Hours Editing/);
  assert.doesNotMatch(htmlOut.text, /Pricing|Copyright/);

  // 2. SRT coalescing merges fragmented cues within short gaps
  const merged = coalesceSrtCues([
    { id: 1, startSec: 0, endSec: 1.2, text: '别再花三小时' },
    { id: 2, startSec: 1.4, endSec: 2.9, text: '手动对字幕了！' },
    { id: 3, startSec: 4.5, endSec: 6.2, text: '试试 ClipForge 自动剪辑。' }
  ], 'zh');
  assert.equal(merged.length, 2);
  assert.equal(merged[0].text, '别再花三小时手动对字幕了！');
  assert.equal(merged[0].endSec, 2.9);

  // 3. Near-duplicate & boilerplate noise removal
  const noisy = `# 高精度采集实测
别再花 4 小时手动剪辑短视频了，效率直接翻倍！
别再花 4 小时手动剪辑短视频了，效率直接翻倍！
Copyright 2026 All rights reserved
https://example.com/spam-only-url
支持一键导出剪映草稿和动态高亮 ASS 字幕。`;
  const brief = ingestContent(noisy);
  assert.ok(brief.stats.duplicatesRemoved >= 1);
  assert.ok(brief.stats.noiseFilteredCount >= 2);
  assert.ok(brief.factAnchors.length >= 1);
  assert.ok(brief.stats.ingestMs < 100);

  // 4. WebP VP8X zero-dependency header dimension reader (1080x1920)
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-webp-'));
  try {
    const webp = Buffer.alloc(32);
    webp.write('RIFF', 0, 'ascii');
    webp.writeUInt32LE(24, 4);
    webp.write('WEBP', 8, 'ascii');
    webp.write('VP8X', 12, 'ascii');
    webp.writeUInt32LE(10, 16);
    const wMinus1 = 1080 - 1;
    const hMinus1 = 1920 - 1;
    webp[24] = wMinus1 & 0xff;
    webp[25] = (wMinus1 >> 8) & 0xff;
    webp[26] = (wMinus1 >> 16) & 0xff;
    webp[27] = hMinus1 & 0xff;
    webp[28] = (hMinus1 >> 8) & 0xff;
    webp[29] = (hMinus1 >> 16) & 0xff;
    const webpPath = path.join(tmpDir, 'vertical_cover.webp');
    await fs.writeFile(webpPath, webp);
    const dims = await readImageDimensions(webpPath);
    assert.deepEqual(dims, { width: 1080, height: 1920 });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
