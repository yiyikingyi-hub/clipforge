/**
 * CapCut / Jianying (剪映) Draft Exporter
 * Translates ClipForge Timeline IR into CapCut/Jianying-compatible draft_content.json
 * and draft_meta_info.json (microsecond timebase) so creators can open and fine-tune
 * every shot, subtitle, and audio track visually in Jianying/CapCut.
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Convert milliseconds to CapCut/Jianying microsecond timebase.
 * @param {number} ms
 */
function msToUs(ms) {
  return Math.max(0, Math.round(ms * 1000));
}

/**
 * Create a deterministic or random uppercase UUID suitable for Jianying draft IDs.
 */
function makeId() {
  return crypto.randomUUID().toUpperCase();
}

/**
 * Build CapCut / Jianying draft JSON payloads from a Timeline IR.
 * @param {object} timeline
 */
export function buildCapCutDraft(timeline) {
  const draftId = makeId();
  const nowSec = Math.floor(Date.now() / 1000);
  const width = timeline.aspect?.width || 1080;
  const height = timeline.aspect?.height || 1920;
  const fps = timeline.aspect?.fps || 30;
  const totalUs = msToUs(timeline.totalDurationMs || 0);

  const videoMaterials = [];
  const audioMaterials = [];
  const textMaterials = [];

  const videoSegments = [];
  const audioSegments = [];
  const textSegments = [];

  for (const clip of timeline.tracks?.video || []) {
    const matId = makeId();
    const durationUs = msToUs(clip.durationMs);
    const inUs = msToUs(clip.inMs || 0);

    videoMaterials.push({
      id: matId,
      type: clip.sourceType === 'image' ? 'photo' : 'video',
      path: clip.assetPath || '',
      material_name: clip.relativePath || `${clip.sceneId}_${clip.beatLabel}`,
      duration: Math.max(durationUs, msToUs((clip.outMs || clip.durationMs) - (clip.inMs || 0))),
      width,
      height,
      extra_info: clip.visualPrompt || ''
    });

    videoSegments.push({
      id: makeId(),
      material_id: matId,
      source_timerange: { start: inUs, duration: durationUs },
      target_timerange: { start: msToUs(clip.startMs), duration: durationUs },
      speed: 1.0,
      volume: clip.sourceType === 'video' ? 1.0 : 0.0,
      visible: true,
      clip: {
        alpha: 1.0,
        flip: { horizontal: false, vertical: false },
        rotation: 0.0,
        scale: { x: 1.0, y: 1.0 },
        transform: { x: 0.0, y: 0.0 }
      },
      extra_material_refs: [],
      clipforge_meta: {
        role: clip.role,
        motion: clip.motion,
        transition: clip.transition
      }
    });
  }

  for (const bgm of timeline.tracks?.bgm || []) {
    const matId = makeId();
    const durationUs = msToUs((bgm.endMs || timeline.totalDurationMs) - (bgm.startMs || 0));
    audioMaterials.push({
      id: matId,
      type: 'extract_music',
      path: bgm.assetPath || '',
      name: bgm.relativePath || 'BGM',
      duration: durationUs
    });
    audioSegments.push({
      id: makeId(),
      material_id: matId,
      source_timerange: { start: 0, duration: durationUs },
      target_timerange: { start: msToUs(bgm.startMs || 0), duration: durationUs },
      volume: 0.2,
      speed: 1.0,
      visible: true
    });
  }

  for (const sub of timeline.tracks?.subtitles || []) {
    const matId = makeId();
    const durationUs = msToUs(sub.endMs - sub.startMs);

    textMaterials.push({
      id: matId,
      type: 'subtitle',
      content: JSON.stringify({
        text: sub.text,
        styles: [
          {
            fill: { content: { solid: { color: [1, 1, 1] } } },
            range: [0, sub.text.length],
            size: 8.0,
            bold: true
          }
        ]
      }),
      text: sub.text,
      highlight_words: sub.highlightWords || []
    });

    textSegments.push({
      id: makeId(),
      material_id: matId,
      source_timerange: { start: 0, duration: durationUs },
      target_timerange: { start: msToUs(sub.startMs), duration: durationUs },
      visible: true,
      clip: {
        alpha: 1.0,
        rotation: 0.0,
        scale: { x: 1.0, y: 1.0 },
        transform: { x: 0.0, y: -0.62 }
      }
    });
  }

  const tracks = [
    { id: makeId(), type: 'video', attribute: 0, flag: 0, segments: videoSegments },
    { id: makeId(), type: 'text', attribute: 0, flag: 0, segments: textSegments }
  ];
  if (audioSegments.length > 0) {
    tracks.push({ id: makeId(), type: 'audio', attribute: 0, flag: 0, segments: audioSegments });
  }

  const draftContent = {
    id: draftId,
    name: timeline.projectTitle || 'ClipForge Draft',
    version: 360000,
    fps,
    duration: totalUs,
    canvas_config: {
      width,
      height,
      ratio: timeline.aspect?.id || '9:16'
    },
    materials: {
      videos: videoMaterials,
      audios: audioMaterials,
      texts: textMaterials,
      transitions: [],
      effects: []
    },
    tracks,
    clipforge_source: {
      generator: timeline.generator,
      templateId: timeline.templateId,
      viralScore: timeline.viralScore?.total ?? null
    }
  };

  const draftMetaInfo = {
    draft_id: draftId,
    draft_name: timeline.projectTitle || 'ClipForge Draft',
    draft_removable_storage_device: '',
    tm_draft_create: nowSec * 1000000,
    tm_draft_modified: nowSec * 1000000,
    tm_duration: totalUs,
    draft_fold_path: '',
    draft_root_path: '',
    draft_materials: [
      { type: 0, value: videoMaterials.map((v) => ({ file_Path: v.path, duration: v.duration, extra_info: v.material_name })) }
    ]
  };

  return { draftContent, draftMetaInfo };
}

/**
 * Write a complete CapCut/Jianying draft folder to disk.
 * @param {object} timeline
 * @param {string} targetDir
 */
export async function writeCapCutDraft(timeline, targetDir) {
  const absDir = path.resolve(targetDir);
  await fs.mkdir(absDir, { recursive: true });
  const { draftContent, draftMetaInfo } = buildCapCutDraft(timeline);

  const contentPath = path.join(absDir, 'draft_content.json');
  const metaPath = path.join(absDir, 'draft_meta_info.json');

  await fs.writeFile(contentPath, JSON.stringify(draftContent, null, 2), 'utf8');
  await fs.writeFile(metaPath, JSON.stringify(draftMetaInfo, null, 2), 'utf8');

  return { draftDir: absDir, contentPath, metaPath, draftId: draftContent.id };
}
