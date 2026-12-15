/**
 * Millisecond-Precision Multi-Track Timeline IR Builder
 * Produces a deterministic timeline (video, audio, subtitle, overlay tracks)
 * that feeds FFmpeg compiler, ASS/SRT subtitle engine, CapCut exporter, and Web Studio.
 */

import { getAspectPreset } from '../director/templates.mjs';
import { matchAssetsToStoryboard } from './matcher.mjs';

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

  // Split by natural punctuation first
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

    // Further wrap any single ultra-long clause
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
 * @param {object} storyboard
 * @param {object | null} [mediaIndex]
 * @param {{ aspect?: string, subtitleTheme?: string, bgmVolumeDb?: number }} [options]
 */
export function buildTimeline(storyboard, mediaIndex = null, options = {}) {
  const aspectPreset = getAspectPreset(options.aspect || '9:16');
  const matchResult = matchAssetsToStoryboard(storyboard, mediaIndex, { aspect: aspectPreset.id });
  const assignmentByScene = new Map(matchResult.assignments.map((a) => [a.sceneId, a]));

  const videoTrack = [];
  const subtitleTrack = [];
  const overlayTrack = [];
  const voiceTrack = [];

  let cursorMs = 0;

  for (const scene of storyboard.scenes || []) {
    const durationMs = Math.max(1200, Math.round((scene.estimatedDurationSec || 3.5) * 1000));
    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    const assigned = assignmentByScene.get(scene.id);

    videoTrack.push({
      id: `v-${scene.index}`,
      sceneId: scene.id,
      role: scene.role,
      beatLabel: scene.beatLabel,
      startMs,
      endMs,
      durationMs,
      sourceType: assigned?.sourceType || 'kinetic-card',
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

    // Distribute subtitle cues proportionally by character length across the scene window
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
    version: '1.0.0',
    generator: 'ClipForge/0.1.0',
    projectTitle: storyboard.title,
    language: storyboard.language || 'zh',
    templateId: storyboard.templateId,
    aspect: aspectPreset,
    subtitleTheme: options.subtitleTheme || 'cyber-gold',
    totalDurationMs: cursorMs,
    totalDurationSec: Number((cursorMs / 1000).toFixed(3)),
    viralScore: storyboard.viralScore,
    titles: storyboard.titles,
    tracks: {
      video: videoTrack,
      voice: voiceTrack,
      bgm: bgmTrack,
      subtitles: subtitleTrack,
      overlays: overlayTrack
    },
    matchSummary: matchResult.stats
  };
}
