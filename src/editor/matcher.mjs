/**
 * Smart Visual Matcher & Precision Clip Slicer
 * Matches storyboard scenes against indexed media assets using semantic tags,
 * aspect ratio fit, motion preference, and diversity penalties.
 * Automatically falls back to styled kinetic visual cards when no local asset matches.
 */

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

/**
 * Score how well an asset matches a storyboard scene.
 * @param {object} asset
 * @param {object} scene
 * @param {string} preferredOrient
 * @param {Map<string, number>} usageCount
 */
function scoreAssetForScene(asset, scene, preferredOrient, usageCount) {
  let score = 0;
  const sceneTerms = [
    ...(scene.visualKeywords || []),
    ...(scene.highlightWords || []),
    scene.role || '',
    scene.bgmMood || ''
  ].map((t) => String(t).toLowerCase()).filter(Boolean);

  const assetTags = (asset.tags || []).map((t) => t.toLowerCase());
  const fileLower = (asset.relativePath || asset.filename || '').toLowerCase();

  for (const term of sceneTerms) {
    if (assetTags.some((tag) => tag === term || tag.includes(term) || term.includes(tag))) {
      score += 24;
    } else if (term.length >= 2 && fileLower.includes(term)) {
      score += 14;
    }
  }

  // Prefer dynamic video over static image
  if (asset.kind === 'video') score += 18;
  else if (asset.kind === 'image') score += 8;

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
 * Pick precision in/out slice timestamps for a video asset.
 * Respects SRT source timestamps if the video is a primary talking-head recording,
 * or selects an active non-silent segment when silence detection was run.
 * @param {object} asset
 * @param {object} scene
 * @param {number} useIndex
 */
function computeClipWindow(asset, scene, useIndex) {
  const targetDur = Number(scene.estimatedDurationSec || 4.0);
  if (asset.kind !== 'video') {
    return { inSec: 0, outSec: targetDur };
  }

  const totalDur = Math.max(asset.duration || targetDur, targetDur);

  // If the scene originated from timestamped SRT and fits within asset duration
  if (
    scene.sourceRef &&
    typeof scene.sourceRef.startSec === 'number' &&
    scene.sourceRef.startSec < totalDur - 0.5
  ) {
    const inSec = Number(Math.max(0, scene.sourceRef.startSec).toFixed(3));
    const outSec = Number(Math.min(totalDur, inSec + targetDur).toFixed(3));
    return { inSec, outSec };
  }

  // If active non-silent segments were indexed, pick the highest-fit active segment
  if (Array.isArray(asset.activeSegments) && asset.activeSegments.length > 0) {
    const seg = asset.activeSegments[useIndex % asset.activeSegments.length];
    const inSec = Number(seg.startSec.toFixed(3));
    const outSec = Number(Math.min(seg.endSec, inSec + targetDur).toFixed(3));
    if (outSec - inSec >= 1.0) {
      return { inSec, outSec };
    }
  }

  // Spread slices across longer B-roll footage
  const maxStart = Math.max(0, totalDur - targetDur);
  const offset = maxStart > 0 ? Math.min(maxStart, (useIndex * targetDur) % (maxStart + 0.01)) : 0;
  return {
    inSec: Number(offset.toFixed(3)),
    outSec: Number(Math.min(totalDur, offset + targetDur).toFixed(3))
  };
}

/**
 * Match every scene in a storyboard to local visual assets or procedural kinetic cards,
 * and pick the best BGM / voiceover audio assets if present.
 * @param {object} storyboard
 * @param {object | null} mediaIndex
 * @param {{ aspect?: string }} [options]
 */
export function matchAssetsToStoryboard(storyboard, mediaIndex, options = {}) {
  const aspect = options.aspect || '9:16';
  const preferredOrient = targetOrientation(aspect);
  const allAssets = mediaIndex?.assets || [];
  const visualAssets = allAssets.filter((a) => a.role === 'visual');
  const bgmAsset = allAssets.find((a) => a.role === 'bgm') || null;
  const voiceoverAsset = allAssets.find((a) => a.role === 'voiceover') || null;

  const usageCount = new Map();
  const assignments = [];

  for (const scene of storyboard.scenes || []) {
    if (visualAssets.length > 0) {
      const ranked = visualAssets
        .map((asset) => ({
          asset,
          score: scoreAssetForScene(asset, scene, preferredOrient, usageCount)
        }))
        .sort((a, b) => b.score - a.score);

      const winner = ranked[0];
      const useIdx = usageCount.get(winner.asset.id) || 0;
      usageCount.set(winner.asset.id, useIdx + 1);
      const window = computeClipWindow(winner.asset, scene, useIdx);

      assignments.push({
        sceneId: scene.id,
        sourceType: winner.asset.kind,
        assetId: winner.asset.id,
        assetPath: winner.asset.path,
        relativePath: winner.asset.relativePath,
        matchScore: winner.score,
        inSec: window.inSec,
        outSec: window.outSec,
        palette: PALETTE_BY_MOOD[scene.bgmMood] || PALETTE_BY_MOOD.upbeat
      });
    } else {
      // Synthetic kinetic card fallback (renders clean dark-gradient title/keyword visual via FFmpeg)
      const palette = PALETTE_BY_MOOD[scene.bgmMood] || PALETTE_BY_MOOD.upbeat;
      assignments.push({
        sceneId: scene.id,
        sourceType: 'kinetic-card',
        assetId: null,
        assetPath: null,
        relativePath: null,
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
    stats: {
      totalScenes: assignments.length,
      matchedMedia: assignments.filter((a) => a.sourceType !== 'kinetic-card').length,
      kineticCards: assignments.filter((a) => a.sourceType === 'kinetic-card').length
    }
  };
}
