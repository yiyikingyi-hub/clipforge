/**
 * FFmpeg Complex Filtergraph Compiler & Render Executor
 * Compiles a ClipForge Timeline IR into:
 * - Cross-platform ffmpeg CLI arguments (video/image/kinetic-card concat, Ken Burns motion, ASS subtitles, audio mix)
 * - Reusable PowerShell (.ps1) and Bash (.sh) render scripts
 * - Direct local MP4 rendering when ffmpeg is available
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { probeBinary } from '../ingest/media-indexer.mjs';

const execFileAsync = promisify(execFile);

/**
 * Escape a file path for FFmpeg's libass `ass=` filter syntax on Windows & POSIX.
 * @param {string} filePath
 */
export function escapeFfmpegFilterPath(filePath) {
  return path
    .resolve(filePath)
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

/**
 * Convert #RRGGBB hex to FFmpeg 0xRRGGBB color string.
 * @param {string} hex
 */
function hexToFfmpegColor(hex) {
  const clean = String(hex || '#0B1020').replace(/^#/, '');
  return `0x${/^[0-9a-fA-F]{6}$/.test(clean) ? clean : '0B1020'}`;
}

/**
 * Build Ken Burns zoompan filter expression for static images.
 * @param {string} motion
 * @param {number} width
 * @param {number} height
 * @param {number} fps
 * @param {number} durationSec
 */
function buildImageMotionFilter(motion, width, height, fps, durationSec) {
  const frames = Math.max(1, Math.round(durationSec * fps));
  const baseScale = `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${width * 2}:${height * 2}`;
  if (motion === 'zoom-out') {
    return `${baseScale},zoompan=z='max(1.0,1.16-0.0012*on)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
  }
  if (motion === 'pan-left') {
    return `${baseScale},zoompan=z='1.08':x='max(0,(iw-iw/zoom)*(1-on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
  }
  if (motion === 'pan-right') {
    return `${baseScale},zoompan=z='1.08':x='min(iw-iw/zoom,(iw-iw/zoom)*(on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
  }
  // Default zoom-in / punch-in
  const step = motion === 'punch-in' ? '0.0022' : '0.0012';
  return `${baseScale},zoompan=z='min(1.18,1+${step}*on)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
}

/**
 * Compile a Timeline IR into an FFmpeg execution plan (args + filter_complex + scripts).
 * @param {object} timeline
 * @param {{ outputPath: string, assPath?: string, crf?: number, preset?: string }} options
 */
export function compileFfmpegPlan(timeline, options) {
  const width = timeline.aspect?.width || 1080;
  const height = timeline.aspect?.height || 1920;
  const fps = timeline.aspect?.fps || 30;
  const videoClips = timeline.tracks?.video || [];
  const bgmTrack = timeline.tracks?.bgm || [];
  const sfxClips = (timeline.tracks?.sfx || []).filter((s) => s.assetPath);
  const voiceClips = (timeline.tracks?.voice || []).filter((v) => v.audioPath);

  const inputs = [];
  const filterSteps = [];
  const concatLabels = [];

  for (let i = 0; i < videoClips.length; i++) {
    const clip = videoClips[i];
    const durSec = Number((clip.durationMs / 1000).toFixed(3));
    const inSec = Number((clip.inMs / 1000).toFixed(3));
    const inputIdx = inputs.length;
    const outLabel = `v${i}`;

    if (clip.sourceType === 'video' && clip.assetPath) {
      const sourceSec = clip.outMs > clip.inMs ? Math.min(durSec, (clip.outMs - clip.inMs) / 1000) : durSec;
      inputs.push(['-ss', String(inSec), '-t', String(sourceSec), '-i', clip.assetPath]);
      filterSteps.push(
        `[${inputIdx}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps},setsar=1,tpad=stop_mode=clone:stop_duration=${durSec},trim=duration=${durSec},setpts=PTS-STARTPTS,format=yuv420p[${outLabel}]`
      );
    } else if (clip.sourceType === 'image' && clip.assetPath) {
      // zoompan generates the entire shot for each input frame. Feed it only the first.
      inputs.push(['-i', clip.assetPath]);
      const motionExpr = buildImageMotionFilter(clip.motion, width, height, fps, durSec);
      filterSteps.push(`[${inputIdx}:v]trim=end_frame=1,${motionExpr},setsar=1,format=yuv420p[${outLabel}]`);
    } else {
      // Synthetic kinetic dark canvas with accent top/bottom glow bars
      const bg = hexToFfmpegColor(clip.palette?.bg);
      const accent = hexToFfmpegColor(clip.palette?.accent);
      const barH = Math.max(8, Math.round(height * 0.008));
      inputs.push(['-f', 'lavfi', '-i', `color=c=${bg}:s=${width}x${height}:r=${fps}:d=${durSec}`]);
      filterSteps.push(
        `[${inputIdx}:v]drawbox=x=0:y=0:w=${width}:h=${barH}:color=${accent}@0.95:t=fill,drawbox=x=0:y=${height - barH}:w=${width}:h=${barH}:color=${accent}@0.65:t=fill,setsar=1,format=yuv420p[${outLabel}]`
      );
    }

    concatLabels.push(`[${outLabel}]`);
  }

  let finalVideoLabel = 'vconcat';
  if (concatLabels.length === 1) {
    finalVideoLabel = 'v0';
  } else {
    filterSteps.push(`${concatLabels.join('')}concat=n=${concatLabels.length}:v=1:a=0[vconcat]`);
  }

  if (options.assPath) {
    const escapedAss = escapeFfmpegFilterPath(options.assPath);
    filterSteps.push(`[${finalVideoLabel}]ass='${escapedAss}'[vout]`);
    finalVideoLabel = 'vout';
  }

  // Audio track compilation
  const totalSec = Number((timeline.totalDurationMs / 1000).toFixed(3));
  let finalAudioLabel = 'aout';
  const audioInputLabels = [];

  const duck = Boolean(bgmTrack[0]?.assetPath && bgmTrack[0].ducking && voiceClips.length);
  if (voiceClips.length > 0) {
    for (let i = 0; i < voiceClips.length; i++) {
      const vc = voiceClips[i];
      const idx = inputs.length;
      inputs.push(['-i', vc.audioPath]);
      const delayMs = Math.max(0, Math.round(vc.startMs));
      const label = `vo${i}`;
      filterSteps.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${delayMs}:all=1[${label}]`);
      audioInputLabels.push(`[${label}]`);
    }
  }

  if (duck) {
    // Pad the sidechain through the outro so the music survives the last voice clip.
    const mix = audioInputLabels.length > 1
      ? `amix=inputs=${audioInputLabels.length}:normalize=0,` : '';
    filterSteps.push(`${audioInputLabels.join('')}${mix}apad,atrim=duration=${totalSec},asplit=2[voice][key]`);
    audioInputLabels.splice(0, audioInputLabels.length, '[voice]');
  }

  if (bgmTrack.length > 0 && bgmTrack[0].assetPath) {
    const bgm = bgmTrack[0];
    const idx = inputs.length;
    inputs.push(['-stream_loop', '-1', '-t', String(totalSec), '-i', bgm.assetPath]);
    const volDb = bgm.volumeDb ?? -18;
    filterSteps.push(`[${idx}:a]volume=${volDb}dB,afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(0, totalSec - 1.2)}:d=1.2,aresample=48000[bgm0]`);
    if (duck) {
      filterSteps.push('[bgm0][key]sidechaincompress=threshold=0.025:ratio=6:attack=15:release=350[ducked]');
    }
    audioInputLabels.push(duck ? '[ducked]' : '[bgm0]');
  }

  if (sfxClips.length > 0) {
    for (let i = 0; i < sfxClips.length; i++) {
      const sfx = sfxClips[i];
      const idx = inputs.length;
      inputs.push(['-i', sfx.assetPath]);
      const delayMs = Math.max(0, Math.round(sfx.startMs || 0));
      const volDb = sfx.volumeDb ?? -8;
      const label = `sfx${i}`;
      filterSteps.push(`[${idx}:a]volume=${volDb}dB,adelay=${delayMs}|${delayMs},aresample=48000[${label}]`);
      audioInputLabels.push(`[${label}]`);
    }
  }

  if (audioInputLabels.length === 0) {
    // Generate clean silent stereo track so every short-video platform accepts the MP4
    const idx = inputs.length;
    inputs.push(['-f', 'lavfi', '-t', String(totalSec), '-i', 'anullsrc=r=48000:cl=stereo']);
    filterSteps.push(`[${idx}:a]anull[aout]`);
  } else if (audioInputLabels.length === 1) {
    filterSteps.push(`${audioInputLabels[0]}loudnorm=I=-14:TP=-1.5:LRA=11[aout]`);
  } else {
    filterSteps.push(
      `${audioInputLabels.join('')}amix=inputs=${audioInputLabels.length}:duration=longest:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`
    );
  }

  const filterComplex = filterSteps.join(';\n');
  const flatInputs = inputs.flat();

  const args = [
    '-y',
    ...flatInputs,
    '-filter_complex',
    filterComplex,
    '-map',
    `[${finalVideoLabel}]`,
    '-map',
    `[${finalAudioLabel}]`,
    '-c:v',
    'libx264',
    '-preset',
    options.preset || 'medium',
    '-crf',
    String(options.crf ?? 20),
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-t',
    String(totalSec),
    path.resolve(options.outputPath)
  ];

  return {
    args,
    filterComplex,
    outputPath: path.resolve(options.outputPath),
    bashScript: buildShellScript(args, 'bash'),
    powershellScript: buildShellScript(args, 'powershell')
  };
}

/**
 * Quote a CLI arg safely for Bash or PowerShell scripts.
 * @param {string} arg
 * @param {'bash' | 'powershell'} shell
 */
function quoteArg(arg, shell) {
  const singleLine = String(arg).replace(/\r?\n/g, ' ');
  if (shell === 'powershell') {
    return `'${singleLine.replace(/'/g, "''")}'`;
  }
  return `'${singleLine.replace(/'/g, "'\\''")}'`;
}

/**
 * Build a readable, directly runnable render script.
 * @param {string[]} args
 * @param {'bash' | 'powershell'} shell
 */
function buildShellScript(args, shell) {
  const quoted = args.map((a) => quoteArg(a, shell));
  if (shell === 'powershell') {
    return [
      '# Generated by ClipForge — Run to render final MP4 with local FFmpeg',
      '$ErrorActionPreference = "Stop"',
      '$ffmpeg = if ($env:FFMPEG_PATH) { $env:FFMPEG_PATH } else { "ffmpeg" }',
      `& $ffmpeg ${quoted.join(' ')}`,
      ''
    ].join('\n');
  }
  return [
    '#!/usr/bin/env bash',
    '# Generated by ClipForge — Run to render final MP4 with local FFmpeg',
    'set -euo pipefail',
    'FFMPEG_BIN="${FFMPEG_PATH:-ffmpeg}"',
    `"${'$'}FFMPEG_BIN" ${quoted.join(' ')}`,
    ''
  ].join('\n');
}

/**
 * Execute an FFmpeg render plan locally.
 * @param {object} plan
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ rendered: boolean, outputPath: string, reason?: string, ffmpegBin?: string }>}
 */
export async function executeFfmpegRender(plan, options = {}) {
  const probe = await probeBinary('ffmpeg');
  if (!probe.available) {
    return {
      rendered: false,
      outputPath: plan.outputPath,
      reason: 'ffmpeg executable is not accessible in the current shell. Run the generated render.ps1 / render.sh script locally where FFmpeg is available.'
    };
  }

  await fs.mkdir(path.dirname(plan.outputPath), { recursive: true });
  await execFileAsync(probe.bin, plan.args, { signal: options.signal, timeout: 300000, maxBuffer: 10 * 1024 * 1024 });
  return {
    rendered: true,
    outputPath: plan.outputPath,
    ffmpegBin: probe.bin
  };
}