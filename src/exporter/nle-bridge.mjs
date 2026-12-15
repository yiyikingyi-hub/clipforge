/**
 * Multi-NLE Automation Bridge (v0.3)
 * - Auto-detects locally installed editing software (FFmpeg, Jianying Pro, CapCut, DaVinci Resolve, Adobe Premiere Pro, Shotcut, Blender)
 * - Safely syncs generated drafts into a brand-new unique folder inside Jianying/CapCut draft directory (never overwrites existing drafts)
 * - Invokes FFmpeg render or launches external editors safely using execFile/spawn argument arrays (zero shell injection)
 * - Supports custom external CLI editor/renderer hooks with template placeholders
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { probeBinary } from '../ingest/media-indexer.mjs';
import { executeFfmpegRender } from './ffmpeg-compiler.mjs';

const execFileAsync = promisify(execFile);

async function fileExists(p) {
  if (!p) return false;
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function firstExisting(candidates) {
  for (const c of candidates) {
    if (c && (await fileExists(c))) return c;
  }
  return null;
}

/**
 * Scan for Adobe Premiere Pro installation folders on Windows/macOS.
 */
async function findPremiereExecutable() {
  if (process.env.PREMIERE_PATH && (await fileExists(process.env.PREMIERE_PATH))) {
    return process.env.PREMIERE_PATH;
  }
  if (process.platform === 'win32') {
    const adobeDir = 'C:\\Program Files\\Adobe';
    try {
      const entries = await fs.readdir(adobeDir, { withFileTypes: true });
      for (const e of entries) {
        if (e.isDirectory() && /Adobe Premiere Pro/i.test(e.name)) {
          const exe = path.join(adobeDir, e.name, 'Adobe Premiere Pro.exe');
          if (await fileExists(exe)) return exe;
        }
      }
    } catch {
      // Not installed or inaccessible
    }
  } else if (process.platform === 'darwin') {
    const appsDir = '/Applications';
    try {
      const entries = await fs.readdir(appsDir);
      const match = entries.find((e) => /Adobe Premiere Pro/i.test(e));
      if (match) return path.join(appsDir, match);
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Detect installed local editing engines & software paths safely.
 */
export async function detectInstalledNles() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const isWin = process.platform === 'win32';
  const isMac = process.platform === 'darwin';

  const [ffmpegProbe, shotcutProbe, blenderProbe, premiereExe] = await Promise.all([
    probeBinary('ffmpeg'),
    probeBinary('shotcut'),
    probeBinary('blender'),
    findPremiereExecutable()
  ]);

  const jianyingExe = await firstExisting([
    process.env.JIANYING_PATH,
    isWin ? path.join(localAppData, 'JianyingPro', 'Apps', 'JianyingPro.exe') : null,
    isMac ? '/Applications/VideoFusion-macOS.app' : null
  ]);
  const jianyingDraftRoot = await firstExisting([
    process.env.JIANYING_DRAFT_DIR,
    isWin ? path.join(localAppData, 'JianyingPro', 'User Data', 'Projects', 'com.lveditor.draft') : null,
    isMac ? path.join(os.homedir(), 'Movies', 'JianyingPro', 'User Data', 'Projects', 'com.lveditor.draft') : null
  ]);

  const capcutExe = await firstExisting([
    process.env.CAPCUT_PATH,
    isWin ? path.join(localAppData, 'CapCut', 'Apps', 'CapCut.exe') : null,
    isMac ? '/Applications/CapCut.app' : null
  ]);
  const capcutDraftRoot = await firstExisting([
    process.env.CAPCUT_DRAFT_DIR,
    isWin ? path.join(localAppData, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft') : null,
    isMac ? path.join(os.homedir(), 'Movies', 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft') : null
  ]);

  const resolveExe = await firstExisting([
    process.env.RESOLVE_PATH,
    isWin ? 'C:\\Program Files\\Blackmagic Design\\DaVinci Resolve\\Resolve.exe' : null,
    isMac ? '/Applications/DaVinci Resolve/DaVinci Resolve.app' : null,
    '/opt/resolve/bin/resolve'
  ]);

  const shotcutExe = shotcutProbe.available
    ? shotcutProbe.bin
    : await firstExisting([
        process.env.SHOTCUT_PATH,
        isWin ? 'C:\\Program Files\\Shotcut\\shotcut.exe' : null,
        isMac ? '/Applications/Shotcut.app' : null
      ]);

  return {
    platform: process.platform,
    engines: {
      ffmpeg: {
        id: 'ffmpeg',
        name: 'FFmpeg Direct Render',
        nameZh: 'FFmpeg 无人值守直出 MP4',
        available: ffmpegProbe.available,
        executable: ffmpegProbe.available ? ffmpegProbe.bin : null,
        exportFormat: 'MP4 (H.264 + AAC) & render.ps1/.sh',
        canAutoExecute: ffmpegProbe.available
      },
      jianying: {
        id: 'jianying',
        name: 'Jianying Pro (剪映专业版)',
        nameZh: '剪映专业版 (自动写入草稿箱)',
        available: Boolean(jianyingExe || jianyingDraftRoot),
        executable: jianyingExe,
        draftRoot: jianyingDraftRoot,
        exportFormat: 'draft_content.json + draft_meta_info.json',
        canAutoExecute: Boolean(jianyingDraftRoot || jianyingExe)
      },
      capcut: {
        id: 'capcut',
        name: 'CapCut Desktop',
        nameZh: 'CapCut 桌面版 (自动写入草稿箱)',
        available: Boolean(capcutExe || capcutDraftRoot),
        executable: capcutExe,
        draftRoot: capcutDraftRoot,
        exportFormat: 'draft_content.json + draft_meta_info.json',
        canAutoExecute: Boolean(capcutDraftRoot || capcutExe)
      },
      resolve: {
        id: 'resolve',
        name: 'DaVinci Resolve / Final Cut Pro',
        nameZh: '达芬奇 DaVinci Resolve (FCPXML 1.10)',
        available: Boolean(resolveExe),
        executable: resolveExe,
        exportFormat: 'timeline.fcpxml (FCPXML 1.10)',
        canAutoExecute: Boolean(resolveExe)
      },
      premiere: {
        id: 'premiere',
        name: 'Adobe Premiere Pro',
        nameZh: 'Adobe Premiere Pro (XMEML v5)',
        available: Boolean(premiereExe),
        executable: premiereExe,
        exportFormat: 'premiere-project.xml (XMEML v5)',
        canAutoExecute: Boolean(premiereExe)
      },
      shotcut: {
        id: 'shotcut',
        name: 'Shotcut / MLT',
        nameZh: 'Shotcut 开源剪辑器',
        available: Boolean(shotcutExe),
        executable: shotcutExe,
        exportFormat: 'premiere-project.xml / timeline.json',
        canAutoExecute: Boolean(shotcutExe)
      },
      blender: {
        id: 'blender',
        name: 'Blender VSE',
        nameZh: 'Blender 视频序列编辑器',
        available: blenderProbe.available,
        executable: blenderProbe.available ? blenderProbe.bin : null,
        exportFormat: 'timeline.json',
        canAutoExecute: blenderProbe.available
      }
    }
  };
}

/**
 * Safely copy a generated CapCut/Jianying draft into a brand-new folder inside the local app draft root.
 * Never overwrites or deletes existing user drafts.
 */
export async function syncDraftToLocalApp(sourceDraftDir, draftRoot, projectTitle, options = {}) {
  const safeSlug = String(projectTitle || 'ClipForge')
    .replace(/[^A-Za-z0-9\u4e00-\u9fff_-]+/g, '_')
    .slice(0, 28);
  const folderName = `ClipForge_${safeSlug}_${Date.now()}`;
  const targetDir = path.join(draftRoot, folderName);

  if (options.dryRun) {
    return { synced: false, dryRun: true, targetDir };
  }

  await fs.mkdir(targetDir, { recursive: true });
  const entries = await fs.readdir(sourceDraftDir, { withFileTypes: true });
  for (const e of entries) {
    if (e.isFile()) {
      await fs.copyFile(path.join(sourceDraftDir, e.name), path.join(targetDir, e.name));
    }
  }
  return { synced: true, dryRun: false, targetDir };
}

/**
 * Safely spawn a GUI NLE desktop app detached (without blocking Node).
 * @param {string} executable
 * @param {string[]} args
 */
function launchDetachedApp(executable, args = []) {
  if (process.platform === 'darwin' && executable.endsWith('.app')) {
    const child = spawn('open', ['-a', executable, ...args], { detached: true, stdio: 'ignore' });
    child.unref();
    return { launched: true, command: `open -a "${executable}"` };
  }
  const child = spawn(executable, args, { detached: true, stdio: 'ignore' });
  child.unref();
  return { launched: true, command: executable };
}

/**
 * Substitute safe template placeholders in custom external NLE arguments.
 * @param {string[]} argsTemplate
 * @param {Record<string, string>} vars
 */
export function resolveCustomArgs(argsTemplate, vars) {
  return (argsTemplate || []).map((token) =>
    String(token).replace(/\{([a-zA-Z0-9_]+)\}/g, (m, key) => (vars[key] !== undefined ? vars[key] : m))
  );
}

/**
 * Execute editing/rendering via a selected NLE engine or custom external CLI tool.
 * @param {{
 *   engine: 'ffmpeg' | 'jianying' | 'capcut' | 'resolve' | 'premiere' | 'shotcut' | 'custom',
 *   bundle: object,
 *   projectTitle?: string,
 *   launch?: boolean,
 *   dryRun?: boolean,
 *   customExecutable?: string,
 *   customArgs?: string[]
 * }} params
 */
export async function invokeExternalNle(params) {
  const engineId = params.engine || 'ffmpeg';
  const bundle = params.bundle;

  if (engineId === 'ffmpeg') {
    if (params.dryRun) {
      return {
        engine: 'ffmpeg',
        executed: false,
        dryRun: true,
        outputPath: bundle.mp4Path,
        message: 'Dry run: FFmpeg filtergraph compiled and ready to execute.'
      };
    }
    const res = await executeFfmpegRender(bundle.ffmpegPlan);
    return {
      engine: 'ffmpeg',
      executed: res.rendered,
      outputPath: res.outputPath,
      ffmpegBin: res.ffmpegBin || null,
      message: res.rendered ? `Rendered MP4 -> ${res.outputPath}` : res.reason
    };
  }

  if (engineId === 'custom') {
    if (!params.customExecutable) {
      throw new Error('customExecutable is required when engine="custom".');
    }
    const vars = {
      outputDir: bundle.outputDir,
      timeline: path.join(bundle.outputDir, 'timeline.json'),
      storyboard: path.join(bundle.outputDir, 'storyboard.json'),
      fcpxml: bundle.fcpxmlPath || path.join(bundle.outputDir, 'timeline.fcpxml'),
      premiereXml: bundle.premiereXmlPath || path.join(bundle.outputDir, 'premiere-project.xml'),
      capcutDir: bundle.capcutDir || path.join(bundle.outputDir, 'capcut-draft'),
      ass: bundle.assPath || path.join(bundle.outputDir, 'subtitles.ass'),
      srt: bundle.srtPath || path.join(bundle.outputDir, 'subtitles.srt'),
      mp4: bundle.mp4Path || path.join(bundle.outputDir, 'output.mp4')
    };
    const resolvedArgs = resolveCustomArgs(params.customArgs || ['{timeline}'], vars);
    if (params.dryRun) {
      return {
        engine: 'custom',
        executed: false,
        dryRun: true,
        executable: params.customExecutable,
        args: resolvedArgs,
        message: 'Dry run: custom external editor command resolved safely.'
      };
    }
    const { stdout, stderr } = await execFileAsync(params.customExecutable, resolvedArgs, { timeout: 120000 });
    return {
      engine: 'custom',
      executed: true,
      executable: params.customExecutable,
      args: resolvedArgs,
      stdout: (stdout || '').slice(0, 1000),
      stderr: (stderr || '').slice(0, 1000),
      message: `Executed custom tool: ${params.customExecutable}`
    };
  }

  const detected = await detectInstalledNles();
  const info = detected.engines[engineId];
  if (!info) {
    throw new Error(`Unsupported NLE engine "${engineId}".`);
  }

  if (engineId === 'jianying' || engineId === 'capcut') {
    let syncRes = null;
    if (info.draftRoot && bundle.capcutDir) {
      syncRes = await syncDraftToLocalApp(bundle.capcutDir, info.draftRoot, params.projectTitle, {
        dryRun: Boolean(params.dryRun)
      });
    }
    let launchRes = null;
    if (params.launch && !params.dryRun && info.executable) {
      launchRes = launchDetachedApp(info.executable, []);
    }
    return {
      engine: engineId,
      executed: Boolean(syncRes?.synced || launchRes?.launched),
      dryRun: Boolean(params.dryRun),
      draftDir: syncRes?.targetDir || bundle.capcutDir,
      launched: Boolean(launchRes?.launched),
      executable: info.executable,
      message: syncRes?.synced
        ? `Draft synced to ${syncRes.targetDir}${launchRes?.launched ? ` and launched ${info.name}` : ''}.`
        : `Generated CapCut/Jianying draft at ${bundle.capcutDir}. Copy it into your ${info.name} draft directory to open.`
    };
  }

  // DaVinci Resolve / Premiere Pro / Shotcut
  const targetFile = engineId === 'resolve'
    ? (bundle.fcpxmlPath || path.join(bundle.outputDir, 'timeline.fcpxml'))
    : (bundle.premiereXmlPath || path.join(bundle.outputDir, 'premiere-project.xml'));

  if (params.launch && !params.dryRun && info.executable) {
    const launchRes = launchDetachedApp(info.executable, [targetFile]);
    return {
      engine: engineId,
      executed: true,
      launched: launchRes.launched,
      projectFile: targetFile,
      executable: info.executable,
      message: `Launched ${info.name} with ${targetFile}`
    };
  }

  return {
    engine: engineId,
    executed: false,
    dryRun: Boolean(params.dryRun),
    projectFile: targetFile,
    executable: info.executable,
    message: info.available
      ? `Project exported to ${targetFile}. Pass launch=true (or --launch) to open directly in ${info.name}.`
      : `${info.name} not detected in default paths. Project file exported cleanly to ${targetFile} for manual import.`
  };
}