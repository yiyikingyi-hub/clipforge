/**
 * ClipForge Atomic Timeline Patch, Diff & Revision Rollback Engine (v0.5.0)
 * Enables deterministic, version-checked incremental edits on Timeline IR v1.3
 * with structured receipts, audit history snapshots, and one-command undo.
 * Zero external runtime dependencies.
 */

import { cueBoundaries, readingLength } from './subtitle-timing.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { generateAss, generateSrt, SUBTITLE_THEMES } from './subtitle-engine.mjs';
import { compileFfmpegPlan } from '../exporter/ffmpeg-compiler.mjs';
import { writeCapCutDraft } from '../exporter/capcut-exporter.mjs';
import { writeNleProjectFiles } from '../exporter/fcpxml-exporter.mjs';

const HISTORY_DIR_NAME = '.clipforge';
const HISTORY_SUBDIR = 'history';

/**
 * Deep clone a plain JSON object safely.
 * @template T
 * @param {T} obj
 * @returns {T}
 */
function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Manual timestamps in the current patch divide the scene into independent runs.
function fitSubtitles(subs, win, byText = false) {
  let start = win.startMs;
  let from = 0;
  for (let i = 0; i <= subs.length; i++) {
    const anchor = subs[i];
    if (anchor && !anchor._manualTime) continue;
    if (anchor && (!Number.isSafeInteger(anchor.startMs) || !Number.isSafeInteger(anchor.endMs) ||
        anchor.startMs < start || anchor.endMs <= anchor.startMs || anchor.endMs > win.endMs)) {
      throw new RangeError('Manual subtitle timestamps must be ordered and inside their scene.');
    }
    const run = subs.slice(from, i);
    const weights = run.map((s) => byText ? Math.max(3, readingLength(s.text)) : Math.max(1, s.endMs - s.startMs || 1));
    const ends = cueBoundaries(weights, start, anchor?.startMs ?? win.endMs);
    for (const [j, sub] of run.entries()) {
      sub.startMs = j === 0 ? start : ends[j - 1];
      sub.endMs = ends[j];
    }
    start = anchor?.endMs;
    from = i + 1;
  }
}

function retimeSubtitles(tracks, sceneId) {
  const windows = new Map();
  for (const clip of tracks.video) {
    if (sceneId !== undefined && clip.sceneId !== sceneId) continue;
    const win = windows.get(clip.sceneId);
    if (win && win.endMs !== clip.startMs) {
      throw new RangeError('Rejoin separated clips of the same scene before retiming subtitles.');
    }
    if (win) win.endMs = clip.endMs;
    else windows.set(clip.sceneId, { startMs: clip.startMs, endMs: clip.endMs, subs: [] });
  }
  let count = 0;
  for (const sub of tracks.subtitles || []) {
    if (sceneId !== undefined && sub.sceneId !== sceneId) continue;
    const win = windows.get(sub.sceneId);
    if (!win) throw new RangeError('Subtitle has no matching video scene.');
    delete sub._manualTime;
    win.subs.push(sub);
    count++;
  }
  if (!count) throw new RangeError('No subtitles found for the requested selection.');
  for (const win of windows.values()) fitSubtitles(win.subs, win, true);
  return count;
}

/**
 * Recalculate contiguous startMs/endMs across videoTrack, and re-align voice/subtitles/overlays
 * anchored to each sceneId when clips are trimmed, split, deleted, or reordered.
 * @param {object} timeline
 */
function reflowTimeline(timeline) {
  const video = timeline.tracks?.video || [];
  let cursorMs = 0;
  const sceneWindow = new Map();

  for (const clip of video) {
    const dur = Math.max(400, Math.round(clip.durationMs || (clip.endMs - clip.startMs) || 1200));
    clip.startMs = cursorMs;
    clip.endMs = cursorMs + dur;
    clip.durationMs = dur;

    const existing = sceneWindow.get(clip.sceneId);
    if (!existing) {
      sceneWindow.set(clip.sceneId, { startMs: clip.startMs, endMs: clip.endMs });
    } else {
      existing.startMs = Math.min(existing.startMs, clip.startMs);
      existing.endMs = Math.max(existing.endMs, clip.endMs);
    }
    cursorMs = clip.endMs;
  }

  const activeScenes = new Set(video.map((v) => v.sceneId));

  // Reflow voice track
  if (Array.isArray(timeline.tracks?.voice)) {
    timeline.tracks.voice = timeline.tracks.voice
      .filter((vo) => activeScenes.has(vo.sceneId))
      .map((vo) => {
        const win = sceneWindow.get(vo.sceneId);
        if (!win) return vo;
        return { ...vo, startMs: win.startMs, endMs: win.endMs, durationMs: win.endMs - win.startMs };
      });
  }

  // Reflow overlay track
  if (Array.isArray(timeline.tracks?.overlays)) {
    timeline.tracks.overlays = timeline.tracks.overlays
      .filter((ov) => activeScenes.has(ov.sceneId))
      .map((ov) => {
        const win = sceneWindow.get(ov.sceneId);
        if (!win) return ov;
        const origDur = Math.max(600, (ov.endMs || 0) - (ov.startMs || 0));
        return { ...ov, startMs: win.startMs, endMs: Math.min(win.endMs, win.startMs + origDur) };
      });
  }

  // Reflow subtitles proportionally within their scene window
  if (Array.isArray(timeline.tracks?.subtitles)) {
    const kept = timeline.tracks.subtitles.filter((s) => activeScenes.has(s.sceneId));
    const grouped = new Map();
    for (const sub of kept) {
      if (!grouped.has(sub.sceneId)) grouped.set(sub.sceneId, []);
      grouped.get(sub.sceneId).push(sub);
    }
    const rebuiltSubs = [];
    for (const sceneId of activeScenes) {
      const subs = grouped.get(sceneId) || [];
      const win = sceneWindow.get(sceneId);
      if (!win || subs.length === 0) continue;
      fitSubtitles(subs, win);
      rebuiltSubs.push(...subs);
    }
    timeline.tracks.subtitles = rebuiltSubs;
  }

  // Extend or clamp BGM to new total duration
  if (Array.isArray(timeline.tracks?.bgm)) {
    for (const b of timeline.tracks.bgm) {
      b.startMs = 0;
      b.endMs = cursorMs;
    }
  }

  // Clamp SFX triggers within total duration
  if (Array.isArray(timeline.tracks?.sfx)) {
    timeline.tracks.sfx = timeline.tracks.sfx
      .filter((sx) => !sx.sceneId || activeScenes.has(sx.sceneId))
      .map((sx) => {
        const win = sx.sceneId ? sceneWindow.get(sx.sceneId) : null;
        const startMs = win ? Math.max(0, win.startMs - 80) : Math.min(sx.startMs || 0, Math.max(0, cursorMs - 200));
        return { ...sx, startMs };
      });
  }

  timeline.totalDurationMs = cursorMs;
  timeline.totalDurationSec = Number((cursorMs / 1000).toFixed(3));
}

/**
 * Compute a concise structural diff between two Timeline IR objects.
 * @param {object} before
 * @param {object} after
 */
export function diffTimelines(before, after) {
  const bClips = before?.tracks?.video || [];
  const aClips = after?.tracks?.video || [];
  const bMap = new Map(bClips.map((c) => [c.id, c]));
  const aMap = new Map(aClips.map((c) => [c.id, c]));

  const addedClips = aClips.filter((c) => !bMap.has(c.id)).map((c) => c.id);
  const removedClips = bClips.filter((c) => !aMap.has(c.id)).map((c) => c.id);
  const modifiedClips = [];

  for (const clip of aClips) {
    const prev = bMap.get(clip.id);
    if (!prev) continue;
    const fields = [];
    if (prev.durationMs !== clip.durationMs) fields.push('durationMs');
    if (prev.assetPath !== clip.assetPath) fields.push('assetPath');
    if (prev.motion !== clip.motion) fields.push('motion');
    if (prev.transition !== clip.transition) fields.push('transition');
    if (prev.inMs !== clip.inMs || prev.outMs !== clip.outMs) fields.push('inOutMs');
    if (fields.length > 0) modifiedClips.push({ id: clip.id, fields });
  }

  const bSubs = before?.tracks?.subtitles || [];
  const aSubs = after?.tracks?.subtitles || [];
  const bSubMap = new Map(bSubs.map((s) => [s.id, s]));
  let subtitlesModified = 0;
  for (const s of aSubs) {
    const prev = bSubMap.get(s.id);
    if (!prev || prev.text !== s.text || prev.startMs !== s.startMs || prev.endMs !== s.endMs) {
      subtitlesModified++;
    }
  }

  return {
    baseRevision: before?.revision ?? 1,
    nextRevision: after?.revision ?? 1,
    durationDeltaMs: (after?.totalDurationMs || 0) - (before?.totalDurationMs || 0),
    clipCountBefore: bClips.length,
    clipCountAfter: aClips.length,
    addedClips,
    removedClips,
    modifiedClips,
    subtitlesModified,
    subtitleThemeChanged: before?.subtitleTheme !== after?.subtitleTheme
      ? { from: before?.subtitleTheme, to: after?.subtitleTheme }
      : null,
    bgmChanged: JSON.stringify(before?.tracks?.bgm || []) !== JSON.stringify(after?.tracks?.bgm || [])
  };
}

/**
 * Apply an atomic batch of timeline patch operations in memory with optimistic locking.
 * @param {object} timeline
 * @param {{
 *   expectedRevision?: number,
 *   actor?: string,
 *   reason?: string,
 *   ops: Array<object>
 * }} request
 */
export function applyTimelinePatch(timeline, request) {
  const baseRevision = Number.isInteger(timeline?.revision) ? timeline.revision : 1;
  const patchId = `patch-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const actor = String(request?.actor || 'user');
  const reason = String(request?.reason || 'incremental-edit');

  if (!request || !Array.isArray(request.ops) || request.ops.length === 0) {
    return {
      ok: false,
      error: 'Patch request must contain a non-empty ops array.',
      code: 'INVALID_PATCH',
      receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
    };
  }

  if (request.expectedRevision !== undefined && Number(request.expectedRevision) !== baseRevision) {
    return {
      ok: false,
      error: `Revision conflict: expected revision ${request.expectedRevision}, but current timeline is at revision ${baseRevision}. Re-read timeline.json before patching.`,
      code: 'REVISION_CONFLICT',
      receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
    };
  }

  const next = cloneJson(timeline);
  next.version = next.version || '1.3.0';
  next.revision = baseRevision;

  const findClipIndex = (op) => {
    const clips = next.tracks?.video || [];
    if (op.clipId) return clips.findIndex((c) => c.id === op.clipId);
    if (op.sceneId) return clips.findIndex((c) => c.sceneId === op.sceneId);
    if (Number.isInteger(op.index) && op.index >= 0 && op.index < clips.length) return op.index;
    return -1;
  };

  const timingFailure = (error) => ({
    ok: false, code: 'INVALID_SUBTITLE_TIMING', error: error.message,
    receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
  });
  let needsReflow = false;
  const appliedOps = [];

  for (let i = 0; i < request.ops.length; i++) {
    const op = request.ops[i];
    if (!op || typeof op.op !== 'string') {
      return {
        ok: false,
        error: `Operation at index ${i} is missing a valid "op" string.`,
        code: 'INVALID_OP',
        receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
      };
    }

    switch (op.op) {
      case 'retime-subtitles': {
        try {
          if (needsReflow) reflowTimeline(next);
          needsReflow = false;
          const count = retimeSubtitles(next.tracks, op.sceneId);
          appliedOps.push({ op: op.op, sceneId: op.sceneId, count });
        } catch (error) {
          if (!(error instanceof RangeError)) throw error;
          return timingFailure(error);
        }
        break;
      }
      case 'trim': {
        const idx = findClipIndex(op);
        if (idx === -1) {
          return {
            ok: false,
            error: `trim failed: clip not found (${op.clipId || op.sceneId || op.index}).`,
            code: 'TARGET_NOT_FOUND',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        const clip = next.tracks.video[idx];
        const rejectTrim = (error) => ({
          ok: false, error, code: 'INVALID_OP',
          receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
        });
        const fields = ['inMs', 'outMs', 'durationMs'].filter(key => op[key] !== undefined);
        if (!fields.length) return rejectTrim('trim requires durationMs, inMs, or outMs.');
        for (const key of fields) {
          const raw = op[key];
          const value = typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
          if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value))) {
            return rejectTrim(`trim requires a valid non-negative millisecond value for ${key}.`);
          }
        }

        const start = Math.round(op.inMs ?? clip.inMs ?? 0);
        const end = Math.round(op.outMs ?? clip.outMs);
        if (op.outMs !== undefined && end <= start) return rejectTrim('trim requires outMs after inMs.');
        if (op.durationMs !== undefined && Math.round(op.durationMs) <= 0) {
          return rejectTrim('trim requires a positive durationMs.');
        }
        // Moving only the in-point must preserve the existing out-point.
        if (op.durationMs === undefined && op.outMs === undefined && end - start < 400) {
          return rejectTrim('trim must leave at least 400ms before the current out-point.');
        }
        const duration = Math.max(400, Math.round(op.durationMs ?? (end - start)));
        if (!Number.isSafeInteger(start + duration)) return rejectTrim('trim source range is invalid.');
        clip.inMs = start;
        clip.outMs = start + duration;
        clip.durationMs = duration;
        needsReflow = true;
        appliedOps.push({ op: 'trim', clipId: clip.id, durationMs: clip.durationMs });
        break;
      }

      case 'split': {
        const idx = findClipIndex(op);
        if (idx === -1) {
          return {
            ok: false,
            error: `split failed: clip not found (${op.clipId || op.sceneId || op.index}).`,
            code: 'TARGET_NOT_FOUND',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        const clip = next.tracks.video[idx];
        const rawAt = Number(op.atMs);
        const relOffset = op.relative === false ? rawAt - clip.startMs : rawAt;
        if (!Number.isFinite(relOffset) || relOffset < 400 || clip.durationMs - relOffset < 400) {
          return {
            ok: false,
            error: `split failed: split point (${op.atMs}ms) must leave at least 400ms on both halves of clip ${clip.id} (${clip.durationMs}ms).`,
            code: 'INVALID_SPLIT_POINT',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        const firstDur = Math.round(relOffset);
        const secondDur = clip.durationMs - firstDur;
        const secondClip = cloneJson(clip);
        secondClip.id = `${clip.id}-b${next.tracks.video.length + 1}`;
        secondClip.inMs = (clip.inMs || 0) + firstDur;
        secondClip.outMs = secondClip.inMs + secondDur;
        secondClip.durationMs = secondDur;
        if (op.secondMotion) secondClip.motion = String(op.secondMotion);
        if (op.secondTransition) secondClip.transition = String(op.secondTransition);

        clip.durationMs = firstDur;
        clip.outMs = (clip.inMs || 0) + firstDur;

        next.tracks.video.splice(idx + 1, 0, secondClip);
        needsReflow = true;
        appliedOps.push({ op: 'split', clipId: clip.id, createdClipId: secondClip.id, atMs: firstDur });
        break;
      }

      case 'delete-clip': {
        const idx = findClipIndex(op);
        if (idx === -1) {
          return {
            ok: false,
            error: `delete-clip failed: clip not found (${op.clipId || op.sceneId || op.index}).`,
            code: 'TARGET_NOT_FOUND',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        if (next.tracks.video.length <= 1) {
          return {
            ok: false,
            error: 'delete-clip rejected: timeline must retain at least 1 video clip.',
            code: 'LAST_CLIP_PROTECTED',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        const [removed] = next.tracks.video.splice(idx, 1);
        needsReflow = true;
        appliedOps.push({ op: 'delete-clip', clipId: removed.id });
        break;
      }

      case 'reorder-clips': {
        if (!Array.isArray(op.clipIds) || op.clipIds.length !== next.tracks.video.length) {
          return {
            ok: false,
            error: 'reorder-clips requires clipIds array containing every clip ID exactly once.',
            code: 'INVALID_OP',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        const byId = new Map(next.tracks.video.map((c) => [c.id, c]));
        const reordered = [];
        for (const id of op.clipIds) {
          if (!byId.has(id)) {
            return {
              ok: false,
              error: `reorder-clips failed: unknown clipId "${id}".`,
              code: 'TARGET_NOT_FOUND',
              receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
            };
          }
          reordered.push(byId.get(id));
          byId.delete(id);
        }
        next.tracks.video = reordered;
        needsReflow = true;
        appliedOps.push({ op: 'reorder-clips', order: op.clipIds });
        break;
      }

      case 'swap-asset': {
        const idx = findClipIndex(op);
        if (idx === -1) {
          return {
            ok: false,
            error: `swap-asset failed: clip not found (${op.clipId || op.sceneId || op.index}).`,
            code: 'TARGET_NOT_FOUND',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        const clip = next.tracks.video[idx];
        if (op.assetPath !== undefined) {
          clip.assetPath = op.assetPath ? String(op.assetPath) : null;
          clip.relativePath = op.relativePath ? String(op.relativePath) : (clip.assetPath ? path.basename(clip.assetPath) : null);
          clip.sourceType = op.sourceType || (clip.assetPath ? (/\.(png|jpe?g|webp)$/i.test(clip.assetPath) ? 'image' : 'video') : 'kinetic-card');
        }
        if (op.category) clip.category = String(op.category);
        if (op.motion) clip.motion = String(op.motion);
        if (op.transition) clip.transition = String(op.transition);
        if (op.cardHeadline) clip.cardHeadline = String(op.cardHeadline);
        appliedOps.push({ op: 'swap-asset', clipId: clip.id, assetPath: clip.assetPath, motion: clip.motion, transition: clip.transition });
        break;
      }

      case 'update-subtitle': {
        const subs = next.tracks?.subtitles || [];
        let sIdx = -1;
        if (op.subtitleId) sIdx = subs.findIndex((s) => s.id === op.subtitleId);
        else if (Number.isInteger(op.index) && op.index >= 0 && op.index < subs.length) sIdx = op.index;

        if (sIdx === -1) {
          return {
            ok: false,
            error: `update-subtitle failed: subtitle not found (${op.subtitleId || op.index}).`,
            code: 'TARGET_NOT_FOUND',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        const sub = subs[sIdx];
        if (op.text !== undefined) sub.text = String(op.text);
        if (Array.isArray(op.highlightWords)) sub.highlightWords = op.highlightWords.map(String);
        if (op.startMs !== undefined) {
          sub.startMs = Math.max(0, Math.round(Number(op.startMs)));
          sub._manualTime = true;
        }
        if (op.endMs !== undefined) {
          sub.endMs = Math.max(sub.startMs + 250, Math.round(Number(op.endMs)));
          sub._manualTime = true;
        }
        appliedOps.push({ op: 'update-subtitle', subtitleId: sub.id, text: sub.text });
        break;
      }

      case 'set-bgm': {
        if (!Array.isArray(next.tracks.bgm)) next.tracks.bgm = [];
        if (next.tracks.bgm.length === 0 && op.assetPath) {
          next.tracks.bgm.push({
            id: 'bgm-1',
            assetId: 'bgm-patched',
            assetPath: String(op.assetPath),
            relativePath: path.basename(String(op.assetPath)),
            startMs: 0,
            endMs: next.totalDurationMs || 0,
            volumeDb: op.volumeDb !== undefined ? Number(op.volumeDb) : -18,
            ducking: op.ducking !== undefined ? Boolean(op.ducking) : true,
            loop: true
          });
        } else if (next.tracks.bgm.length > 0) {
          const b = next.tracks.bgm[0];
          if (op.assetPath !== undefined) {
            b.assetPath = String(op.assetPath);
            b.relativePath = path.basename(String(op.assetPath));
          }
          if (op.volumeDb !== undefined) b.volumeDb = Math.max(-48, Math.min(0, Number(op.volumeDb)));
          if (op.ducking !== undefined) b.ducking = Boolean(op.ducking);
          if (op.loop !== undefined) b.loop = Boolean(op.loop);
        }
        appliedOps.push({ op: 'set-bgm', bgmCount: next.tracks.bgm.length });
        break;
      }

      case 'set-theme': {
        const themeId = String(op.theme || op.subtitleTheme || '');
        if (!SUBTITLE_THEMES[themeId]) {
          return {
            ok: false,
            error: `set-theme failed: unknown subtitle theme "${themeId}". Valid: ${Object.keys(SUBTITLE_THEMES).join(', ')}.`,
            code: 'INVALID_THEME',
            receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
          };
        }
        next.subtitleTheme = themeId;
        appliedOps.push({ op: 'set-theme', subtitleTheme: themeId });
        break;
      }

      default:
        return {
          ok: false,
          error: `Unsupported patch operation "${op.op}".`,
          code: 'UNSUPPORTED_OP',
          receipt: { patchId, ok: false, baseRevision, nextRevision: baseRevision, actor, reason, appliedAt: new Date().toISOString() }
        };
    }
  }

  if (needsReflow) {
    try {
      reflowTimeline(next);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      return timingFailure(error);
    }
  }

  // Strip internal transient flags from subtitles
  for (const s of next.tracks?.subtitles || []) {
    delete s._manualTime;
  }

  next.revision = baseRevision + 1;
  next.lastPatchId = patchId;
  next.updatedAt = new Date().toISOString();

  const diff = diffTimelines(timeline, next);
  const receipt = {
    patchId,
    ok: true,
    baseRevision,
    nextRevision: next.revision,
    actor,
    reason,
    appliedAt: next.updatedAt,
    appliedOps,
    diff
  };

  return { ok: true, timeline: next, receipt, diff };
}

/**
 * Re-export all derived artifacts (SRT, ASS, FFmpeg scripts, CapCut draft, FCPXML, Premiere XML)
 * inside an existing project output directory after timeline.json changes.
 * @param {string} projectDir
 * @param {object} timeline
 */
export async function resyncProjectExports(projectDir, timeline) {
  const absDir = path.resolve(projectDir);
  const timelinePath = path.join(absDir, 'timeline.json');
  const srtPath = path.join(absDir, 'subtitles.srt');
  const assPath = path.join(absDir, 'subtitles.ass');
  const mp4Path = path.join(absDir, 'output.mp4');
  const shPath = path.join(absDir, 'render.sh');
  const ps1Path = path.join(absDir, 'render.ps1');
  const capcutDir = path.join(absDir, 'capcut-draft');

  const srt = generateSrt(timeline);
  const ass = generateAss(timeline);
  const ffmpegPlan = compileFfmpegPlan(timeline, { outputPath: mp4Path, assPath });

  await Promise.all([
    fs.writeFile(timelinePath, JSON.stringify(timeline, null, 2), 'utf8'),
    fs.writeFile(srtPath, srt, 'utf8'),
    fs.writeFile(assPath, ass, 'utf8'),
    fs.writeFile(shPath, ffmpegPlan.bashScript, 'utf8'),
    fs.writeFile(ps1Path, ffmpegPlan.powershellScript, 'utf8'),
    writeCapCutDraft(timeline, capcutDir),
    writeNleProjectFiles(timeline, absDir)
  ]);

  return {
    outputDir: absDir,
    updatedFiles: [
      'timeline.json',
      'subtitles.srt',
      'subtitles.ass',
      'render.ps1',
      'render.sh',
      'timeline.fcpxml',
      'premiere-project.xml',
      'capcut-draft/draft_content.json',
      'capcut-draft/draft_meta_info.json'
    ]
  };
}

/**
 * Apply a patch directly to a ClipForge output directory, recording a rollback snapshot
 * and atomically updating all NLE export files.
 * @param {string} projectDir
 * @param {object} request
 * @param {{dryRun?: boolean}} [options] Preview the proposed timeline without writing any files.
 */
export async function applyProjectPatch(projectDir, request, { dryRun = false } = {}) {
  const absDir = path.resolve(projectDir);
  const timelinePath = path.join(absDir, 'timeline.json');
  const raw = await fs.readFile(timelinePath, 'utf8');
  const currentTimeline = JSON.parse(raw);

  const result = applyTimelinePatch(currentTimeline, request);
  if (dryRun) {
    return { ...result, projectDir: absDir, dryRun: true, syncedFiles: [] };
  }
  if (!result.ok) {
    return { ...result, projectDir: absDir };
  }

  const histDir = path.join(absDir, HISTORY_DIR_NAME, HISTORY_SUBDIR);
  await fs.mkdir(histDir, { recursive: true });

  const baseRev = result.receipt.baseRevision;
  const snapFile = `rev-${String(baseRev).padStart(4, '0')}.snapshot.json`;
  await fs.writeFile(path.join(histDir, snapFile), JSON.stringify(currentTimeline, null, 2), 'utf8');

  const logPath = path.join(absDir, HISTORY_DIR_NAME, 'journal.jsonl');
  const logEntry = {
    ...result.receipt,
    snapshotFile: snapFile
  };
  await fs.appendFile(logPath, JSON.stringify(logEntry) + '\n', 'utf8');

  const synced = await resyncProjectExports(absDir, result.timeline);
  return {
    ...result,
    projectDir: absDir,
    snapshotFile: snapFile,
    syncedFiles: synced.updatedFiles
  };
}

/**
 * List the recorded patch revision history for a ClipForge project directory.
 * @param {string} projectDir
 */
export async function listProjectHistory(projectDir) {
  const absDir = path.resolve(projectDir);
  const logPath = path.join(absDir, HISTORY_DIR_NAME, 'journal.jsonl');
  try {
    const raw = await fs.readFile(logPath, 'utf8');
    const entries = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    return { projectDir: absDir, count: entries.length, entries };
  } catch {
    return { projectDir: absDir, count: 0, entries: [] };
  }
}

/**
 * Roll back the last N patches on a ClipForge project directory and resync all NLE exports.
 * @param {string} projectDir
 * @param {number} [steps=1]
 * @param {{dryRun?: boolean}} [options]
 */
export async function undoProjectPatch(projectDir, steps = 1, { dryRun = false } = {}) {
  const absDir = path.resolve(projectDir);
  const history = await listProjectHistory(absDir);
  if (history.count === 0) {
    return { ok: false, error: 'No patch history found to undo.', code: 'EMPTY_HISTORY', projectDir: absDir };
  }

  if (!Number.isSafeInteger(steps) || steps < 1 || steps > history.count) {
    return { ok: false, projectDir: absDir, code: 'INVALID_STEPS',
      error: `Undo requires a whole number of steps between 1 and ${history.count}.` };
  }

  const selected = history.entries.slice(-steps);
  const latest = selected.at(-1);
  const targetEntry = selected[0];
  const current = JSON.parse(await fs.readFile(path.join(absDir, 'timeline.json'), 'utf8'));
  const conflict = { ok: false, projectDir: absDir, code: 'HISTORY_CONFLICT',
    error: 'Timeline and patch history do not match. Check the project directory before undoing.' };
  if (!latest.patchId || current.lastPatchId !== latest.patchId || current.revision !== latest.nextRevision ||
      selected.some((entry, i) => entry.nextRevision !== entry.baseRevision + 1 ||
        (i > 0 && entry.baseRevision !== selected[i - 1].nextRevision))) {
    return conflict;
  }

  const snapPath = path.join(absDir, HISTORY_DIR_NAME, HISTORY_SUBDIR, targetEntry.snapshotFile);
  const restoredTimeline = JSON.parse(await fs.readFile(snapPath, 'utf8'));
  const targetRevision = restoredTimeline.revision ?? 1;
  const previous = history.entries[history.count - steps - 1];
  if (targetRevision !== targetEntry.baseRevision ||
      (previous && (previous.nextRevision !== targetRevision || previous.patchId !== restoredTimeline.lastPatchId))) {
    return conflict;
  }

  if (dryRun) {
    return {
      ok: true, projectDir: absDir, dryRun: true, rolledBackSteps: 0,
      currentRevision: current.revision, targetRevision,
      patchIds: selected.map(entry => entry.patchId)
    };
  }

  const synced = await resyncProjectExports(absDir, restoredTimeline);
  const remaining = history.entries.slice(0, history.count - steps);
  const logPath = path.join(absDir, HISTORY_DIR_NAME, 'journal.jsonl');
  await fs.writeFile(
    logPath,
    remaining.map((e) => JSON.stringify(e)).join('\n') + (remaining.length ? '\n' : ''),
    'utf8'
  );

  return {
    ok: true,
    projectDir: absDir,
    rolledBackSteps: steps,
    restoredRevision: restoredTimeline.revision ?? 1,
    timeline: restoredTimeline,
    syncedFiles: synced.updatedFiles
  };
}
