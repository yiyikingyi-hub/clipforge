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
function scoreAssetForScene({ asset, assetTags, fileLower, longestClean }, scene, sceneTerms, preferredOrient, usageCount, prevClipMeta) {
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
  if (asset.kind === 'video' && longestClean >= scene.estimatedDurationSec) {
    score += 8;
  }

  // Diversity penalty to prevent repetitive consecutive shots
  const used = usageCount.get(asset.id) || 0;
  score -= used * 28;

  return score;
}

// Sort and merge detected blackouts once per asset, even across repeated scenes.
function cleanRanges(asset, totalDur) {
  const black = (asset.visualEvents?.blackFrames || [])
    .filter((b) => b.endSec > b.startSec && b.endSec > 0 && b.startSec < totalDur)
    .sort((a, b) => a.startSec - b.startSec);
  const ranges = [];
  let cursor = 0;
  for (const b of black) {
    if (b.startSec > cursor) ranges.push([cursor, b.startSec]);
    cursor = Math.max(cursor, b.endSec);
  }
  if (cursor < totalDur) ranges.push([cursor, totalDur]);
  return ranges;
}

/**
 * Pick precision in/out slice timestamps for a video asset, avoiding detected black frames.
 */
function computeClipWindow(asset, scene, useIndex, preparedRanges) {
  const targetDur = Number(scene.estimatedDurationSec || 4.0);
  if (asset.kind !== 'video') {
    return { inSec: 0, outSec: targetDur };
  }

  const totalDur = asset.duration > 0 ? asset.duration : targetDur;
  const ranges = preparedRanges ?? cleanRanges(asset, totalDur);
  if (!ranges.length) return { inSec: 0, outSec: Math.min(totalDur, targetDur) };

  const windowAt = (start, end) => ({
    inSec: Number(start.toFixed(3)),
    outSec: Number(Math.min(end, start + targetDur).toFixed(3))
  });
  const segments = asset.activeSegments || [];
  const cuts = asset.visualEvents?.sceneCutsSec || [];
  const speech = segments.length ? segments[useIndex % segments.length] : null;
  const preferred = [
    scene.sourceRef?.startSec,
    speech && speech.endSec - speech.startSec >= targetDur ? speech.startSec : null,
    cuts.length ? cuts[useIndex % cuts.length] : null
  ];
  // Keep the original timestamp, speech or cut when the full shot fits.
  for (const start of preferred) {
    if (!Number.isFinite(start)) continue;
    const fit = ranges.find(([lo, hi]) => lo <= start && start + targetDur <= hi);
    if (fit) return windowAt(start, fit[1]);
  }

  const usable = ranges.filter(([lo, hi]) => hi - lo >= targetDur);
  if (!usable.length) {
    // The renderer holds the last clean frame for the remaining scene duration.
    const [lo, hi] = ranges.reduce((a, b) => b[1] - b[0] > a[1] - a[0] ? b : a);
    return windowAt(lo, hi);
  }
  const [lo, hi] = usable[useIndex % usable.length];
  const span = hi - lo - targetDur;
  const offset = Math.floor(useIndex / usable.length) * targetDur;
  return windowAt(lo + Math.min(span, offset % (span + 0.01)), hi);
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

  const candidates = allAssets
    .filter((asset) => asset.role === 'visual')
    .map((asset) => {
      const ranges = asset.kind === 'video' && asset.duration > 0
        ? cleanRanges(asset, asset.duration) : null;
      return {
        asset, ranges,
        longestClean: ranges?.reduce((max, [lo, hi]) => Math.max(max, hi - lo), 0),
        assetTags: (asset.tags || []).map((tag) => tag.toLowerCase()),
        fileLower: (asset.relativePath || asset.filename || '').toLowerCase()
      };
    });
  // Preserve the original bounded fallback when every source is black.
  const usable = candidates.filter((candidate) => candidate.ranges?.length !== 0);
  const visualAssets = usable.length ? usable : candidates;
  const bgmAsset = allAssets.find((a) => a.role === 'bgm') || null;
  const voiceoverAsset = allAssets.find((a) => a.role === 'voiceover') || null;
  const sfxAssets = allAssets.filter((a) => a.role === 'sfx');

  const usageCount = new Map();
  const assignments = [];
  let prevMeta = null;

  for (const scene of storyboard.scenes || []) {
    if (visualAssets.length > 0) {
      const sceneTerms = getSceneTerms(scene);
      let selected;
      let bestScore = -Infinity;
      for (const candidate of visualAssets) {
        const score = scoreAssetForScene(candidate, scene, sceneTerms, preferredOrient, usageCount, prevMeta);
        // Keep the first match on ties, just like the previous stable sort.
        if (score > bestScore) {
          selected = candidate;
          bestScore = score;
        }
      }

      const winner = selected.asset;
      const useIdx = usageCount.get(winner.id) || 0;
      usageCount.set(winner.id, useIdx + 1);
      const window = computeClipWindow(winner, scene, useIdx, selected.ranges);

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