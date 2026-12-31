/**
 * ClipForge Production Quality Inspector & Visual Contact-Sheet Generator (v0.5.0)
 * Audits Timeline IR for pacing defects, subtitle safe-zone overflows, timeline gaps/overlaps,
 * consecutive duplicate footage, and audio mix risks; optionally renders an FFmpeg keyframe contact sheet.
 * Zero external runtime dependencies.
 */

import { readingLength } from '../editor/subtitle-timing.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { probeBinary } from '../ingest/media-indexer.mjs';

const execFileAsync = promisify(execFile);

/**
 * Audit a Timeline IR object and produce a 0-100 quality scorecard with actionable suggestions.
 * @param {object} timeline
 */
export function inspectTimelineQuality(timeline) {
  const issues = [];
  const suggestions = [];

  const video = timeline?.tracks?.video || [];
  const subs = timeline?.tracks?.subtitles || [];
  const bgm = timeline?.tracks?.bgm || [];
  const lang = timeline?.language || 'zh';
  const maxSubChars = lang === 'zh' ? 18 : 46;

  let score = 100;

  const addIssue = (severity, code, message, fix, penalty) => {
    issues.push({ severity, code, message });
    if (fix) suggestions.push(fix);
    score = Math.max(0, score - penalty);
  };

  if (video.length === 0) {
    addIssue('error', 'EMPTY_TIMELINE', 'Timeline contains zero video clips.', 'Run clipforge build or auto to populate scenes.', 60);
  }

  let shortClips = 0;
  let longClips = 0;
  let consecutiveDuplicates = 0;
  let timelineGaps = 0;
  let timelineOverlaps = 0;
  let aRollCount = 0;
  let bRollCount = 0;

  for (let i = 0; i < video.length; i++) {
    const clip = video[i];
    const dur = clip.durationMs || ((clip.endMs || 0) - (clip.startMs || 0));
    if (dur < 1000) shortClips++;
    if (dur > 8000) longClips++;
    if (clip.category === 'talking-head' || clip.category === 'portrait-closeup') aRollCount++;
    else bRollCount++;

    if (i > 0) {
      const prev = video[i - 1];
      if (clip.startMs > prev.endMs + 20) timelineGaps++;
      if (clip.startMs < prev.endMs - 20) timelineOverlaps++;
      if (clip.assetPath && prev.assetPath && clip.assetPath === prev.assetPath) {
        consecutiveDuplicates++;
      }
    }
  }

  if (video.length > 0 && (video[0].durationMs || 0) > 4500) {
    addIssue(
      'warn',
      'SLOW_HOOK',
      `Opening hook clip is ${((video[0].durationMs || 0) / 1000).toFixed(1)}s (> 4.5s), which may hurt 3-second retention.`,
      'Trim clip v-1 to 2.0s–3.5s using `clipforge patch` to punch up the opening.',
      8
    );
  }
  if (shortClips > 0) {
    addIssue(
      'warn',
      'FLASH_CLIPS',
      `${shortClips} clip(s) are shorter than 1.0s and may look jarring.`,
      'Extend ultra-short clips or merge adjacent beats.',
      Math.min(15, shortClips * 5)
    );
  }
  if (longClips > 0) {
    addIssue(
      'warn',
      'STAGNANT_CLIPS',
      `${longClips} clip(s) exceed 8.0s without a visual cut.`,
      'Use `clipforge patch` with a `split` operation + B-Roll swap to maintain visual rhythm.',
      Math.min(18, longClips * 6)
    );
  }
  if (consecutiveDuplicates > 0) {
    addIssue(
      'warn',
      'DUPLICATE_ADJACENT_ASSET',
      `${consecutiveDuplicates} consecutive cut(s) reuse the exact same source asset.`,
      'Swap one of the adjacent clips to an alternate angle or B-Roll asset via `swap-asset`.',
      Math.min(15, consecutiveDuplicates * 6)
    );
  }
  if (timelineGaps > 0 || timelineOverlaps > 0) {
    addIssue(
      'error',
      'TIMELINE_CONTINUITY',
      `Detected ${timelineGaps} gap(s) and ${timelineOverlaps} overlap(s) on the video track.`,
      'Re-run a patch or rebuild timeline to restore contiguous timestamps.',
      20
    );
  }

  const maxCps = lang === 'zh' ? 9 : 20;
  const fastSubtitles = [];
  const invalidSubtitleIds = [];
  let peakCps = 0;
  let longSubs = 0;
  let subOverlaps = 0;
  for (let i = 0; i < subs.length; i++) {
    const s = subs[i];
    const id = s.id ?? String(i + 1);
    if (!Number.isFinite(s.startMs) || !Number.isFinite(s.endMs) || s.startMs < 0 ||
        s.endMs <= s.startMs || s.endMs > (timeline.totalDurationMs ?? video.at(-1)?.endMs ?? Infinity)) {
      invalidSubtitleIds.push(id);
    } else {
      const cps = readingLength(s.text) * 1000 / (s.endMs - s.startMs);
      peakCps = Math.max(peakCps, cps);
      if (cps > maxCps) fastSubtitles.push({ id, startMs: s.startMs, cps: Number(cps.toFixed(2)) });
    }
    if (String(s.text || '').length > maxSubChars) longSubs++;
    if (i > 0 && s.startMs < subs[i - 1].endMs - 10) subOverlaps++;
  }
  if (invalidSubtitleIds.length) {
    addIssue('error', 'SUBTITLE_BOUNDS',
      `Invalid or out-of-project subtitle times: ${invalidSubtitleIds.slice(0, 5).join(', ')}.`,
      'Check manual timestamps or apply retime-subtitles.', 15);
  }
  if (fastSubtitles.length) {
    addIssue('warn', 'SUBTITLE_READING_SPEED',
      `${fastSubtitles.length} cue(s) exceed ${maxCps} chars/s: ${fastSubtitles.slice(0, 5).map((s) => s.id).join(', ')}.`,
      'Shorten the text or extend the scene. Use retime-subtitles to redistribute uneven cue times.', 0);
  }
  if (subs.length === 0 && video.length > 0) {
    addIssue('warn', 'NO_SUBTITLES', 'No subtitles present on the timeline.', 'Add narration or run `clipforge transcribe` to generate SRT captions.', 12);
  }
  if (longSubs > 0) {
    addIssue(
      'warn',
      'SUBTITLE_OVERFLOW',
      `${longSubs} subtitle cue(s) exceed ${maxSubChars} chars and may wrap near safe-zone margins.`,
      'Shorten long subtitle cues via `clipforge patch` (`update-subtitle`).',
      Math.min(12, longSubs * 3)
    );
  }
  if (subOverlaps > 0) {
    addIssue(
      'error',
      'SUBTITLE_OVERLAP',
      `${subOverlaps} subtitle cue(s) overlap in time.`,
      'Adjust overlapping cue timestamps or rebuild timeline.',
      Math.min(15, subOverlaps * 5)
    );
  }

  if (bgm.length > 0) {
    const b = bgm[0];
    if (typeof b.volumeDb === 'number' && b.volumeDb > -12) {
      addIssue(
        'warn',
        'BGM_TOO_LOUD',
        `BGM volume (${b.volumeDb} dB) is above -12 dB and may mask dialogue.`,
        'Lower BGM to -18 dB with `set-bgm` patch and keep ducking enabled.',
        8
      );
    }
    if (b.ducking === false) {
      addIssue('info', 'BGM_DUCKING_OFF', 'BGM auto-ducking is disabled.', 'Enable `ducking: true` so voiceover stays crisp.', 3);
    }
  }

  const beatSyncEnabled = Boolean(timeline?.beatSync?.enabled);
  const snappedCuts = timeline?.beatSync?.snappedCuts || 0;
  const beatHitRate = beatSyncEnabled && video.length > 0
    ? Number((snappedCuts / video.length).toFixed(2))
    : null;

  const avgClipDurationMs = video.length > 0
    ? Math.round(video.reduce((acc, v) => acc + (v.durationMs || 0), 0) / video.length)
    : 0;

  const grade = score >= 90 ? 'A' : score >= 78 ? 'B' : score >= 62 ? 'C' : 'D';

  return {
    score,
    grade,
    passed: score >= 70 && !issues.some((i) => i.severity === 'error'),
    metrics: {
      revision: timeline?.revision ?? 1,
      totalDurationSec: timeline?.totalDurationSec || 0,
      clipCount: video.length,
      avgClipDurationMs,
      subtitleCount: subs.length,
      subtitleReadability: { maxCps, peakCps: Number(peakCps.toFixed(2)), fastSubtitles, invalidSubtitleIds },
      aRollCount,
      bRollCount,
      beatSyncEnabled,
      beatHitRate
    },
    issues,
    suggestions: [...new Set(suggestions)]
  };
}

/**
 * Render a visual keyframe contact sheet (PNG grid) from a rendered MP4 using local FFmpeg.
 * @param {string} videoPath
 * @param {string} outputPath
 * @param {{ columns?: number, rows?: number, tileWidth?: number }} [options]
 */
export async function generateContactSheet(videoPath, outputPath, options = {}) {
  const ffmpeg = await probeBinary('ffmpeg');
  if (!ffmpeg.available) {
    return { generated: false, reason: 'FFmpeg not found in PATH; skipped contact-sheet image generation.' };
  }

  const absVideo = path.resolve(videoPath);
  const absOut = path.resolve(outputPath);
  try {
    await fs.access(absVideo);
  } catch {
    return { generated: false, reason: `Video file not found: ${absVideo}` };
  }

  const cols = Math.max(2, Math.min(6, Number(options.columns) || 3));
  const rows = Math.max(1, Math.min(6, Number(options.rows) || 2));
  const tileWidth = Math.max(160, Math.min(640, Number(options.tileWidth) || 320));
  const totalTiles = cols * rows;

  const vf = `fps=1/${Math.max(1, Math.round((options.durationSec || 12) / totalTiles))},scale=${tileWidth}:-1,tile=${cols}x${rows}:padding=6:margin=8:color=0x09090b`;

  try {
    await fs.mkdir(path.dirname(absOut), { recursive: true });
    await execFileAsync(
      ffmpeg.bin,
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', absVideo, '-frames:v', '1', '-vf', vf, absOut],
      { timeout: 20000 }
    );
    const stat = await fs.stat(absOut);
    return {
      generated: stat.size > 0,
      outputPath: absOut,
      bytes: stat.size,
      grid: `${cols}x${rows}`
    };
  } catch (err) {
    return {
      generated: false,
      reason: `FFmpeg contact-sheet failed: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}

/**
 * Inspect an entire ClipForge output project directory: verify required artifacts,
 * run Timeline IR quality audit, and optionally render a keyframe contact sheet.
 * @param {string} projectDir
 * @param {{ contactSheet?: boolean, writeReport?: boolean }} [options]
 */
export async function inspectProjectDir(projectDir, options = {}) {
  const absDir = path.resolve(projectDir);
  const timelinePath = path.join(absDir, 'timeline.json');
  const timeline = JSON.parse(await fs.readFile(timelinePath, 'utf8'));

  const expectedArtifacts = [
    'storyboard.json',
    'timeline.json',
    'subtitles.srt',
    'subtitles.ass',
    'render.ps1',
    'render.sh',
    'timeline.fcpxml',
    'premiere-project.xml',
    'capcut-draft/draft_content.json',
    'capcut-draft/draft_meta_info.json'
  ];

  const artifactChecks = {};
  let presentCount = 0;
  for (const rel of expectedArtifacts) {
    try {
      const st = await fs.stat(path.join(absDir, rel));
      artifactChecks[rel] = { present: st.size > 0, bytes: st.size };
      if (st.size > 0) presentCount++;
    } catch {
      artifactChecks[rel] = { present: false, bytes: 0 };
    }
  }

  const quality = inspectTimelineQuality(timeline);
  let contactSheet = { generated: false, reason: 'Not requested (pass --contact-sheet to generate).' };

  if (options.contactSheet) {
    const candidateVideo = path.join(absDir, 'output.mp4');
    contactSheet = await generateContactSheet(candidateVideo, path.join(absDir, 'contact-sheet.png'), {
      durationSec: timeline.totalDurationSec || 12
    });
  }

  const report = {
    projectDir: absDir,
    inspectedAt: new Date().toISOString(),
    artifacts: {
      present: presentCount,
      total: expectedArtifacts.length,
      complete: presentCount === expectedArtifacts.length,
      files: artifactChecks
    },
    quality,
    contactSheet
  };

  if (options.writeReport) {
    await fs.writeFile(path.join(absDir, 'inspection-report.json'), JSON.stringify(report, null, 2), 'utf8');
  }

  return report;
}
