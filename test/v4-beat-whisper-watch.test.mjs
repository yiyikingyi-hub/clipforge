import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  generateBeatGrid,
  detectBeatsFromPcm,
  snapMsToNearestBeat,
  buildLocalWhisperArgs,
  transcribeViaApi,
  transcribeToSrt,
  scanAndProcessWatchDir,
  startWorkspaceWatcher,
  ingestContent,
  directStoryboardOffline,
  buildTimeline,
  createStudioServer
} from '../src/index.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, '../bin/clipforge.mjs');

/**
 * Synthesize a 120 BPM (500ms interval) drum-pulse PCM buffer (8kHz mono s16le).
 */
function createSynthetic120BpmPcm(durationSec = 4) {
  const sampleRate = 8000;
  const totalSamples = durationSec * sampleRate;
  const buf = Buffer.alloc(totalSamples * 2);
  for (let i = 0; i < totalSamples; i++) {
    const tSec = i / sampleRate;
    const posInBeat = tSec % 0.5; // 120 BPM = 0.5s per beat
    let amp = 0.01 * Math.sin(2 * Math.PI * 120 * tSec);
    if (posInBeat < 0.045) {
      amp = 0.88 * Math.exp(-posInBeat * 45) * Math.sin(2 * Math.PI * 95 * tSec);
    }
    const sample = Math.max(-32767, Math.min(32767, Math.round(amp * 32767)));
    buf.writeInt16LE(sample, i * 2);
  }
  return buf;
}

test('detectBeatsFromPcm estimates ~120 BPM on synthetic drum beats and buildTimeline snaps cuts to beats', () => {
  const pcm = createSynthetic120BpmPcm(5);
  const detected = detectBeatsFromPcm(pcm, { sampleRate: 8000 });
  assert.equal(detected.mode, 'pcm-onset');
  assert.ok(detected.beatsMs.length >= 6, `Expected >=6 beats, got ${detected.beatsMs.length}`);
  assert.ok(detected.bpm >= 110 && detected.bpm <= 130, `Expected BPM near 120, got ${detected.bpm}`);

  const grid = generateBeatGrid(40, 120);
  const snap = snapMsToNearestBeat(3120, grid.beatsMs, 400);
  assert.equal(snap.beatMatched, true);
  assert.equal(snap.snappedMs, 3000);

  const brief = ingestContent('# Beat Sync Demo\n\nCut every shot cleanly onto 120 BPM BGM beats for high retention.\n\n## Result\n2x completion rate.');
  const sb = directStoryboardOffline(brief, { template: 'hook-pain-solution' });
  const tl = buildTimeline(sb, null, { aspect: '9:16', beatAnalysis: grid });
  assert.equal(tl.beatSync.enabled, true);
  assert.equal(tl.beatSync.bpm, 120);
  assert.ok(tl.beatSync.snappedCuts >= 3);
  assert.ok(tl.tracks.video.some((v) => v.beatSnapped === true));
});

test('Whisper adapter builds safe local CLI args, executes local runner & supports OpenAI-compatible API', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-whisper-'));
  const fakeVideo = path.join(tmpDir, 'host_talking.mp4');
  await fs.writeFile(fakeVideo, Buffer.from('00000018ftypmp42'));

  try {
    const cliArgs = buildLocalWhisperArgs('whisper', fakeVideo, tmpDir, { language: 'zh', model: 'small' });
    assert.ok(cliArgs.includes('--output_format') && cliArgs.includes('srt') && cliArgs.includes('zh'));

    const cppArgs = buildLocalWhisperArgs('whisper-cli', fakeVideo, tmpDir, { language: 'en' });
    assert.ok(cppArgs.includes('-osrt') && cppArgs.includes('-l'));

    // Mock local Whisper execution writing SRT
    const sampleSrt = '1\n00:00:00,000 --> 00:00:02,500\n自动语音转字幕实测通过！\n';
    const localRes = await transcribeToSrt(fakeVideo, {
      outDir: tmpDir,
      backend: 'local',
      execRunner: async () => {
        await fs.writeFile(path.join(tmpDir, 'host_talking.srt'), sampleSrt, 'utf8');
      }
    });
    assert.equal(localRes.transcribed, true);
    assert.match(localRes.srtContent, /自动语音转字幕实测通过/);

    // Mock cloud API transcription via native FormData + fetch injection
    const apiSrt = await transcribeViaApi(fakeVideo, {
      ai: { apiKey: 'test-key-not-real', baseUrl: 'https://example.invalid/v1' },
      fetchImpl: async (url, init) => {
        assert.match(url, /\/audio\/transcriptions$/);
        assert.equal(init.method, 'POST');
        assert.ok(init.body instanceof FormData);
        return new Response(sampleSrt, { status: 200 });
      }
    });
    assert.match(apiSrt, /00:00:00,000/);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('Batch folder watcher auto-processes new shoot subfolders once and skips unchanged folders', async () => {
  const watchRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-watch-root-'));
  const outRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-watch-out-'));
  const shoot1 = path.join(watchRoot, 'shoot-01');
  await fs.mkdir(shoot1, { recursive: true });
  await fs.writeFile(path.join(shoot1, 'script.md'), '# Watch Demo\n\n> Auto-cut when a new folder drops!\n\n## CTA\nStar ClipForge!', 'utf8');
  await fs.writeFile(path.join(shoot1, 'host_talking.mp4'), Buffer.from('00000018ftypmp42'));

  try {
    const firstPass = await scanAndProcessWatchDir(watchRoot, {
      outRoot,
      beatSync: true,
      bpm: 120,
      offline: true
    });
    assert.equal(firstPass.length, 1);
    assert.equal(firstPass[0].beatSync.bpm, 120);
    assert.ok((await fs.stat(path.join(firstPass[0].outputDir, 'timeline.fcpxml'))).size > 200);

    // Second pass on unchanged folder should skip it (0 processed)
    const secondPass = await scanAndProcessWatchDir(watchRoot, { outRoot, beatSync: true, offline: true });
    assert.equal(secondPass.length, 0);

    // Start live watcher and verify clean lifecycle
    const watcher = await startWorkspaceWatcher(watchRoot, { outRoot, pollIntervalMs: 60000, offline: true });
    try {
      const shoot2 = path.join(watchRoot, 'shoot-02');
      await fs.mkdir(shoot2, { recursive: true });
      await fs.writeFile(path.join(shoot2, 'brief.md'), '# Second Shoot\n\nFast beat-synced cut.', 'utf8');
      const liveRes = await watcher.runScanNow();
      assert.equal(liveRes.length, 1);
      assert.ok(liveRes[0].outputDir.includes('shoot-02'));
    } finally {
      watcher.stop();
    }
  } finally {
    await fs.rm(watchRoot, { recursive: true, force: true });
    await fs.rm(outRoot, { recursive: true, force: true });
  }
});

test('CLI auto --beat-sync and Studio /api/plan beatSync work end-to-end', async () => {
  const wsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-v4-cli-'));
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-v4-out-'));
  const studio = await createStudioServer({ port: 0 });
  await fs.writeFile(path.join(wsDir, 'script.md'), '# 120 BPM 卡点自动剪辑\n\n> 实测音乐重拍自动吸附！\n\n## 总结\n一键导出全生态工程。', 'utf8');

  try {
    const cliRes = await execFileAsync(process.execPath, [
      BIN_PATH, 'auto', wsDir, '--out', outDir, '--beat-sync', '--bpm', '128', '--offline', '--json'
    ]);
    const parsed = JSON.parse(cliRes.stdout);
    assert.equal(parsed.beatSync.enabled, true);
    assert.equal(parsed.beatSync.bpm, 128);

    const stRes = await fetch(`${studio.url}/api/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: '# Studio Beat Sync\n\nFast rhythm!', beatSync: true, bpm: 128, forceOffline: true })
    });
    assert.equal(stRes.status, 200);
    const stJson = await stRes.json();
    assert.equal(stJson.timeline.beatSync.enabled, true);
    assert.equal(stJson.timeline.beatSync.bpm, 128);
  } finally {
    await studio.close();
    await fs.rm(wsDir, { recursive: true, force: true });
    await fs.rm(outDir, { recursive: true, force: true });
  }
});
