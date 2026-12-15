import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  discoverWorkspace,
  directStoryboardOffline,
  buildTimeline,
  buildFcpxml,
  buildPremiereXml,
  detectInstalledNles,
  syncDraftToLocalApp,
  invokeExternalNle,
  writeProjectBundle,
  createStudioServer
} from '../src/index.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, '../bin/clipforge.mjs');

async function createRichWorkspace() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-v3-ws-'));
  await fs.mkdir(path.join(dir, 'footage'), { recursive: true });
  await fs.mkdir(path.join(dir, 'audio'), { recursive: true });

  await fs.writeFile(
    path.join(dir, 'script.md'),
    `# 30秒自动识别人物和全套素材开剪！

> 别再手动挑人物特写、配空镜、拉剪映轨道了！

## 痛点
传统剪辑找人物主镜、找产品录屏、对齐转场音效太耗时。

## 核心解法
ClipForge v0.3 自动识别人物特写、口播主镜、产品录屏与转场音效，按 A/B-Roll 电影感节奏交替混剪。

## 实测亮点
一键同步剪映草稿、导出达芬奇 FCPXML 1.10 与 Premiere XML，并支持直接调用外部软件执行！

## 立即体验
收藏这条视频，评论区聊聊你平时用剪映、达芬奇还是 Premiere！`,
    'utf8'
  );

  // Create synthetic person/closeup, talking-head, screen-demo, action-broll, bgm, sfx files
  await fs.writeFile(path.join(dir, 'footage', 'host_closeup_face_hook.mp4'), Buffer.from('00000018ftypmp42'));
  await fs.writeFile(path.join(dir, 'footage', 'speaker_talking_front.mp4'), Buffer.from('00000018ftypmp42'));
  await fs.writeFile(path.join(dir, 'footage', 'product_screen_demo_ui.mp4'), Buffer.from('00000018ftypmp42'));
  await fs.writeFile(path.join(dir, 'footage', 'desk_coding_broll_side.mp4'), Buffer.from('00000018ftypmp42'));
  await fs.writeFile(path.join(dir, 'audio', 'bgm_upbeat_track.mp3'), Buffer.from('ID3bgm'));
  await fs.writeFile(path.join(dir, 'audio', 'sfx_whoosh_transition.wav'), Buffer.from('RIFFsfx'));

  return dir;
}

test('discoverWorkspace classifies person, closeup, screen-demo, b-roll, BGM & SFX and drives A/B-Roll timeline', async () => {
  const wsDir = await createRichWorkspace();
  try {
    const discovered = await discoverWorkspace(wsDir);
    assert.ok(discovered.scriptFiles.includes('script.md'));
    assert.equal(discovered.mediaIndex.summary.total, 6);
    assert.ok(discovered.mediaIndex.subjectSummary.personAssets >= 2);
    assert.ok(discovered.mediaIndex.subjectSummary.aRollCount >= 2);
    assert.ok(discovered.mediaIndex.subjectSummary.bRollCount >= 2);
    assert.equal(discovered.mediaIndex.subjectSummary.sfxCount, 1);
    assert.equal(discovered.mediaIndex.subjectSummary.bgmCount, 1);

    const closeup = discovered.mediaIndex.assets.find((a) => a.filename.includes('closeup'));
    assert.equal(closeup.category, 'portrait-closeup');
    assert.equal(closeup.subjectProfile.hasPerson, true);
    assert.equal(closeup.subjectProfile.shotSize, 'closeup');

    const sideBroll = discovered.mediaIndex.assets.find((a) => a.filename.includes('side'));
    assert.equal(sideBroll.subjectProfile.cameraAngle, 'side');

    const sb = directStoryboardOffline(discovered.brief, { template: 'hook-pain-solution' });
    const tl = buildTimeline(sb, discovered.mediaIndex, { aspect: '9:16' });
    assert.ok(tl.matchSummary.personShots >= 1);
    assert.ok(tl.tracks.sfx.length >= 1);
    assert.equal(tl.tracks.bgm.length, 1);

    // Verify FCPXML 1.10 & Premiere XMEML v5 output
    const fcpxml = buildFcpxml(tl);
    assert.match(fcpxml, /<fcpxml version="1\.10">/);
    assert.match(fcpxml, /<asset-clip/);
    assert.match(fcpxml, /audioRole="effects"/);

    const prXml = buildPremiereXml(tl);
    assert.match(prXml, /<xmeml version="5">/);
    assert.match(prXml, /<clipitem id="clipitem-v-1">/);
    assert.match(prXml, /<marker>/);
  } finally {
    await fs.rm(wsDir, { recursive: true, force: true });
  }
});

test('Multi-NLE bridge detects local engines, safely syncs Jianying draft & invokes custom external CLI', async () => {
  const wsDir = await createRichWorkspace();
  const fakeJianyingRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-jianying-root-'));
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-nle-out-'));
  try {
    const nles = await detectInstalledNles();
    assert.ok(nles.engines.ffmpeg && nles.engines.jianying && nles.engines.resolve && nles.engines.premiere);

    const discovered = await discoverWorkspace(wsDir);
    const sb = directStoryboardOffline(discovered.brief);
    const tl = buildTimeline(sb, discovered.mediaIndex);
    const bundle = await writeProjectBundle({ brief: discovered.brief, storyboard: sb, timeline: tl, outDir });

    // Confirm FCPXML & Premiere XML written to bundle
    assert.ok((await fs.stat(bundle.fcpxmlPath)).size > 200);
    assert.ok((await fs.stat(bundle.premiereXmlPath)).size > 200);

    // Sync CapCut/Jianying draft safely into a brand-new folder
    const synced = await syncDraftToLocalApp(bundle.capcutDir, fakeJianyingRoot, sb.title);
    assert.equal(synced.synced, true);
    assert.ok((await fs.stat(path.join(synced.targetDir, 'draft_content.json'))).size > 100);

    // Invoke custom external CLI tool using node itself as a real executable hook
    const customRes = await invokeExternalNle({
      engine: 'custom',
      bundle,
      customExecutable: process.execPath,
      customArgs: ['-e', 'console.log("EXTERNAL_NLE_OK:" + process.argv[1])', '{fcpxml}']
    });
    assert.equal(customRes.executed, true);
    assert.match(customRes.stdout, /EXTERNAL_NLE_OK:.*timeline\.fcpxml/);

    // Dry-run resolve / premiere invocation
    const resolveRes = await invokeExternalNle({ engine: 'resolve', bundle, dryRun: true });
    assert.match(resolveRes.projectFile, /timeline\.fcpxml$/);
  } finally {
    await fs.rm(wsDir, { recursive: true, force: true });
    await fs.rm(fakeJianyingRoot, { recursive: true, force: true });
    await fs.rm(outDir, { recursive: true, force: true });
  }
});

test('CLI auto/engines and Web Studio v0.3 endpoints (/api/engines, /api/auto-folder, /api/invoke-nle) work end-to-end', async () => {
  const wsDir = await createRichWorkspace();
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-auto-out-'));
  const studioExport = await fs.mkdtemp(path.join(os.tmpdir(), 'clipforge-studio-v3-'));
  const studio = await createStudioServer({ port: 0, exportBaseDir: studioExport });

  try {
    // 1. CLI engines --json
    const engCli = await execFileAsync(process.execPath, [BIN_PATH, 'engines', '--json']);
    const engJson = JSON.parse(engCli.stdout);
    assert.ok(engJson.engines.resolve && engJson.engines.jianying);

    // 2. CLI auto <folder> --engine resolve --dry-run --json
    const autoCli = await execFileAsync(process.execPath, [
      BIN_PATH,
      'auto',
      wsDir,
      '--out',
      outDir,
      '--engine',
      'resolve',
      '--dry-run',
      '--offline',
      '--json'
    ]);
    const autoJson = JSON.parse(autoCli.stdout);
    assert.ok(autoJson.subjectSummary.personAssets >= 2);
    assert.ok(autoJson.files.includes('timeline.fcpxml'));
    assert.ok(autoJson.files.includes('premiere-project.xml'));

    // 3. Studio GET /api/engines
    const apiEng = await (await fetch(`${studio.url}/api/engines`)).json();
    assert.ok(apiEng.engines.premiere);

    // 4. Studio POST /api/auto-folder
    const apiAutoRes = await fetch(`${studio.url}/api/auto-folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceDir: wsDir, aspect: '9:16', forceOffline: true })
    });
    assert.equal(apiAutoRes.status, 200);
    const apiAuto = await apiAutoRes.json();
    assert.ok(apiAuto.mediaIndex.subjectSummary.personAssets >= 2);
    assert.ok(apiAuto.previews.fcpxml.includes('<fcpxml version="1.10">'));
    assert.ok(apiAuto.previews.premiereXml.includes('<xmeml version="5">'));

    // 5. Studio POST /api/invoke-nle (dryRun premiere)
    const apiNleRes = await fetch(`${studio.url}/api/invoke-nle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brief: apiAuto.brief,
        storyboard: apiAuto.storyboard,
        timeline: apiAuto.timeline,
        engine: 'premiere',
        dryRun: true
      })
    });
    assert.equal(apiNleRes.status, 200);
    const apiNle = await apiNleRes.json();
    assert.equal(apiNle.nle.engine, 'premiere');
    assert.match(apiNle.nle.projectFile, /premiere-project\.xml$/);
  } finally {
    await studio.close();
    await fs.rm(wsDir, { recursive: true, force: true });
    await fs.rm(outDir, { recursive: true, force: true });
    await fs.rm(studioExport, { recursive: true, force: true });
  }
});