/**
 * Smart Visual Matcher & A/B-Roll Subject-Aware Precision Slicer (v0.3)
 * - Uses subject profiles (talking-head, portrait-closeup, action-broll, screen-demo)
 * - Enforces A-Roll <-> B-Roll visual rhythm alternation (prevents monotonous static shots)
 * - Avoids detected black frames and respects SRT / silence-cut active speech windows
 * - Matches SFX transition audio clips automatically to flash/slide cuts
 */

import { classifyAssetSubject } from '../ingest/subject-analyzer.mjs';

const PALETTE_BY_MOOD = {
  impact: { bg: '#0B1020', accent: '#FFB800', secondary: '#FF4D4F' },
  tension: { bg: '#160B1E', accent: '#FF4D6D', secondary: '#7B2CBF' },
  rising: { bg: '#081C24', accent: '#00E5FF', secondary: '#00B4D8' },
  upbeat: { bg: '#0C1821', accent: '#38BDF8', secondary: '#22C55E' },
  mystery: { bg: '#0F0F1A', accent: '#A855F7', secondary: '#38BDF8' },
  resolve: { bg: '#0B1914', accent: '#10B981', secondary: '#FACC15' }
};

/**
 * Determine preferred orientation from aspect ratio string.
 * @param {string} aspect
 * @returns {'portrait' | 'landscape' | 'square'}
 */
function targetOrientation(aspect) {
  if (aspect === '16:9') return 'landscape';
  if (aspect === '1:1') return 'square';
  return 'portrait';
}

function getSceneTerms(scene) {
  return [
    ...(scene.visualKeywords || []),
    ...(scene.highlightWords || []),
    scene.role || '',
    scene.bgmMood || ''
  ].map((t) => String(t).toLowerCase()).filter(Boolean);
}

/**
 * Score how well a subject-analyzed asset fits a storyboard scene,
 * factoring in A/B-Roll alternation and shot-size progression.
 */
function scoreAssetForScene({ asset, assetTags, fileLower }, scene, sceneTerms, preferredOrient, usageCount, prevClipMeta) {
  let score = 0;
  const profile = asset.subjectProfile || {
    hasPerson: false,
    shotSize: 'medium',
    cameraAngle: 'front',
    energyLevel: 'medium',
    recommendedRoles: []
  };

  for (const term of sceneTerms) {
    if (assetTags.some((tag) => tag === term || tag.includes(term) || term.includes(tag))) {
      score += 22;
    } else if (term.length >= 2 && fileLower.includes(term)) {
      score += 13;
    }
  }

  // Subject & narrative beat synergy
  if ((profile.recommendedRoles || []).includes(scene.role)) {
    score += 26;
  }
  if ((scene.role === 'hook' || scene.role === 'cta') && profile.hasPerson) {
    score += 18;
  }
  if ((scene.role === 'solution' || scene.role === 'proof') && asset.category === 'screen-demo') {
    score += 22;
  }
  if (scene.role === 'pain' && (asset.category === 'action-broll' || asset.category === 'talking-head')) {
    score += 14;
  }

  // A-Roll <-> B-Roll visual rhythm alternation (cinematic pacing)
  if (prevClipMeta) {
    const prevIsARoll = prevClipMeta.category === 'talking-head' || prevClipMeta.category === 'portrait-closeup';
    const currIsARoll = asset.category === 'talking-head' || asset.category === 'portrait-closeup';
    if (prevIsARoll !== currIsARoll) {
      score += 16; // Reward smooth A-Roll <-> B-Roll cutaways
    }
    if (prevClipMeta.shotSize && prevClipMeta.shotSize !== profile.shotSize) {
      score += 8; // Reward shot-size contrast (e.g. closeup -> medium/screen)
    }
  }

  // Prefer dynamic video over static image
  if (asset.kind === 'video') score += 16;
  else if (asset.kind === 'image') score += 7;

  // Orientation alignment bonus
  if (asset.orientation === preferredOrient) score += 14;
  else if (asset.orientation === 'unknown') score += 4;

  // Duration fit bonus for videos
  if (asset.kind === 'video' && asset.duration >= scene.estimatedDurationSec) {
    score += 8;
  }

  // Diversity penalty to prevent repetitive consecutive shots
  const used = usageCount.get(asset.id) || 0;
  score -= used * 28;

  return score;
}

/**
 * Pick precision in/out slice timestamps for a video asset, avoiding detected black frames.
 */
function computeClipWindow(asset, scene, useIndex) {
  const targetDur = Number(scene.estimatedDurationSec || 4.0);
  if (asset.kind !== 'video') {
    return { inSec: 0, outSec: targetDur };
  }

  const totalDur = Math.max(asset.duration || targetDur, targetDur);

  // Skip leading black frame if detected
  let safeFloor = 0;
  const blackFrames = asset.visualEvents?.blackFrames || [];
  if (blackFrames.length > 0 && blackFrames[0].startSec <= 0.15) {
    safeFloor = Math.min(totalDur - 1, blackFrames[0].endSec + 0.05);
  }

  // 1. Respect timestamped SRT segments
  if (
    scene.sourceRef &&
    typeof scene.sourceRef.startSec === 'number' &&
    scene.sourceRef.startSec < totalDur - 0.5
  ) {
    const inSec = Number(Math.max(safeFloor, scene.sourceRef.startSec).toFixed(3));
    const outSec = Number(Math.min(totalDur, inSec + targetDur).toFixed(3));
    return { inSec, outSec };
  }

  // 2. Use active non-silent segments when available
  if (Array.isArray(asset.activeSegments) && asset.activeSegments.length > 0) {
    const seg = asset.activeSegments[useIndex % asset.activeSegments.length];
    const inSec = Number(Math.max(safeFloor, seg.startSec).toFixed(3));
    const outSec = Number(Math.min(seg.endSec, inSec + targetDur).toFixed(3));
    if (outSec - inSec >= 1.0) {
      return { inSec, outSec };
    }
  }

  // 3. Align to detected FFmpeg scene cuts when available
  const cuts = asset.visualEvents?.sceneCutsSec || [];
  if (cuts.length > 0) {
    const cutStart = cuts[useIndex % cuts.length];
    if (cutStart + targetDur <= totalDur) {
      return { inSec: Number(cutStart.toFixed(3)), outSec: Number((cutStart + targetDur).toFixed(3)) };
    }
  }

  // 4. Spread slices across longer B-roll footage
  const maxStart = Math.max(safeFloor, totalDur - targetDur);
  const span = Math.max(0, maxStart - safeFloor);
  const offset = span > 0 ? Math.min(maxStart, safeFloor + ((useIndex * targetDur) % (span + 0.01))) : safeFloor;
  return {
    inSec: Number(offset.toFixed(3)),
    outSec: Number(Math.min(totalDur, offset + targetDur).toFixed(3))
  };
}

/**
 * Match every scene in a storyboard to subject-analyzed visual assets (A/B-Roll aware),
 * plus BGM, voiceover, and SFX transition assets.
 * @param {object} storyboard
 * @param {object | null} mediaIndex
 * @param {{ aspect?: string }} [options]
 */
export function matchAssetsToStoryboard(storyboard, mediaIndex, options = {}) {
  const aspect = options.aspect || '9:16';
  const preferredOrient = targetOrientation(aspect);
  const rawAssets = mediaIndex?.assets || [];
  // Ensure every asset has a subjectProfile even if caller passed raw indexMediaDirectory() output
  const allAssets = rawAssets.map((a) => (a.subjectProfile ? a : classifyAssetSubject(a)));

  const visualAssets = allAssets
    .filter((asset) => asset.role === 'visual')
    .map((asset) => ({
      asset,
      assetTags: (asset.tags || []).map((tag) => tag.toLowerCase()),
      fileLower: (asset.relativePath || asset.filename || '').toLowerCase()
    }));
  const bgmAsset = allAssets.find((a) => a.role === 'bgm') || null;
  const voiceoverAsset = allAssets.find((a) => a.role === 'voiceover') || null;
  const sfxAssets = allAssets.filter((a) => a.role === 'sfx');

  const usageCount = new Map();
  const assignments = [];
  let prevMeta = null;

  for (const scene of storyboard.scenes || []) {
    if (visualAssets.length > 0) {
      const sceneTerms = getSceneTerms(scene);
      let winner;
      let bestScore = -Infinity;
      for (const candidate of visualAssets) {
        const score = scoreAssetForScene(candidate, scene, sceneTerms, preferredOrient, usageCount, prevMeta);
        // Keep the first match on ties, just like the previous stable sort.
        if (score > bestScore) {
          winner = candidate.asset;
          bestScore = score;
        }
      }

      const useIdx = usageCount.get(winner.id) || 0;
      usageCount.set(winner.id, useIdx + 1);
      const window = computeClipWindow(winner, scene, useIdx);

      prevMeta = {
        category: winner.category,
        shotSize: winner.subjectProfile?.shotSize
      };

      assignments.push({
        sceneId: scene.id,
        sourceType: winner.kind,
        assetId: winner.id,
        assetPath: winner.path,
        relativePath: winner.relativePath,
        category: winner.category,
        subjectProfile: winner.subjectProfile,
        matchScore: bestScore,
        inSec: window.inSec,
        outSec: window.outSec,
        palette: PALETTE_BY_MOOD[scene.bgmMood] || PALETTE_BY_MOOD.upbeat
      });
    } else {
      const palette = PALETTE_BY_MOOD[scene.bgmMood] || PALETTE_BY_MOOD.upbeat;
      assignments.push({
        sceneId: scene.id,
        sourceType: 'kinetic-card',
        assetId: null,
        assetPath: null,
        relativePath: null,
        category: 'graphic-card',
        subjectProfile: null,
        matchScore: 0,
        inSec: 0,
        outSec: scene.estimatedDurationSec,
        palette,
        cardHeadline: scene.overlayTitle || scene.highlightWords?.[0] || scene.beatLabel
      });
    }
  }

  return {
    assignments,
    bgmAsset,
    voiceoverAsset,
    sfxAssets,
    stats: {
      totalScenes: assignments.length,
      matchedMedia: assignments.filter((a) => a.sourceType !== 'kinetic-card').length,
      kineticCards: assignments.filter((a) => a.sourceType === 'kinetic-card').length,
      personShots: assignments.filter((a) => a.subjectProfile?.hasPerson).length,
      sfxCount: sfxAssets.length
    }
  };
}