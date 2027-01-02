import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

import {
  ingestContent,
  directStoryboard,
  buildTimeline,
  writeProjectBundle,
  applyTimelinePatch,
  diffTimelines,
  applyProjectPatch,
  listProjectHistory,
  undoProjectPatch,
  BUILTIN_BLUEPRINTS,
  extractBlueprintFromTimeline,
  validateBlueprint,
  loadBlueprint,
  applyBlueprintToOptions,
  applyBlueprintPacingToStoryboard,
  inspectTimelineQuality,
  inspectProjectDir,
  createStudioServer
} from '../src/index.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, '../bin/clipforge.mjs');

async function makeSampleBundle() {
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-v5-'));
  const brief = ingestContent(
    '# 30 秒自动剪辑爆款视频\n\n> 告别重型 Python 依赖和黑盒 MP4！\n\n## 核心突破\n支持人物识别、BGM 卡点、增量 Patch 与一键撤回。\n\n## 行动号召\n立刻体验 ClipForge v0.5 开源引擎！',
    { source: 'v5-test.md' }
  );
  const storyboard = await directStoryboard(brief, { template: 'hook-pain-solution', forceOffline: true });
  const timeline = buildTimeline(storyboard, null, { aspect: '9:16', subtitleTheme: 'cyber-gold' });
  const bundle = await writeProjectBundle({ brief, storyboard, timeline, outDir });
  return { outDir, brief, storyboard, timeline, bundle };
}

test('applyTimelinePatch enforces optimistic revision locking and executes atomic ops', async () => {
  const brief = ingestContent('# Fast Hook\n\n> Problem statement.\n\n## Solution\nClean zero-dep demo.\n\n## CTA\nTry it now!', { source: 't.md' });
  const sb = await directStoryboard(brief, { forceOffline: true });
  const tl = buildTimeline(sb, null, { aspect: '9:16' });
  assert.equal(tl.revision, 1);

  const conflict = applyTimelinePatch(tl, {
    expectedRevision: 99,
    ops: [{ op: 'trim', clipId: 'v-1', durationMs: 2200 }]
  });
  assert.equal(conflict.ok, false);
  assert.equal(conflict.code, 'REVISION_CONFLICT');

  const firstClip = tl.tracks.video[0];
  const secondClip = tl.tracks.video[1];
  const patched = applyTimelinePatch(tl, {
    expectedRevision: 1,
    actor: 'codex',
    reason: 'Tighten hook and refine mix',
    ops: [
      { op: 'trim', clipId: firstClip.id, durationMs: 2200 },
      { op: 'split', clipId: secondClip.id, atMs: 1200, secondMotion: 'pan-right' },
      { op: 'update-subtitle', index: 0, text: '30 秒自动完成爆款粗剪' },
      { op: 'set-bgm', assetPath: './bgm/beat.mp3', volumeDb: -20, ducking: true },
      { op: 'set-theme', theme: 'neon-impact' }
    ]
  });

  assert.equal(patched.ok, true);
  assert.equal(patched.timeline.revision, 2);
  assert.equal(patched.timeline.tracks.video[0].durationMs, 2200);
  assert.equal(patched.timeline.tracks.video.length, tl.tracks.video.length + 1);
  assert.equal(patched.timeline.tracks.subtitles[0].text, '30 秒自动完成爆款粗剪');
  assert.equal(patched.timeline.subtitleTheme, 'neon-impact');
  assert.equal(patched.timeline.tracks.bgm[0].volumeDb, -20);
  assert.equal(patched.diff.addedClips.length, 1);

  const manualDiff = diffTimelines(tl, patched.timeline);
  assert.equal(manualDiff.nextRevision, 2);
  assert.equal(manualDiff.subtitleThemeChanged.to, 'neon-impact');
});

test('applyProjectPatch, listProjectHistory and undoProjectPatch persist snapshots and resync NLE exports', async () => {
  const { outDir, timeline } = await makeSampleBundle();
  try {
    const origDur = timeline.tracks.video[0].durationMs;
    const p1 = await applyProjectPatch(outDir, {
      expectedRevision: 1,
      actor: 'tester',
      reason: 'Shorten hook',
      ops: [{ op: 'trim', clipId: 'v-1', durationMs: 2000 }]
    });
    assert.equal(p1.ok, true);
    assert.equal(p1.receipt.nextRevision, 2);
    assert.ok(p1.syncedFiles.includes('timeline.fcpxml'));

    const p2 = await applyProjectPatch(outDir, {
      expectedRevision: 2,
      actor: 'tester',
      reason: 'Switch theme',
      ops: [{ op: 'set-theme', theme: 'minimal-clean' }]
    });
    assert.equal(p2.ok, true);
    assert.equal(p2.receipt.nextRevision, 3);

    const hist = await listProjectHistory(outDir);
    assert.equal(hist.count, 2);

    const undone = await undoProjectPatch(outDir, 2);
    assert.equal(undone.ok, true);
    assert.equal(undone.restoredRevision, 1);
    assert.equal(undone.timeline.tracks.video[0].durationMs, origDur);
    assert.equal(undone.timeline.subtitleTheme, 'cyber-gold');

    const histAfter = await listProjectHistory(outDir);
    assert.equal(histAfter.count, 0);
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('Reusable Blueprints (.cfbp.json) extract, validate, and apply pacing cleanly', async () => {
  const { outDir, storyboard, timeline } = await makeSampleBundle();
  try {
    const bp = extractBlueprintFromTimeline(timeline, { id: 'demo-style', name: 'Demo Style' });
    const check = validateBlueprint(bp);
    assert.equal(check.valid, true);
    assert.equal(bp.schema, 'clipforge.blueprint/1.0');
    assert.ok(bp.rhythm.avgClipDurationMs >= 1200);

    const bpPath = path.join(outDir, 'demo-style.cfbp.json');
    await fs.writeFile(bpPath, JSON.stringify(bp, null, 2), 'utf8');

    const loaded = await loadBlueprint(bpPath);
    assert.equal(loaded.id, 'demo-style');

    const builtin = await loadBlueprint('viral-fast-cut');
    assert.equal(builtin.id, BUILTIN_BLUEPRINTS['viral-fast-cut'].id);

    const merged = applyBlueprintToOptions(builtin, { aspect: undefined });
    assert.equal(merged.aspect, '9:16');
    assert.equal(merged.beatSync, true);
    assert.equal(merged.bpm, 128);

    const paced = applyBlueprintPacingToStoryboard(JSON.parse(JSON.stringify(storyboard)), builtin);
    assert.equal(paced.appliedBlueprint.id, 'viral-fast-cut');
    assert.ok(paced.totalDurationSec > 0);
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('inspectTimelineQuality detects defects and inspectProjectDir audits production bundles', async () => {
  const { outDir, timeline } = await makeSampleBundle();
  try {
    const cleanReport = await inspectProjectDir(outDir, { writeReport: true });
    assert.equal(cleanReport.artifacts.complete, true);
    assert.equal(cleanReport.quality.passed, true);
    assert.ok(cleanReport.quality.score >= 80);

    const savedReport = JSON.parse(await fs.readFile(path.join(outDir, 'inspection-report.json'), 'utf8'));
    assert.equal(savedReport.quality.score, cleanReport.quality.score);

    const flawed = JSON.parse(JSON.stringify(timeline));
    flawed.tracks.video[0].durationMs = 9500;
    flawed.tracks.video[0].assetPath = '/tmp/same.mp4';
    flawed.tracks.video[1].assetPath = '/tmp/same.mp4';
    flawed.tracks.subtitles[0].text = '这是一条故意写得非常非常长一定会超出移动端安全区边界导致两行遮挡的测试字幕内容';
    flawed.tracks.bgm = [{ id: 'bgm-1', volumeDb: -4, ducking: false, startMs: 0, endMs: 10000 }];

    const flawedAudit = inspectTimelineQuality(flawed);
    const codes = flawedAudit.issues.map((i) => i.code);
    assert.ok(codes.includes('SLOW_HOOK'));
    assert.ok(codes.includes('STAGNANT_CLIPS'));
    assert.ok(codes.includes('DUPLICATE_ADJACENT_ASSET'));
    assert.ok(codes.includes('SUBTITLE_OVERFLOW'));
    assert.ok(codes.includes('BGM_TOO_LOUD'));
    assert.ok(flawedAudit.score < cleanReport.quality.score);
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('CLI patch/undo/blueprint/inspect and Studio v0.5 API endpoints work end-to-end', async () => {
  const { outDir } = await makeSampleBundle();
  const studio = await createStudioServer({ port: 0 });
  try {
    const insRes = await execFileAsync(process.execPath, [BIN_PATH, 'inspect', outDir, '--json']);
    const insJson = JSON.parse(insRes.stdout);
    assert.equal(insJson.quality.passed, true);

    const opsJson = JSON.stringify([{ op: 'trim', clipId: 'v-1', durationMs: 2100 }]);
    const patchRes = await execFileAsync(process.execPath, [
      BIN_PATH, 'patch', outDir, '--expected-revision', '1', '--ops', opsJson, '--json'
    ]);
    const patchParsed = JSON.parse(patchRes.stdout);
    assert.equal(patchParsed.ok, true);
    assert.equal(patchParsed.receipt.nextRevision, 2);

    const undoRes = await execFileAsync(process.execPath, [BIN_PATH, 'undo', outDir, '--steps', '1', '--json']);
    assert.equal(JSON.parse(undoRes.stdout).restoredRevision, 1);

    const bpOut = path.join(outDir, 'extracted.cfbp.json');
    const bpRes = await execFileAsync(process.execPath, [BIN_PATH, 'blueprint', 'extract', outDir, '--out', bpOut, '--json']);
    assert.equal(JSON.parse(bpRes.stdout).blueprint.schema, 'clipforge.blueprint/1.0');

    const planRes = await fetch(`${studio.url}/api/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: '# v0.5 Studio Test\n\n> Fast pacing!', blueprint: 'viral-fast-cut', forceOffline: true })
    });
    assert.equal(planRes.status, 200);
    const planJson = await planRes.json();
    assert.equal(planJson.timeline.beatSync.enabled, true);
    assert.equal(planJson.timeline.beatSync.bpm, 128);
    assert.ok(planJson.quality.score >= 70);

    const apiPatchRes = await fetch(`${studio.url}/api/patch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timeline: planJson.timeline,
        expectedRevision: 1,
        ops: [{ op: 'set-theme', theme: 'minimal-clean' }]
      })
    });
    assert.equal(apiPatchRes.status, 200);
    const apiPatchJson = await apiPatchRes.json();
    assert.equal(apiPatchJson.timeline.revision, 2);
    assert.equal(apiPatchJson.timeline.subtitleTheme, 'minimal-clean');

    const bpExtractRes = await fetch(`${studio.url}/api/blueprint/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeline: apiPatchJson.timeline, id: 'studio-bp' })
    });
    assert.equal(bpExtractRes.status, 200);
    assert.equal((await bpExtractRes.json()).blueprint.id, 'studio-bp');
  } finally {
    await studio.close();
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('undo preview and invalid step counts leave the project untouched', async () => {
  const { outDir } = await makeSampleBundle();
  try {
    const patch = await applyProjectPatch(outDir, { ops: [{ op: 'set-theme', theme: 'minimal-clean' }] });
    assert.equal(patch.ok, true);
    const readFiles = () => Promise.all(['timeline.json', '.clipforge/journal.jsonl', 'timeline.fcpxml']
      .map(name => fs.readFile(path.join(outDir, name), 'utf8')));
    const before = await readFiles();
    const undo = (...args) => execFileAsync(process.execPath, [BIN_PATH, 'undo', outDir, ...args, '--json']);
    const preview = JSON.parse((await undo('--dry-run')).stdout);
    assert.equal(preview.rolledBackSteps, 0);
    assert.equal(preview.dryRun, true);
    assert.equal(preview.currentRevision, 2);
    assert.equal(preview.targetRevision, 1);
    assert.deepEqual(preview.patchIds, [patch.receipt.patchId]);
    for (const args of [[], ['0'], ['-1'], ['1.5'], ['x'], ['2'], ['9007199254740993']]) {
      await assert.rejects(undo('--steps', ...args), err =>
        err.code === 1 && JSON.parse(err.stdout).code === 'INVALID_STEPS');
    }
    assert.deepEqual(await readFiles(), before);
    const result = JSON.parse((await undo()).stdout);
    assert.equal(result.restoredRevision, preview.targetRevision);
    assert.equal((await listProjectHistory(outDir)).count, 0);
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('undo refuses a timeline from a different patch history', async () => {
  const { outDir } = await makeSampleBundle();
  try {
    const patch = await applyProjectPatch(outDir, { ops: [{ op: 'set-theme', theme: 'minimal-clean' }] });
    const file = path.join(outDir, 'timeline.json');
    const changed = JSON.stringify({ ...patch.timeline, lastPatchId: 'another-project' });
    await fs.writeFile(file, changed);
    for (const dryRun of [true, false]) {
      assert.equal((await undoProjectPatch(outDir, 1, { dryRun })).code, 'HISTORY_CONFLICT');
    }
    assert.equal(await fs.readFile(file, 'utf8'), changed);
    assert.equal((await listProjectHistory(outDir)).count, 1);
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('patch dry-run previews edits without creating history or changing exports', async () => {
  const { outDir } = await makeSampleBundle();
  try {
    const readProject = async () => {
      const files = {};
      for (const entry of await fs.readdir(outDir, { recursive: true })) {
        const file = path.join(outDir, entry);
        files[entry] = (await fs.stat(file)).isFile() ? await fs.readFile(file) : null;
      }
      return files;
    };
    const before = await readProject();
    const ops = [{ op: 'trim', clipId: 'v-1', durationMs: 2000 }];
    const preview = (...args) => execFileAsync(process.execPath,
      [BIN_PATH, 'patch', outDir, '--ops', JSON.stringify(ops), '--dry-run', ...args]);
    const result = JSON.parse((await preview('--expected-revision', '1', '--json')).stdout);
    assert.equal(result.dryRun, true);
    assert.equal(result.receipt.nextRevision, 2);
    assert.equal(result.timeline.tracks.video[0].durationMs, 2000);
    assert.deepEqual(result.syncedFiles, []);
    assert.equal(result.snapshotFile, undefined);
    assert.match((await preview()).stdout, /No files changed/);
    await assert.rejects(preview('--expected-revision', '9', '--json'), err =>
      err.code === 1 && JSON.parse(err.stdout).code === 'REVISION_CONFLICT');
    assert.deepEqual(await readProject(), before);

    const applied = await applyProjectPatch(outDir, { ops, expectedRevision: 1 });
    assert.equal(applied.ok, true);
    assert.deepEqual(applied.diff, result.diff);
    const after = await readProject();
    const next = await applyProjectPatch(outDir, {
      ops: [{ op: 'set-theme', theme: 'minimal-clean' }]
    }, { dryRun: true });
    assert.equal(next.dryRun, true);
    assert.deepEqual(await readProject(), after);
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('trim rejects malformed or inverted source ranges before writing any part of a patch', async () => {
  const { outDir, timeline } = await makeSampleBundle();
  try {
    const before = await fs.readFile(path.join(outDir, 'timeline.json'));
    const end = timeline.tracks.video[0].outMs;
    for (const fields of [
      { durationMs: 'oops' }, { durationMs: null }, { durationMs: 0 },
      { inMs: false }, { inMs: -1 }, { outMs: ' ' }, { outMs: '1e999' },
      { inMs: end + 1 }, { inMs: end - 100 }, { inMs: 500, outMs: 400 },
      { inMs: Number.MAX_SAFE_INTEGER, durationMs: 500 }
    ]) {
      const request = { ops: [
        { op: 'set-theme', theme: 'minimal-clean' },
        { op: 'trim', clipId: 'v-1', ...fields }
      ] };
      for (const dryRun of [true, false]) {
        const result = await applyProjectPatch(outDir, request, { dryRun });
        assert.equal(result.code, 'INVALID_OP', JSON.stringify(fields));
        assert.equal(result.receipt.nextRevision, 1);
      }
    }
    assert.deepEqual(await fs.readFile(path.join(outDir, 'timeline.json')), before);
    await assert.rejects(fs.stat(path.join(outDir, '.clipforge')), { code: 'ENOENT' });

    for (const [fields, expected] of [
      [{ inMs: end - 400 }, [end - 400, end, 400]],
      [{ inMs: '100', outMs: 900 }, [100, 900, 800]],
      [{ inMs: 50, durationMs: 200 }, [50, 450, 400]]
    ]) {
      const result = applyTimelinePatch(timeline, { ops: [{ op: 'trim', clipId: 'v-1', ...fields }] });
      assert.equal(result.ok, true);
      const clip = result.timeline.tracks.video[0];
      assert.deepEqual([clip.inMs, clip.outMs, clip.durationMs], expected);
    }
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
});
