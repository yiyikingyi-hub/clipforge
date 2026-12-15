import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createStudioServer } from '../src/index.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, '../bin/clipforge.mjs');
const SAMPLE_PATH = path.resolve(__dirname, '../examples/sample-brief.md');

test('CLI templates, doctor, ingest, and build work end-to-end', async () => {
  // 1. templates --json
  const tplRes = await execFileAsync(process.execPath, [BIN_PATH, 'templates', '--json']);
  const tplJson = JSON.parse(tplRes.stdout);
  assert.ok(tplJson.templates['hook-pain-solution']);
  assert.ok(tplJson.aspects['9:16']);

  // 2. doctor --json
  const docRes = await execFileAsync(process.execPath, [BIN_PATH, 'doctor', '--json']);
  const docJson = JSON.parse(docRes.stdout);
  assert.equal(docJson.node, process.version);

  // 3. ingest --json
  const ingRes = await execFileAsync(process.execPath, [BIN_PATH, 'ingest', SAMPLE_PATH, '--json']);
  const ingJson = JSON.parse(ingRes.stdout);
  assert.equal(ingJson.brief.language, 'zh');
  assert.ok(ingJson.brief.segments.length >= 4);

  // 4. build --offline --json -> verify all exported files
  const tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-build-'));
  try {
    const buildRes = await execFileAsync(process.execPath, [
      BIN_PATH,
      'build',
      SAMPLE_PATH,
      '--out',
      tmpOut,
      '--template',
      'hook-pain-solution',
      '--aspect',
      '9:16',
      '--offline',
      '--json'
    ]);
    const summary = JSON.parse(buildRes.stdout);
    assert.ok(summary.scenes >= 4);
    assert.ok(summary.subtitles >= 4);
    assert.ok(summary.viralScore.total >= 50);

    const expectedFiles = [
      'brief.json',
      'storyboard.json',
      'timeline.json',
      'subtitles.srt',
      'subtitles.ass',
      'render.ps1',
      'render.sh',
      path.join('capcut-draft', 'draft_content.json'),
      path.join('capcut-draft', 'draft_meta_info.json')
    ];
    for (const rel of expectedFiles) {
      const stat = await fs.stat(path.join(tmpOut, rel));
      assert.ok(stat.size > 0, `Expected non-empty file: ${rel}`);
    }
  } finally {
    await fs.rm(tmpOut, { recursive: true, force: true });
  }
});

test('Web Studio HTTP server serves UI and full plan/rebuild/export REST workflow', async () => {
  const tmpExport = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-studio-'));
  const studio = await createStudioServer({ port: 0, exportBaseDir: tmpExport });
  try {
    // GET / (verify GitHub aesthetic UI, gzip & X-Response-Time header)
    const tUi = performance.now();
    const uiRes = await fetch(`${studio.url}/`);
    const uiMs = performance.now() - tUi;
    assert.equal(uiRes.status, 200);
    assert.ok(uiRes.headers.get('x-response-time'));
    assert.ok(uiMs < 500, `Expected fast UI response, got ${uiMs}ms`);
    const html = await uiRes.text();
    assert.match(html, /ClipForge Studio/);
    assert.match(html, /stage-viewport/);
    // Validate inline browser script parses cleanly with zero syntax errors
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1].length > 500);
    assert.doesNotThrow(() => new Function(scriptMatch[1]));

    // GET /api/status
    const statusRes = await fetch(`${studio.url}/api/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.name, 'ClipForge Studio');

    // GET /api/catalog (6 categorized templates + 4 creator samples)
    const catRes = await fetch(`${studio.url}/api/catalog`);
    assert.equal(catRes.status, 200);
    const catJson = await catRes.json();
    assert.equal(Object.keys(catJson.templates).length, 6);
    assert.equal(catJson.samples.length, 4);

    // GET /api/sample?id=podcast-srt
    const sampleRes = await fetch(`${studio.url}/api/sample?id=podcast-srt`);
    const sampleJson = await sampleRes.json();
    assert.ok(sampleJson.content.length > 50);

    // POST /api/plan (verify live previews + CapCut JSON + fast computeMs)
    const planRes = await fetch(`${studio.url}/api/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: sampleJson.content,
        template: 'podcast-clip',
        aspect: '9:16',
        subtitleTheme: 'neon-impact',
        speechRate: 1.1
      })
    });
    assert.equal(planRes.status, 200);
    const planJson = await planRes.json();
    assert.ok(planJson.storyboard.scenes.length >= 4);
    assert.equal(planJson.timeline.subtitleTheme, 'neon-impact');
    assert.equal(planJson.storyboard.hookAlternatives.length, 3);
    assert.ok(planJson.previews.ass.includes('[V4+ Styles]'));
    assert.ok(planJson.previews.ffmpegPs1.includes('$ErrorActionPreference'));
    assert.ok(planJson.previews.capcutJson.includes('canvas_config'));
    assert.ok(typeof planJson.computeMs === 'number' && planJson.computeMs < 500);

    // POST /api/rebuild (simulate live user edit)
    planJson.storyboard.scenes[0].narration = '更新后的黄金三秒开场钩子！';
    const rebuildRes = await fetch(`${studio.url}/api/rebuild`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyboard: planJson.storyboard,
        aspect: '16:9',
        subtitleTheme: 'cyber-gold'
      })
    });
    assert.equal(rebuildRes.status, 200);
    const rebuildJson = await rebuildRes.json();
    assert.equal(rebuildJson.timeline.aspect.id, '16:9');
    assert.match(rebuildJson.timeline.tracks.subtitles[0].text, /更新后的黄金三秒/);

    // POST /api/export
    const expRes = await fetch(`${studio.url}/api/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyboard: planJson.storyboard,
        timeline: rebuildJson.timeline
      })
    });
    assert.equal(expRes.status, 200);
    const expJson = await expRes.json();
    assert.ok(expJson.files.includes('capcut-draft/draft_content.json'));
    const stat = await fs.stat(path.join(expJson.outputDir, 'subtitles.ass'));
    assert.ok(stat.size > 0);
  } finally {
    await studio.close();
    await fs.rm(tmpExport, { recursive: true, force: true });
  }
});
