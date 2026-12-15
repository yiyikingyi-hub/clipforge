/**
 * Subject & Comprehensive Asset Analyzer (v0.3)
 * Automatically classifies all creator assets in a mixed workspace:
 * - Detects person/talking-head, portrait close-ups, action B-roll, screen demos, graphics, voiceovers, BGM, and SFX
 * - Infers shot size (closeup / medium / wide / screen), camera angle (front / side / over-shoulder / top-down), and energy level
 * - Supports optional FFmpeg scene-cut & black-frame avoidance detection
 * - Provides single-folder `discoverWorkspace()` to auto-find scripts (.md/.txt/.srt) + all media assets in one shot
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ingestContent } from './content-ingestor.mjs';
import { indexMediaDirectory, probeBinary } from './media-indexer.mjs';

const execFileAsync = promisify(execFile);

const SCRIPT_EXTS = new Set(['.md', '.txt', '.srt', '.html', '.htm']);

const PATTERNS = {
  sfx: /(sfx|whoosh|swoosh|pop|ding|hit|boom|riser|impact|click|chime|transition|glitch|音效|转场|提示音|叮|咚)/i,
  bgm: /(bgm|music|beat|track|soundtrack|ambient|lo-?fi|instrumental|配乐|背景音|音乐)/i,
  voiceover: /(voice|vo|narration|speech|dub|podcast|mic|配音|旁白|人声|口播音频|解说)/i,
  talkingHead: /(talking|host|speaker|anchor|interview|vlog|a-?roll|aroll|selfie|cam|mouth|presenter|口播|主播|出镜|讲师|主镜|访谈|自拍|人物主)/i,
  portraitCloseup: /(closeup|close-up|close_up|portrait|face|headshot|reaction|emotion|eye|smile|avatar|特写|近景|正脸|人像|表情|眼神|头像)/i,
  screenDemo: /(screen|demo|ui|ux|app|code|coding|terminal|dashboard|workflow|chart|graph|slide|product|software|browser|录屏|演示|界面|代码|产品|图表|教程|软件|展示)/i,
  actionBroll: /(b-?roll|broll|action|walk|desk|office|hand|typing|lifestyle|city|outdoor|travel|scene|cutaway|空镜|动作|实拍|工作|手部|敲代码|背影|氛围|外景)/i,
  angleSide: /(side|profile|left|right|侧颜|侧面|侧拍)/i,
  angleOverShoulder: /(ots|over-?shoulder|behind|back|过肩|背后|背影)/i,
  angleTopDown: /(top-?down|overhead|flatlay|drone|aerial|俯拍|航拍|桌面俯视)/i,
  wideShot: /(wide|full|establish|panoramic|room|studio|全景|远景|全身|环境)/i,
  highEnergy: /(fast|hype|impact|punch|hook|climax|wow|shock|爆发|高能|快切|震撼|开场|反转)/i,
  calmEnergy: /(calm|soft|slow|outro|ambient|story|舒缓|慢镜|结尾|治愈|讲述)/i
};

/**
 * Optional FFmpeg scene-cut & black-frame detector for video assets.
 * @param {string} filePath
 * @param {string} ffmpegBin
 * @returns {Promise<{ sceneCutsSec: number[], blackFrames: Array<{ startSec: number, endSec: number }> }>}
 */
export async function analyzeVideoVisualEvents(filePath, ffmpegBin) {
  try {
    const { stderr } = await execFileAsync(
      ffmpegBin,
      [
        '-i', filePath,
        '-vf', "blackdetect=d=0.15:pix_th=0.10,select='gt(scene,0.32)',showinfo",
        '-an', '-f', 'null', '-'
      ],
      { timeout: 25000, maxBuffer: 8 * 1024 * 1024 }
    );
    const sceneCutsSec = [];
    const blackFrames = [];

    for (const line of (stderr || '').split(/\r?\n/)) {
      const ptsMatch = line.match(/pts_time:([0-9.]+)/);
      if (ptsMatch) {
        const t = Number(Number(ptsMatch[1]).toFixed(3));
        if (Number.isFinite(t) && t > 0.2) sceneCutsSec.push(t);
      }
      const blkMatch = line.match(/black_start:([0-9.]+)\s+black_end:([0-9.]+)/);
      if (blkMatch) {
        blackFrames.push({
          startSec: Number(Number(blkMatch[1]).toFixed(3)),
          endSec: Number(Number(blkMatch[2]).toFixed(3))
        });
      }
    }

    return {
      sceneCutsSec: [...new Set(sceneCutsSec)].slice(0, 40),
      blackFrames: blackFrames.slice(0, 20)
    };
  } catch {
    return { sceneCutsSec: [], blackFrames: [] };
  }
}

/**
 * Classify a single media asset with full subject, shot size, angle, energy, and role recommendations.
 * @param {object} asset
 */
export function classifyAssetSubject(asset) {
  const text = `${asset.relativePath || ''} ${asset.filename || ''} ${(asset.tags || []).join(' ')}`;

  if (asset.kind === 'audio') {
    let category = 'voiceover';
    if (PATTERNS.sfx.test(text) || (asset.duration > 0 && asset.duration <= 3.0 && !PATTERNS.voiceover.test(text))) {
      category = 'sfx';
    } else if (PATTERNS.bgm.test(text) || asset.role === 'bgm') {
      category = 'bgm';
    }

    const energyLevel = PATTERNS.highEnergy.test(text) ? 'high' : PATTERNS.calmEnergy.test(text) ? 'calm' : 'medium';

    return {
      ...asset,
      role: category === 'sfx' ? 'sfx' : category === 'bgm' ? 'bgm' : 'voiceover',
      category,
      subjectProfile: {
        hasPerson: category === 'voiceover',
        shotSize: 'audio',
        cameraAngle: 'none',
        energyLevel,
        speechRatio: category === 'voiceover' ? 0.9 : 0,
        recommendedRoles: category === 'sfx' ? ['transition'] : category === 'bgm' ? ['background'] : ['narration']
      }
    };
  }

  // Visual asset (video or image)
  let category = asset.kind === 'video' ? 'action-broll' : 'graphic-card';
  let hasPerson = false;
  let shotSize = 'medium';
  let cameraAngle = 'front';
  let recommendedRoles = ['insight', 'proof'];

  if (PATTERNS.portraitCloseup.test(text)) {
    category = 'portrait-closeup';
    hasPerson = true;
    shotSize = 'closeup';
    recommendedRoles = ['hook', 'cta', 'proof'];
  } else if (PATTERNS.talkingHead.test(text) || (asset.kind === 'video' && asset.hasAudio && !PATTERNS.screenDemo.test(text))) {
    category = 'talking-head';
    hasPerson = true;
    shotSize = PATTERNS.wideShot.test(text) ? 'wide' : 'medium';
    recommendedRoles = ['hook', 'pain', 'cta', 'insight'];
  } else if (PATTERNS.screenDemo.test(text)) {
    category = 'screen-demo';
    hasPerson = false;
    shotSize = 'screen';
    cameraAngle = 'none';
    recommendedRoles = ['solution', 'proof'];
  } else if (PATTERNS.actionBroll.test(text)) {
    category = 'action-broll';
    hasPerson = /(person|hand|walk|typing|people|team|人|手|背影|工作)/i.test(text);
    shotSize = PATTERNS.wideShot.test(text) ? 'wide' : 'medium';
    recommendedRoles = ['pain', 'solution', 'insight'];
  } else if (asset.kind === 'image' && asset.orientation === 'portrait') {
    category = 'graphic-card';
    shotSize = 'medium';
    recommendedRoles = ['hook', 'solution', 'insight'];
  }

  if (PATTERNS.angleSide.test(text)) cameraAngle = 'side';
  else if (PATTERNS.angleOverShoulder.test(text)) cameraAngle = 'over-shoulder';
  else if (PATTERNS.angleTopDown.test(text)) cameraAngle = 'top-down';
  else if (category === 'action-broll') cameraAngle = 'dynamic';

  if (PATTERNS.wideShot.test(text)) shotSize = 'wide';

  const energyLevel = PATTERNS.highEnergy.test(text)
    ? 'high'
    : PATTERNS.calmEnergy.test(text)
      ? 'calm'
      : category === 'portrait-closeup' || category === 'screen-demo'
        ? 'high'
        : 'medium';

  // Estimate speech activity ratio from activeSegments when silence detection ran
  let speechRatio = hasPerson && asset.hasAudio ? 0.78 : 0;
  if (Array.isArray(asset.activeSegments) && asset.activeSegments.length > 0 && asset.duration > 0) {
    const activeTotal = asset.activeSegments.reduce((acc, s) => acc + Math.max(0, s.endSec - s.startSec), 0);
    speechRatio = Number(Math.min(1, activeTotal / asset.duration).toFixed(2));
  }

  return {
    ...asset,
    category,
    subjectProfile: {
      hasPerson,
      shotSize,
      cameraAngle,
      energyLevel,
      speechRatio,
      recommendedRoles
    }
  };
}

/**
 * Enrich an entire MediaIndex with subject profiles, shot sizes, angles, and optional FFmpeg visual events.
 * @param {object} mediaIndex
 * @param {{ deepVideoProbe?: boolean }} [options]
 */
export async function analyzeMediaSubjects(mediaIndex, options = {}) {
  const ffmpeg = options.deepVideoProbe ? await probeBinary('ffmpeg') : { available: false, bin: 'ffmpeg' };
  const enriched = [];

  for (const asset of mediaIndex.assets || []) {
    const classified = classifyAssetSubject(asset);
    if (options.deepVideoProbe && ffmpeg.available && classified.kind === 'video') {
      const events = await analyzeVideoVisualEvents(classified.path, ffmpeg.bin);
      classified.visualEvents = events;
    }
    enriched.push(classified);
  }

  const byCategory = {};
  for (const a of enriched) {
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
  }

  return {
    ...mediaIndex,
    assets: enriched,
    subjectSummary: {
      totalAssets: enriched.length,
      personAssets: enriched.filter((a) => a.subjectProfile.hasPerson).length,
      aRollCount: enriched.filter((a) => a.category === 'talking-head' || a.category === 'portrait-closeup').length,
      bRollCount: enriched.filter((a) => a.category === 'action-broll' || a.category === 'screen-demo').length,
      sfxCount: enriched.filter((a) => a.category === 'sfx').length,
      bgmCount: enriched.filter((a) => a.category === 'bgm').length,
      byCategory
    }
  };
}

/**
 * Recursively find script / brief / SRT files inside a creator workspace folder.
 * @param {string} dir
 * @param {string[]} out
 */
async function walkScriptFiles(dir, out) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('clipforge-')) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkScriptFiles(full, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SCRIPT_EXTS.has(ext) && !/^readme/i.test(entry.name)) {
        out.push(full);
      }
    }
  }
}

/**
 * One-command workspace auto-discovery:
 * Scans a mixed folder containing scripts/SRT + footage/images/BGM/SFX,
 * automatically selects/merges the primary script, and runs full subject analysis on every media asset.
 * @param {string} workspaceDir
 * @param {{ detectSilence?: boolean, deepVideoProbe?: boolean }} [options]
 */
export async function discoverWorkspace(workspaceDir, options = {}) {
  const absDir = path.resolve(workspaceDir);
  const scriptPaths = [];
  await walkScriptFiles(absDir, scriptPaths);

  // Prioritize explicit script/brief/srt files first
  scriptPaths.sort((a, b) => {
    const scorePath = (p) => {
      const name = path.basename(p).toLowerCase();
      if (name.endsWith('.srt')) return 4;
      if (/(script|brief|copy|脚本|文案|提纲)/i.test(name)) return 3;
      if (name.endsWith('.md')) return 2;
      return 1;
    };
    return scorePath(b) - scorePath(a);
  });

  const mediaRaw = await indexMediaDirectory(absDir, { detectSilence: Boolean(options.detectSilence) });
  const mediaIndex = await analyzeMediaSubjects(mediaRaw, { deepVideoProbe: Boolean(options.deepVideoProbe) });

  let brief;
  if (scriptPaths.length > 0) {
    const primary = scriptPaths[0];
    const ext = path.extname(primary).toLowerCase();
    const raw = await fs.readFile(primary, 'utf8');
    const format = ext === '.srt' ? 'srt' : ext === '.html' || ext === '.htm' ? 'html' : ext === '.txt' ? 'text' : 'markdown';
    brief = ingestContent(raw, { source: primary, format });
  } else {
    // Auto-synthesize a starter brief from discovered asset names & subject profile when folder only has footage
    const folderName = path.basename(absDir);
    const assetHighlights = mediaIndex.assets
      .filter((a) => a.role === 'visual')
      .slice(0, 6)
      .map((a) => `- ${a.category}: ${a.tags.join(' ') || a.filename}`)
      .join('\n');
    const autoText = `# ${folderName} 全自动素材混剪\n\n> 实测自动识别 ${mediaIndex.summary.total} 个全方位素材，一键生成高节奏爆款短视频！\n\n## 自动识别的镜头亮点\n${assetHighlights || '自动识别人物与产品画面，生成快节奏混剪成片。'}\n\n## 行动号召\n点赞收藏这条视频，评论区聊聊你的创作工作流！`;
    brief = ingestContent(autoText, { source: absDir, format: 'markdown', title: folderName });
  }

  return {
    workspaceDir: absDir,
    scriptFiles: scriptPaths.map((p) => path.relative(absDir, p).replace(/\\/g, '/')),
    brief,
    mediaIndex
  };
}