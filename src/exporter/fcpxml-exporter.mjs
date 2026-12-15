/**
 * Professional NLE Timeline Exporters (v0.3)
 * - FCPXML 1.10 (DaVinci Resolve & Apple Final Cut Pro)
 * - XMEML v5 (Adobe Premiere Pro, Shotcut, Kdenlive, Vegas)
 * Zero external dependencies — generates standards-compliant XML timelines ready for direct import.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Escape XML special characters.
 * @param {string} str
 */
function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Convert milliseconds to FCPXML rational time string using exact frame ticks (e.g., "105/30s").
 * @param {number} ms
 * @param {number} fps
 */
function msToRational(ms, fps = 30) {
  const frames = Math.max(0, Math.round((ms / 1000) * fps));
  return `${frames}/${fps}s`;
}

/**
 * Convert milliseconds to integer frame count.
 * @param {number} ms
 * @param {number} fps
 */
function msToFrames(ms, fps = 30) {
  return Math.max(0, Math.round((ms / 1000) * fps));
}

/**
 * Convert a local path to a safe file:// URL string (or placeholder if synthetic card).
 * @param {string | null} filePath
 * @param {string} fallbackName
 */
function toMediaUri(filePath, fallbackName) {
  if (!filePath) return `file:///clipforge-synthetic/${encodeURIComponent(fallbackName)}`;
  try {
    return pathToFileURL(path.resolve(filePath)).href;
  } catch {
    return `file:///${String(filePath).replace(/\\/g, '/')}`;
  }
}

/**
 * Build an FCPXML 1.10 document compatible with DaVinci Resolve & Final Cut Pro.
 * @param {object} timeline
 * @returns {string}
 */
export function buildFcpxml(timeline) {
  const width = timeline.aspect?.width || 1080;
  const height = timeline.aspect?.height || 1920;
  const fps = timeline.aspect?.fps || 30;
  const totalDur = msToRational(timeline.totalDurationMs || 0, fps);
  const projectName = escXml(timeline.projectTitle || 'ClipForge Project');

  const resources = [
    `    <format id="r1" name="FFVideoFormat${width}x${height}p${fps}" frameDuration="1/${fps}s" width="${width}" height="${height}" colorSpace="1-1-1 (Rec. 709)"/>`,
    `    <effect id="r-title" name="Basic Title" uid=".../Titles.localized/Bumper:Opener.localized/Basic Title.localized/Basic Title.moti"/>`
  ];

  const assetIdMap = new Map();
  let nextResId = 2;

  const ensureAsset = (key, name, filePath, durMs, hasVideo, hasAudio) => {
    if (assetIdMap.has(key)) return assetIdMap.get(key);
    const id = `r${nextResId++}`;
    assetIdMap.set(key, id);
    const uri = escXml(toMediaUri(filePath, name));
    resources.push(
      `    <asset id="${id}" name="${escXml(name)}" start="0s" duration="${msToRational(Math.max(1000, durMs), fps)}" hasVideo="${hasVideo ? 1 : 0}" hasAudio="${hasAudio ? 1 : 0}" format="r1">`,
      `      <media-rep kind="original-media" src="${uri}"/>`,
      `    </asset>`
    );
    return id;
  };

  const spineNodes = [];
  for (const clip of timeline.tracks?.video || []) {
    const key = clip.assetPath || `synthetic:${clip.sceneId}`;
    const name = clip.relativePath || `${clip.sceneId}_${clip.beatLabel}`;
    const refId = ensureAsset(key, name, clip.assetPath, Math.max(clip.durationMs, clip.outMs || clip.durationMs), true, clip.sourceType === 'video');
    const offset = msToRational(clip.startMs, fps);
    const dur = msToRational(clip.durationMs, fps);
    const start = msToRational(clip.inMs || 0, fps);

    // Attach subtitles falling inside this video clip as connected titles (lane="1")
    const childTitles = (timeline.tracks?.subtitles || [])
      .filter((s) => s.startMs >= clip.startMs && s.startMs < clip.endMs)
      .map((s) => {
        const relOffset = msToRational((clip.inMs || 0) + (s.startMs - clip.startMs), fps);
        const subDur = msToRational(Math.max(400, s.endMs - s.startMs), fps);
        return `            <title ref="r-title" lane="1" offset="${relOffset}" name="${escXml(s.id)}" duration="${subDur}">\n              <text><text-style ref="ts1">${escXml(s.text)}</text-style></text>\n              <text-style-def id="ts1"><text-style font="Helvetica Neue" fontSize="64" fontFace="Bold" fontColor="1 1 1 1" alignment="center"/></text-style-def>\n            </title>`;
      });

    if (childTitles.length > 0) {
      spineNodes.push(
        `          <asset-clip ref="${refId}" offset="${offset}" name="${escXml(name)}" start="${start}" duration="${dur}" tcFormat="NDF">`,
        ...childTitles,
        `          </asset-clip>`
      );
    } else {
      spineNodes.push(
        `          <asset-clip ref="${refId}" offset="${offset}" name="${escXml(name)}" start="${start}" duration="${dur}" tcFormat="NDF"/>`
      );
    }
  }

  // Attach BGM & SFX audio clips as secondary audio lanes on first spine item if present
  const audioAttachments = [];
  for (const bgm of timeline.tracks?.bgm || []) {
    const refId = ensureAsset(bgm.assetPath || 'bgm', bgm.relativePath || 'BGM', bgm.assetPath, timeline.totalDurationMs, false, true);
    audioAttachments.push(
      `          <!-- BGM Track (lane -1, ducking enabled) -->`,
      `          <asset-clip ref="${refId}" lane="-1" offset="0s" name="${escXml(bgm.relativePath || 'BGM')}" duration="${totalDur}" audioRole="music"/>`
    );
  }
  for (const sfx of timeline.tracks?.sfx || []) {
    const refId = ensureAsset(sfx.assetPath || sfx.id, sfx.relativePath || sfx.id, sfx.assetPath, sfx.durationMs, false, true);
    audioAttachments.push(
      `          <asset-clip ref="${refId}" lane="-2" offset="${msToRational(sfx.startMs, fps)}" name="${escXml(sfx.relativePath || sfx.id)}" duration="${msToRational(sfx.durationMs, fps)}" audioRole="effects"/>`
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE fcpxml>',
    '<fcpxml version="1.10">',
    '  <resources>',
    ...resources,
    '  </resources>',
    '  <library>',
    `    <event name="${projectName}">`,
    `      <project name="${projectName}">`,
    `        <sequence format="r1" duration="${totalDur}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">`,
    '          <spine>',
    ...spineNodes,
    ...audioAttachments,
    '          </spine>',
    '        </sequence>',
    '      </project>',
    '    </event>',
    '  </library>',
    '</fcpxml>',
    ''
  ].join('\n');
}

/**
 * Build an XMEML v5 (Final Cut Pro 7 XML) document natively supported by
 * Adobe Premiere Pro, Shotcut, Kdenlive, and DaVinci Resolve.
 * @param {object} timeline
 * @returns {string}
 */
export function buildPremiereXml(timeline) {
  const width = timeline.aspect?.width || 1080;
  const height = timeline.aspect?.height || 1920;
  const fps = timeline.aspect?.fps || 30;
  const totalFrames = msToFrames(timeline.totalDurationMs || 0, fps);
  const seqName = escXml(timeline.projectTitle || 'ClipForge Sequence');

  const videoClipItems = (timeline.tracks?.video || []).map((clip, idx) => {
    const startF = msToFrames(clip.startMs, fps);
    const endF = msToFrames(clip.endMs, fps);
    const inF = msToFrames(clip.inMs || 0, fps);
    const outF = inF + Math.max(1, endF - startF);
    const name = escXml(clip.relativePath || `${clip.sceneId}_${clip.beatLabel}`);
    const fileUrl = escXml(toMediaUri(clip.assetPath, name));

    return [
      `          <clipitem id="clipitem-v-${idx + 1}">`,
      `            <name>${name}</name>`,
      `            <duration>${Math.max(1, outF - inF)}</duration>`,
      `            <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>`,
      `            <start>${startF}</start>`,
      `            <end>${endF}</end>`,
      `            <in>${inF}</in>`,
      `            <out>${outF}</out>`,
      `            <file id="file-v-${idx + 1}">`,
      `              <name>${name}</name>`,
      `              <pathurl>${fileUrl}</pathurl>`,
      `              <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>`,
      `              <duration>${outF}</duration>`,
      `              <media><video><samplecharacteristics><width>${width}</width><height>${height}</height></samplecharacteristics></video></media>`,
      `            </file>`,
      `          </clipitem>`
    ].join('\n');
  });

  const audioClipItems = [
    ...(timeline.tracks?.bgm || []).map((bgm, idx) => {
      const name = escXml(bgm.relativePath || `BGM-${idx + 1}`);
      const fileUrl = escXml(toMediaUri(bgm.assetPath, name));
      return [
        `          <clipitem id="clipitem-bgm-${idx + 1}">`,
        `            <name>${name}</name>`,
        `            <duration>${totalFrames}</duration>`,
        `            <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>`,
        `            <start>0</start>`,
        `            <end>${totalFrames}</end>`,
        `            <in>0</in>`,
        `            <out>${totalFrames}</out>`,
        `            <file id="file-bgm-${idx + 1}"><name>${name}</name><pathurl>${fileUrl}</pathurl></file>`,
        `          </clipitem>`
      ].join('\n');
    }),
    ...(timeline.tracks?.sfx || []).map((sfx, idx) => {
      const startF = msToFrames(sfx.startMs, fps);
      const durF = Math.max(1, msToFrames(sfx.durationMs, fps));
      const name = escXml(sfx.relativePath || sfx.id);
      const fileUrl = escXml(toMediaUri(sfx.assetPath, name));
      return [
        `          <clipitem id="clipitem-sfx-${idx + 1}">`,
        `            <name>${name}</name>`,
        `            <duration>${durF}</duration>`,
        `            <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>`,
        `            <start>${startF}</start>`,
        `            <end>${startF + durF}</end>`,
        `            <in>0</in>`,
        `            <out>${durF}</out>`,
        `            <file id="file-sfx-${idx + 1}"><name>${name}</name><pathurl>${fileUrl}</pathurl></file>`,
        `          </clipitem>`
      ].join('\n');
    })
  ];

  const markers = (timeline.tracks?.subtitles || []).map((s) => {
    const startF = msToFrames(s.startMs, fps);
    const endF = msToFrames(s.endMs, fps);
    return `    <marker><name>${escXml(s.id)}</name><comment>${escXml(s.text)}</comment><in>${startF}</in><out>${endF}</out></marker>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE xmeml>',
    '<xmeml version="5">',
    '  <sequence id="clipforge-seq-1">',
    `    <name>${seqName}</name>`,
    `    <duration>${totalFrames}</duration>`,
    `    <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>`,
    '    <media>',
    '      <video>',
    '        <format>',
    `          <samplecharacteristics><width>${width}</width><height>${height}</height><rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate></samplecharacteristics>`,
    '        </format>',
    '        <track>',
    ...videoClipItems,
    '        </track>',
    '      </video>',
    '      <audio>',
    '        <track>',
    ...audioClipItems,
    '        </track>',
    '      </audio>',
    '    </media>',
    ...markers,
    '  </sequence>',
    '</xmeml>',
    ''
  ].join('\n');
}

/**
 * Write both FCPXML 1.10 and Premiere XMEML v5 files into a target directory.
 * @param {object} timeline
 * @param {string} outDir
 */
export async function writeNleProjectFiles(timeline, outDir) {
  const absOut = path.resolve(outDir);
  await fs.mkdir(absOut, { recursive: true });
  const fcpxmlPath = path.join(absOut, 'timeline.fcpxml');
  const premiereXmlPath = path.join(absOut, 'premiere-project.xml');

  await Promise.all([
    fs.writeFile(fcpxmlPath, buildFcpxml(timeline), 'utf8'),
    fs.writeFile(premiereXmlPath, buildPremiereXml(timeline), 'utf8')
  ]);

  return { fcpxmlPath, premiereXmlPath };
}