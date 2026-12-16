/**
 * Millisecond-Precision Multi-Track Timeline IR Builder (v0.3)
 * Produces a deterministic multi-track timeline (video, voice, bgm, sfx, subtitles, overlays)
 * with subject/shot-size metadata that feeds FFmpeg, ASS/SRT, CapCut, FCPXML, Premiere XML, and Web Studio.
 */

import { getAspectPreset } from '../director/templates.mjs';
import { matchAssetsToStoryboard } from './matcher.mjs';
import { snapMsToNearestBeat } from '../ingest/beat-detector.mjs';

/**
 * Split a scene's spoken narration into punchy, short-form subtitle chunks (1.2s - 2.8s each).
 * @param {string} narration
 * @param {'zh' | 'en'} lang
 * @returns {string[]}
 */
export function chunkNarrationForSubtitles(narration, lang = 'zh') {
  const clean = String(narration || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const maxChars = lang === 'zh' ? 14 : 36;
  if (clean.length <= maxChars) return [clean];

  const rawClauses = clean
    .split(/(?<=[，。！？；、,.!?;：:])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  let buffer = '';

  for (const clause of rawClauses) {
    if (!buffer) {
      buffer = clause;
    } else if ((buffer + (lang === 'en' ? ' ' : '') + clause).length <= maxChars) {
      buffer += (lang === 'en' ? ' ' : '') + clause;
    } else {
      chunks.push(buffer);
      buffer = clause;
    }

    while (buffer.length > maxChars + 4) {
      if (lang === 'en') {
        const cutAt = buffer.lastIndexOf(' ', maxChars);
        const idx = cutAt > 8 ? cutAt : maxChars;
        chunks.push(buffer.slice(0, idx).trim());
        buffer = buffer.slice(idx).trim();
      } else {
        chunks.push(buffer.slice(0, maxChars));
        buffer = buffer.slice(maxChars);
      }
    }
  }

  if (buffer) chunks.push(buffer);
  return chunks.filter(Boolean);
}

/**
 * Build a full multi-track Timeline IR from a storyboard and optional media index.
 * Supports optional BGM beat-onset snapping (`options.beatAnalysis`) so cut points land cleanly on beats.
 * @param {object} storyboard
 * @param {object | null} [mediaIndex]
 * @param {{ aspect?: string, subtitleTheme?: string, bgmVolumeDb?: number, beatAnalysis?: { bpm: number, beatsMs: number[], mode?: string } | null }} [options]
 */
export function buildTimeline(storyboard, mediaIndex = null, options = {}) {
  const aspectPreset = getAspectPreset(options.aspect || '9:16');
  const matchResult = matchAssetsToStoryboard(storyboard, mediaIndex, { aspect: aspectPreset.id });
  const assignmentByScene = new Map(matchResult.assignments.map((a) => [a.sceneId, a]));

  const videoTrack = [];
  const subtitleTrack = [];
  const overlayTrack = [];
  const voiceTrack = [];
  const sfxTrack = [];

  let cursorMs = 0;
  const sfxPool = matchResult.sfxAssets || [];
  const beatAnalysis = options.beatAnalysis || null;
  const beatsMs = Array.isArray(beatAnalysis?.beatsMs) ? beatAnalysis.beatsMs : [];
  let snappedCuts = 0;

  for (let sIdx = 0; sIdx < (storyboard.scenes || []).length; sIdx++) {
    const scene = storyboard.scenes[sIdx];
    const baseDurationMs = Math.max(1200, Math.round((scene.estimatedDurationSec || 3.5) * 1000));
    const startMs = cursorMs;
    let endMs = startMs + baseDurationMs;
    let beatSnapped = false;

    if (beatsMs.length > 0) {
      const snap = snapMsToNearestBeat(endMs, beatsMs, 420);
      if (snap.beatMatched && snap.snappedMs - startMs >= 1200) {
        endMs = snap.snappedMs;
        beatSnapped = true;
        snappedCuts++;
      }
    }

    const durationMs = Math.max(1200, endMs - startMs);
    const assigned = assignmentByScene.get(scene.id);

    videoTrack.push({
      id: `v-${scene.index}`,
      sceneId: scene.id,
      role: scene.role,
      beatLabel: scene.beatLabel,
      startMs,
      endMs,
      durationMs,
      beatSnapped,
      sourceType: assigned?.sourceType || 'kinetic-card',
      category: assigned?.category || 'graphic-card',
      subjectProfile: assigned?.subjectProfile || null,
      assetId: assigned?.assetId || null,
      assetPath: assigned?.assetPath || null,
      relativePath: assigned?.relativePath || null,
      inMs: Math.round((assigned?.inSec || 0) * 1000),
      outMs: Math.round((assigned?.outSec || scene.estimatedDurationSec || 3.5) * 1000),
      motion: scene.motion || 'zoom-in',
      transition: scene.transition || 'cut',
      palette: assigned?.palette || { bg: '#0B1020', accent: '#FFB800', secondary: '#38BDF8' },
      cardHeadline: assigned?.cardHeadline || scene.beatLabel,
      visualPrompt: scene.visualPrompt
    });

    // Attach transition SFX on high-impact cuts when SFX assets exist
    if (sfxPool.length > 0 && (sIdx === 0 || scene.transition === 'flash' || scene.transition === 'slide-left')) {
      const sfxAsset = sfxPool[sfxTrack.length % sfxPool.length];
      sfxTrack.push({
        id: `sfx-${sfxTrack.length + 1}`,
        sceneId: scene.id,
        assetId: sfxAsset.id,
        assetPath: sfxAsset.path,
        relativePath: sfxAsset.relativePath,
        startMs: Math.max(0, startMs - (sIdx > 0 ? 120 : 0)),
        durationMs: Math.min(1800, Math.round((sfxAsset.duration || 0.8) * 1000)),
        volumeDb: -8,
        trigger: sIdx === 0 ? 'hook-impact' : scene.transition
      });
    }

    if (scene.overlayTitle) {
      overlayTrack.push({
        id: `ov-${scene.index}`,
        sceneId: scene.id,
        text: scene.overlayTitle,
        startMs,
        endMs: Math.min(endMs, startMs + 3200),
        position: 'top-safe'
      });
    }

    voiceTrack.push({
      id: `vo-${scene.index}`,
      sceneId: scene.id,
      startMs,
      endMs,
      durationMs,
      text: scene.narration,
      audioPath: scene.audioPath || null
    });

    const subChunks = chunkNarrationForSubtitles(scene.narration, storyboard.language || 'zh');
    const totalWeight = subChunks.reduce((acc, c) => acc + Math.max(c.length, 3), 0) || 1;
    let subCursor = startMs;

    for (let i = 0; i < subChunks.length; i++) {
      const text = subChunks[i];
      const weight = Math.max(text.length, 3);
      const cueDur = i === subChunks.length - 1
        ? endMs - subCursor
        : Math.max(600, Math.round((weight / totalWeight) * durationMs));
      const cueEnd = Math.min(endMs, subCursor + cueDur);

      subtitleTrack.push({
        id: `sub-${subtitleTrack.length + 1}`,
        sceneId: scene.id,
        startMs: subCursor,
        endMs: Math.max(subCursor + 400, cueEnd),
        text,
        highlightWords: (scene.highlightWords || []).filter((w) =>
          text.toLowerCase().includes(String(w).toLowerCase())
        )
      });

      subCursor = cueEnd;
    }

    cursorMs = endMs;
  }

  const bgmTrack = matchResult.bgmAsset
    ? [
        {
          id: 'bgm-1',
          assetId: matchResult.bgmAsset.id,
          assetPath: matchResult.bgmAsset.path,
          relativePath: matchResult.bgmAsset.relativePath,
          startMs: 0,
          endMs: cursorMs,
          volumeDb: options.bgmVolumeDb ?? -18,
          ducking: true,
          loop: true
        }
      ]
    : [];

  return {
    version: '1.3.0',
    revision: 1,
    generator: 'ClipForge/0.5.0',
    projectTitle: storyboard.title,
    language: storyboard.language || 'zh',
    templateId: storyboard.templateId,
    aspect: aspectPreset,
    subtitleTheme: options.subtitleTheme || 'cyber-gold',
    totalDurationMs: cursorMs,
    totalDurationSec: Number((cursorMs / 1000).toFixed(3)),
    viralScore: storyboard.viralScore,
    titles: storyboard.titles,
    beatSync: beatAnalysis
      ? {
          enabled: true,
          bpm: beatAnalysis.bpm,
          mode: beatAnalysis.mode || 'grid',
          snappedCuts,
          beatsMs: beatsMs.filter((b) => b <= cursorMs).slice(0, 240)
        }
      : { enabled: false, bpm: null, mode: null, snappedCuts: 0, beatsMs: [] },
    tracks: {
      video: videoTrack,
      voice: voiceTrack,
      bgm: bgmTrack,
      sfx: sfxTrack,
      subtitles: subtitleTrack,
      overlays: overlayTrack
    },
    matchSummary: matchResult.stats
  };
}
