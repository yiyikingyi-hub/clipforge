/**
 * ClipForge Reusable Blueprint (.cfbp.json) & Style Extraction Engine (v0.5.0)
 * "Edit once, reuse forever": extract pacing, A/B-Roll composition, subtitle aesthetics,
 * and beat-sync rules from any Timeline IR or reference video into a shareable JSON blueprint.
 * Zero external runtime dependencies.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { probeBinary } from '../ingest/media-indexer.mjs';
import { SUBTITLE_THEMES } from '../editor/subtitle-engine.mjs';
import { ASPECT_PRESETS } from '../director/templates.mjs';

const execFileAsync = promisify(execFile);

export const BLUEPRINT_SCHEMA_VERSION = 'clipforge.blueprint/1.0';

export const BUILTIN_BLUEPRINTS = {
  'viral-fast-cut': {
    schema: BLUEPRINT_SCHEMA_VERSION,
    id: 'viral-fast-cut',
    name: 'Viral Fast-Cut 9:16',
    nameZh: '爆款高频快切 9:16',
    description: 'High-retention short-form pacing: punchy 2.4s hook, 3.0s avg cuts, 128 BPM beat-sync, Cyber Gold kinetic captions.',
    templateId: 'hook-pain-solution',
    aspect: '9:16',
    subtitleTheme: 'cyber-gold',
    rhythm: {
      avgClipDurationMs: 3000,
      hookDurationMs: 2400,
      minClipDurationMs: 1400,
      maxClipDurationMs: 4800,
      beatSync: true,
      bpm: 128
    },
    composition: {
      aRollRatio: 0.5,
      bRollRatio: 0.5,
      preferredMotions: ['zoom-in', 'pan-right', 'zoom-out', 'static-punch'],
      preferredTransitions: ['cut', 'flash', 'slide-left']
    },
    audio: { bgmVolumeDb: -18, bgmDucking: true }
  },
  'tech-explainer': {
    schema: BLUEPRINT_SCHEMA_VERSION,
    id: 'tech-explainer',
    name: 'Developer Tech Explainer 16:9',
    nameZh: '硬核技术演示 16:9',
    description: 'Clean widescreen pacing tailored for open-source demos, code walkthroughs, and product launches.',
    templateId: 'product-launch',
    aspect: '16:9',
    subtitleTheme: 'minimal-clean',
    rhythm: {
      avgClipDurationMs: 4200,
      hookDurationMs: 3200,
      minClipDurationMs: 2000,
      maxClipDurationMs: 6500,
      beatSync: false,
      bpm: 112
    },
    composition: {
      aRollRatio: 0.4,
      bRollRatio: 0.6,
      preferredMotions: ['static-clean', 'zoom-in', 'pan-left'],
      preferredTransitions: ['cut', 'dissolve']
    },
    audio: { bgmVolumeDb: -21, bgmDucking: true }
  },
  'podcast-highlight': {
    schema: BLUEPRINT_SCHEMA_VERSION,
    id: 'podcast-highlight',
    name: 'Podcast Golden-Quote 9:16',
    nameZh: '播客金句切片 9:16',
    description: 'Talking-head focused rhythm with Neon Impact emphasis captions and subtle audio ducking.',
    templateId: 'podcast-clip',
    aspect: '9:16',
    subtitleTheme: 'neon-impact',
    rhythm: {
      avgClipDurationMs: 3800,
      hookDurationMs: 2800,
      minClipDurationMs: 1800,
      maxClipDurationMs: 5500,
      beatSync: false,
      bpm: 105
    },
    composition: {
      aRollRatio: 0.75,
      bRollRatio: 0.25,
      preferredMotions: ['zoom-in', 'static-clean'],
      preferredTransitions: ['cut']
    },
    audio: { bgmVolumeDb: -22, bgmDucking: true }
  }
};

/**
 * Count occurrences and return top keys ordered by frequency.
 * @param {string[]} items
 * @param {number} [limit=4]
 */
function topFrequent(items, limit = 4) {
  const counts = new Map();
  for (const item of items.filter(Boolean)) {
    counts.set(item, (counts.get(item) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k]) => k);
}

/**
 * Extract a reusable ClipForge Blueprint (.cfbp.json) from an existing Timeline IR object.
 * @param {object} timeline
 * @param {{ id?: string, name?: string, description?: string }} [meta]
 */
export function extractBlueprintFromTimeline(timeline, meta = {}) {
  const clips = timeline?.tracks?.video || [];
  const durations = clips.map((c) => Math.max(400, c.durationMs || ((c.endMs || 0) - (c.startMs || 0))));
  const avgClipDurationMs = durations.length
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 3500;
  const hookDurationMs = durations[0] || 2800;
  const minClipDurationMs = durations.length ? Math.min(...durations) : 1400;
  const maxClipDurationMs = durations.length ? Math.max(...durations) : 5500;

  let aRollCount = 0;
  let bRollCount = 0;
  for (const clip of clips) {
    if (clip.category === 'talking-head' || clip.category === 'portrait-closeup') aRollCount++;
    else bRollCount++;
  }
  const totalClips = clips.length || 1;

  const bgm = timeline?.tracks?.bgm?.[0] || null;
  const aspectId = typeof timeline?.aspect === 'string' ? timeline.aspect : (timeline?.aspect?.id || '9:16');
  const slug = String(meta.id || timeline?.projectTitle || 'custom-blueprint')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'custom-blueprint';

  return {
    schema: BLUEPRINT_SCHEMA_VERSION,
    id: slug,
    name: meta.name || `${timeline?.projectTitle || 'Custom'} Blueprint`,
    description: meta.description || `Extracted from ClipForge timeline (${clips.length} clips, ${timeline?.totalDurationSec || 0}s).`,
    extractedAt: new Date().toISOString(),
    sourceType: 'timeline',
    templateId: timeline?.templateId || 'hook-pain-solution',
    aspect: ASPECT_PRESETS[aspectId] ? aspectId : '9:16',
    subtitleTheme: SUBTITLE_THEMES[timeline?.subtitleTheme] ? timeline.subtitleTheme : 'cyber-gold',
    rhythm: {
      avgClipDurationMs,
      hookDurationMs,
      minClipDurationMs,
      maxClipDurationMs,
      targetTotalMs: timeline?.totalDurationMs || avgClipDurationMs * Math.max(clips.length, 4),
      beatSync: Boolean(timeline?.beatSync?.enabled),
      bpm: timeline?.beatSync?.bpm || 120
    },
    composition: {
      aRollRatio: Number((aRollCount / totalClips).toFixed(2)),
      bRollRatio: Number((bRollCount / totalClips).toFixed(2)),
      preferredMotions: topFrequent(clips.map((c) => c.motion), 4),
      preferredTransitions: topFrequent(clips.map((c) => c.transition), 4),
      beatPattern: clips.map((c, idx) => ({
        index: idx + 1,
        role: c.role || 'body',
        durationMs: durations[idx],
        motion: c.motion || 'zoom-in',
        transition: c.transition || 'cut'
      }))
    },
    audio: {
      bgmVolumeDb: bgm?.volumeDb ?? -18,
      bgmDucking: bgm?.ducking ?? true
    }
  };
}

/**
 * Probe a reference video file with ffprobe/ffmpeg to extract its real cut pacing and aspect ratio
 * into a reusable ClipForge Blueprint. Gracefully falls back when FFmpeg is unavailable.
 * @param {string} videoPath
 * @param {{ id?: string, name?: string, sceneThreshold?: number }} [meta]
 */
export async function extractBlueprintFromVideo(videoPath, meta = {}) {
  const absVideo = path.resolve(videoPath);
  await fs.access(absVideo);

  const [ffprobeInfo, ffmpegInfo] = await Promise.all([probeBinary('ffprobe'), probeBinary('ffmpeg')]);
  let width = 1080;
  let height = 1920;
  let durationSec = 24;
  let cutTimesSec = [];

  if (ffprobeInfo.available) {
    try {
      const { stdout } = await execFileAsync(
        ffprobeInfo.bin,
        ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', absVideo],
        { timeout: 10000 }
      );
      const parsed = JSON.parse(stdout || '{}');
      const stream = parsed.streams?.[0] || {};
      if (stream.width) width = Number(stream.width);
      if (stream.height) height = Number(stream.height);
      if (parsed.format?.duration) durationSec = Math.max(2, Number(parsed.format.duration));
    } catch {
      // keep defaults
    }
  }

  if (ffmpegInfo.available) {
    try {
      const threshold = Number(meta.sceneThreshold) || 0.35;
      const { stderr } = await execFileAsync(
        ffmpegInfo.bin,
        ['-hide_banner', '-i', absVideo, '-vf', `select='gt(scene,${threshold})',showinfo`, '-f', 'null', '-'],
        { timeout: 20000, maxBuffer: 4 * 1024 * 1024 }
      );
      const regex = /pts_time:([0-9.]+)/g;
      let m;
      while ((m = regex.exec(stderr || '')) !== null) {
        const t = Number(m[1]);
        if (Number.isFinite(t) && t > 0.5 && t < durationSec - 0.5) cutTimesSec.push(t);
      }
    } catch {
      // scene detection optional
    }
  }

  const ratio = width / Math.max(1, height);
  const aspect = ratio < 0.8 ? '9:16' : ratio > 1.3 ? '16:9' : '1:1';

  const points = [0, ...cutTimesSec.sort((a, b) => a - b), durationSec];
  const intervalsMs = [];
  for (let i = 1; i < points.length; i++) {
    const delta = Math.round((points[i] - points[i - 1]) * 1000);
    if (delta >= 600) intervalsMs.push(delta);
  }
  if (intervalsMs.length === 0) {
    const estClips = Math.max(3, Math.round(durationSec / 3.5));
    const perMs = Math.round((durationSec * 1000) / estClips);
    for (let i = 0; i < estClips; i++) intervalsMs.push(perMs);
  }

  const avgClipDurationMs = Math.round(intervalsMs.reduce((a, b) => a + b, 0) / intervalsMs.length);
  const baseName = path.basename(absVideo, path.extname(absVideo));

  return {
    schema: BLUEPRINT_SCHEMA_VERSION,
    id: meta.id || baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'video-style',
    name: meta.name || `${baseName} Style Blueprint`,
    description: `Extracted pacing blueprint from reference video (${width}x${height}, ${durationSec.toFixed(1)}s, ${intervalsMs.length} detected shots).`,
    extractedAt: new Date().toISOString(),
    sourceType: 'video',
    sourceVideo: path.basename(absVideo),
    templateId: avgClipDurationMs <= 3200 ? 'hook-pain-solution' : 'story-twist',
    aspect,
    subtitleTheme: aspect === '16:9' ? 'minimal-clean' : 'cyber-gold',
    rhythm: {
      avgClipDurationMs,
      hookDurationMs: intervalsMs[0] || Math.min(3000, avgClipDurationMs),
      minClipDurationMs: Math.min(...intervalsMs),
      maxClipDurationMs: Math.max(...intervalsMs),
      targetTotalMs: Math.round(durationSec * 1000),
      beatSync: avgClipDurationMs <= 3400,
      bpm: avgClipDurationMs <= 2800 ? 128 : 116
    },
    composition: {
      aRollRatio: 0.5,
      bRollRatio: 0.5,
      preferredMotions: ['zoom-in', 'pan-right', 'zoom-out'],
      preferredTransitions: avgClipDurationMs <= 3000 ? ['cut', 'flash'] : ['cut', 'dissolve'],
      beatPattern: intervalsMs.slice(0, 12).map((dur, idx) => ({
        index: idx + 1,
        role: idx === 0 ? 'hook' : idx === intervalsMs.length - 1 ? 'cta' : 'body',
        durationMs: dur,
        motion: idx % 2 === 0 ? 'zoom-in' : 'pan-right',
        transition: idx === 0 ? 'cut' : (avgClipDurationMs <= 3000 ? 'flash' : 'cut')
      }))
    },
    audio: { bgmVolumeDb: -18, bgmDucking: true }
  };
}

/**
 * Extract a blueprint automatically from a project directory, timeline.json, or video file.
 * @param {string} inputPath
 * @param {object} [meta]
 */
export async function extractBlueprint(inputPath, meta = {}) {
  const abs = path.resolve(inputPath);
  const stat = await fs.stat(abs);
  if (stat.isDirectory()) {
    const tlPath = path.join(abs, 'timeline.json');
    const timeline = JSON.parse(await fs.readFile(tlPath, 'utf8'));
    return extractBlueprintFromTimeline(timeline, meta);
  }
  if (/\.json$/i.test(abs)) {
    const timeline = JSON.parse(await fs.readFile(abs, 'utf8'));
    return extractBlueprintFromTimeline(timeline, meta);
  }
  return extractBlueprintFromVideo(abs, meta);
}

/**
 * Validate a ClipForge Blueprint object.
 * @param {object} bp
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateBlueprint(bp) {
  const errors = [];
  if (!bp || typeof bp !== 'object') {
    return { valid: false, errors: ['Blueprint must be a JSON object.'] };
  }
  if (bp.schema !== BLUEPRINT_SCHEMA_VERSION) {
    errors.push(`Invalid schema "${bp.schema}". Expected "${BLUEPRINT_SCHEMA_VERSION}".`);
  }
  if (!bp.id || typeof bp.id !== 'string') errors.push('Blueprint must have a non-empty string "id".');
  if (bp.aspect && !ASPECT_PRESETS[bp.aspect]) {
    errors.push(`Unsupported aspect "${bp.aspect}".`);
  }
  if (bp.subtitleTheme && !SUBTITLE_THEMES[bp.subtitleTheme]) {
    errors.push(`Unsupported subtitleTheme "${bp.subtitleTheme}".`);
  }
  if (!bp.rhythm || typeof bp.rhythm.avgClipDurationMs !== 'number' || bp.rhythm.avgClipDurationMs < 500) {
    errors.push('Blueprint rhythm.avgClipDurationMs must be a number >= 500.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Load a blueprint by built-in ID or file path (.cfbp.json).
 * @param {string} idOrPath
 */
export async function loadBlueprint(idOrPath) {
  if (BUILTIN_BLUEPRINTS[idOrPath]) {
    return JSON.parse(JSON.stringify(BUILTIN_BLUEPRINTS[idOrPath]));
  }
  const abs = path.resolve(idOrPath);
  const parsed = JSON.parse(await fs.readFile(abs, 'utf8'));
  const check = validateBlueprint(parsed);
  if (!check.valid) {
    throw new Error(`Invalid ClipForge blueprint (${abs}): ${check.errors.join(' ')}`);
  }
  return parsed;
}

/**
 * Merge blueprint defaults into pipeline options without overriding explicit user flags.
 * @param {object | null} blueprint
 * @param {object} explicitOptions
 */
export function applyBlueprintToOptions(blueprint, explicitOptions = {}) {
  if (!blueprint) return { ...explicitOptions };
  return {
    ...explicitOptions,
    template: explicitOptions.template || blueprint.templateId,
    aspect: explicitOptions.aspect || blueprint.aspect || '9:16',
    subtitleTheme: explicitOptions.subtitleTheme || blueprint.subtitleTheme || 'cyber-gold',
    beatSync: explicitOptions.beatSync !== undefined ? explicitOptions.beatSync : Boolean(blueprint.rhythm?.beatSync),
    bpm: explicitOptions.bpm || blueprint.rhythm?.bpm || 120,
    bgmVolumeDb: explicitOptions.bgmVolumeDb ?? blueprint.audio?.bgmVolumeDb ?? -18
  };
}

/**
 * Apply blueprint pacing, motion, and transition rhythm onto a directed storyboard.
 * @param {object} storyboard
 * @param {object | null} blueprint
 */
export function applyBlueprintPacingToStoryboard(storyboard, blueprint) {
  if (!blueprint || !Array.isArray(storyboard?.scenes)) return storyboard;
  const motions = blueprint.composition?.preferredMotions?.length
    ? blueprint.composition.preferredMotions
    : ['zoom-in', 'pan-right', 'zoom-out'];
  const transitions = blueprint.composition?.preferredTransitions?.length
    ? blueprint.composition.preferredTransitions
    : ['cut'];
  const pattern = blueprint.composition?.beatPattern || [];
  const minSec = Math.max(1.2, (blueprint.rhythm?.minClipDurationMs || 1400) / 1000);
  const maxSec = Math.min(8.0, (blueprint.rhythm?.maxClipDurationMs || 5500) / 1000);

  let totalSec = 0;
  for (let i = 0; i < storyboard.scenes.length; i++) {
    const scene = storyboard.scenes[i];
    const pat = pattern[i];
    if (pat?.durationMs) {
      const blended = (scene.estimatedDurationSec || 3.5) * 0.6 + (pat.durationMs / 1000) * 0.4;
      scene.estimatedDurationSec = Number(Math.max(minSec, Math.min(maxSec, blended)).toFixed(2));
    } else if (i === 0 && blueprint.rhythm?.hookDurationMs) {
      const hookSec = blueprint.rhythm.hookDurationMs / 1000;
      scene.estimatedDurationSec = Number(Math.max(minSec, Math.min(maxSec, hookSec)).toFixed(2));
    }
    scene.motion = pat?.motion || motions[i % motions.length];
    scene.transition = i === 0 ? 'cut' : (pat?.transition || transitions[i % transitions.length]);
    totalSec += scene.estimatedDurationSec;
  }
  storyboard.totalDurationSec = Number(totalSec.toFixed(2));
  storyboard.appliedBlueprint = { id: blueprint.id, name: blueprint.name, schema: blueprint.schema };
  return storyboard;
}
