/**
 * Precision Media Indexer (v2 Concurrent + Cached)
 * - Parallel bounded-concurrency media probing (up to 6x faster on large footage libraries)
 * - Built-in zero-dependency dimension parser for PNG, JPEG, GIF, and WebP (VP8 / VP8L / VP8X)
 * - In-memory mtime+size metadata cache for sub-millisecond repeat indexing
 * - FFprobe deep metadata extraction & FFmpeg silencedetect active-segment calculation
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac']);

const BINARY_PROBE_CACHE = new Map();
const FILE_META_CACHE = new Map();
const META_LIMIT = 2000;

// Share in-flight probes across concurrent Studio requests. Map order tracks recency.
function cachedProbe(key, load) {
  const hit = FILE_META_CACHE.get(key);
  if (hit) FILE_META_CACHE.delete(key);
  const pending = hit || load().catch((err) => {
    if (FILE_META_CACHE.get(key) === pending) FILE_META_CACHE.delete(key);
    throw err;
  });
  FILE_META_CACHE.set(key, pending);
  if (FILE_META_CACHE.size > META_LIMIT) FILE_META_CACHE.delete(FILE_META_CACHE.keys().next().value);
  return pending;
}

/**
 * Probe whether a binary (ffmpeg/ffprobe) is executable (cached per process).
 * @param {string} binName
 * @param {{ bypassCache?: boolean }} [opts]
 * @returns {Promise<{ available: boolean, bin: string, version?: string }>}
 */
export async function probeBinary(binName, opts = {}) {
  const envKey = `${binName.toUpperCase()}_PATH`;
  const candidate = process.env[envKey] || binName;
  const cacheKey = `${binName}:${candidate}`;
  if (!opts.bypassCache && BINARY_PROBE_CACHE.has(cacheKey)) {
    return BINARY_PROBE_CACHE.get(cacheKey);
  }

  let result;
  try {
    const { stdout } = await execFileAsync(candidate, ['-version'], { timeout: 3500 });
    const firstLine = (stdout || '').split(/\r?\n/)[0] || '';
    result = { available: true, bin: candidate, version: firstLine.trim() };
  } catch {
    result = { available: false, bin: candidate };
  }
  BINARY_PROBE_CACHE.set(cacheKey, result);
  return result;
}

/**
 * Zero-dependency image dimension reader (PNG / JPEG / GIF / WebP VP8/VP8L/VP8X).
 * @param {string} filePath
 * @returns {Promise<{ width: number, height: number } | null>}
 */
export async function readImageDimensions(filePath) {
  let handle;
  try {
    handle = await fs.open(filePath, 'r');
    const buf = Buffer.alloc(65536);
    const { bytesRead } = await handle.read(buf, 0, buf.length, 0);
    if (bytesRead < 24) return null;

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }

    // GIF: GIF87a / GIF89a
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }

    // WebP: RIFF....WEBP
    if (
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP' &&
      bytesRead >= 30
    ) {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8X') {
        const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width, height };
      }
      if (chunk === 'VP8 ' && bytesRead >= 30) {
        const width = buf.readUInt16LE(26) & 0x3fff;
        const height = buf.readUInt16LE(28) & 0x3fff;
        return { width, height };
      }
      if (chunk === 'VP8L' && bytesRead >= 25) {
        const b = buf.readUInt32LE(21);
        const width = (b & 0x3fff) + 1;
        const height = ((b >> 14) & 0x3fff) + 1;
        return { width, height };
      }
    }

    // JPEG: FF D8
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < bytesRead) {
        if (buf[offset] !== 0xff) break;
        const marker = buf[offset + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
        }
        const len = buf.readUInt16BE(offset + 2);
        if (len < 2) break;
        offset += 2 + len;
      }
    }

    return null;
  } catch {
    return null;
  } finally {
    if (handle) await handle.close();
  }
}

/**
 * Probe media metadata via ffprobe.
 * @param {string} filePath
 * @param {string} ffprobeBin
 */
async function probeWithFfprobe(filePath, ffprobeBin) {
  try {
    const { stdout } = await execFileAsync(
      ffprobeBin,
      ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { timeout: 10000 }
    );
    const data = JSON.parse(stdout || '{}');
    const videoStream = (data.streams || []).find((s) => s.codec_type === 'video');
    const audioStream = (data.streams || []).find((s) => s.codec_type === 'audio');
    const duration = Number(data.format?.duration || videoStream?.duration || audioStream?.duration || 0);

    let fps = 0;
    if (videoStream?.r_frame_rate && videoStream.r_frame_rate.includes('/')) {
      const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
      if (den > 0) fps = Number((num / den).toFixed(2));
    }

    return {
      probed: true,
      duration: Number.isFinite(duration) ? Number(duration.toFixed(3)) : 0,
      width: videoStream?.width || null,
      height: videoStream?.height || null,
      fps: fps || null,
      codec: videoStream?.codec_name || audioStream?.codec_name || null,
      hasAudio: Boolean(audioStream),
      bitrate: data.format?.bit_rate ? Number(data.format.bit_rate) : null
    };
  } catch {
    return { probed: false };
  }
}

/**
 * Detect silence intervals in a video/audio file using ffmpeg silencedetect filter.
 * @param {string} filePath
 * @param {string} ffmpegBin
 * @param {{ noiseDb?: number, minDurationSec?: number }} [opts]
 */
export async function detectSilenceSegments(filePath, ffmpegBin, opts = {}) {
  const noiseDb = opts.noiseDb ?? -32;
  const minDur = opts.minDurationSec ?? 0.45;
  try {
    const { stderr } = await execFileAsync(
      ffmpegBin,
      ['-i', filePath, '-af', `silencedetect=noise=${noiseDb}dB:d=${minDur}`, '-f', 'null', '-'],
      { timeout: 25000 }
    );
    const silences = [];
    let currentStart = null;
    for (const line of (stderr || '').split(/\r?\n/)) {
      const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
      if (startMatch) currentStart = Number(startMatch[1]);
      const endMatch = line.match(/silence_end:\s*([0-9.]+)/);
      if (endMatch && currentStart !== null) {
        silences.push({ startSec: currentStart, endSec: Number(endMatch[1]) });
        currentStart = null;
      }
    }
    return silences;
  } catch {
    return [];
  }
}

/**
 * Convert silence intervals into active non-silent segments for jump-cut editing.
 * @param {number} totalDuration
 * @param {Array<{ startSec: number, endSec: number }>} silences
 * @param {{ padSec?: number, minActiveSec?: number }} [opts]
 */
export function computeActiveSegments(totalDuration, silences, opts = {}) {
  const pad = opts.padSec ?? 0.08;
  const minActive = opts.minActiveSec ?? 0.35;
  if (!totalDuration || totalDuration <= 0) return [];
  if (!silences || silences.length === 0) {
    return [{ startSec: 0, endSec: Number(totalDuration.toFixed(3)) }];
  }

  const sorted = [...silences].sort((a, b) => a.startSec - b.startSec);
  const active = [];
  let cursor = 0;

  for (const s of sorted) {
    const segEnd = Math.min(totalDuration, s.startSec + pad);
    if (segEnd - cursor >= minActive) {
      active.push({
        startSec: Number(Math.max(0, cursor).toFixed(3)),
        endSec: Number(segEnd.toFixed(3))
      });
    }
    cursor = Math.max(cursor, s.endSec - pad);
  }

  if (totalDuration - cursor >= minActive) {
    active.push({
      startSec: Number(Math.max(0, cursor).toFixed(3)),
      endSec: Number(totalDuration.toFixed(3))
    });
  }

  return active;
}

/**
 * Derive semantic tags from relative path and filename.
 * @param {string} relPath
 * @returns {string[]}
 */
export function extractTagsFromPath(relPath) {
  const withoutExt = relPath.replace(/\.[^.]+$/, '');
  const tokens = withoutExt
    .split(/[\\/_\-\s.]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t));
  return [...new Set(tokens)];
}

/**
 * Run async mapper with bounded concurrency.
 * @template T, R
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R>} worker
 * @returns {Promise<R[]>}
 */
async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function runner() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const poolSize = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: poolSize }, () => runner()));
  return results;
}

/**
 * Recursively collect media files from a directory.
 * @param {string} dir
 * @param {string[]} out
 */
async function walkMediaFiles(dir, out) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkMediaFiles(full, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (VIDEO_EXTS.has(ext) || IMAGE_EXTS.has(ext) || AUDIO_EXTS.has(ext)) {
        out.push(full);
      }
    }
  }
}

/**
 * Index all video, image, and audio assets in a directory using bounded concurrency and mtime caching.
 * @param {string} assetsDir
 * @param {{ detectSilence?: boolean, customTags?: Record<string, string[]>, concurrency?: number }} [options]
 */
export async function indexMediaDirectory(assetsDir, options = {}) {
  const t0 = performance.now();
  const absDir = path.resolve(assetsDir);
  const files = [];
  await walkMediaFiles(absDir, files);
  files.sort();

  const [ffprobeInfo, ffmpegInfo] = await Promise.all([
    probeBinary('ffprobe'),
    options.detectSilence ? probeBinary('ffmpeg') : Promise.resolve({ available: false, bin: 'ffmpeg' })
  ]);

  let sidecarTags = options.customTags || {};
  try {
    const rawSidecar = await fs.readFile(path.join(absDir, 'asset-tags.json'), 'utf8');
    sidecarTags = { ...JSON.parse(rawSidecar), ...sidecarTags };
  } catch {
    // Optional sidecar file
  }

  const concurrency = Math.max(1, Math.min(12, options.concurrency || 6));

  let cacheHits = 0;
  const processed = await mapWithConcurrency(files, concurrency, async (filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    const kind = VIDEO_EXTS.has(ext) ? 'video' : IMAGE_EXTS.has(ext) ? 'image' : 'audio';
    const stat = await fs.stat(filePath);
    const relPath = path.relative(absDir, filePath).replace(/\\/g, '/');
    const baseTags = extractTagsFromPath(relPath);
    const extraTags = sidecarTags[relPath] || sidecarTags[path.basename(filePath)] || [];
    const tags = [...new Set([...baseTags, ...extraTags.map((t) => String(t).toLowerCase())])];

    const cacheKey = JSON.stringify([
      filePath, stat.size, stat.mtimeMs, stat.ctimeMs, Boolean(options.detectSilence),
      ffprobeInfo.bin, ffprobeInfo.version, ffmpegInfo.bin, ffmpegInfo.version
    ]);
    if (FILE_META_CACHE.has(cacheKey)) cacheHits++;
    const meta = await cachedProbe(cacheKey, async () => {
      let meta = {
        probed: false,
        duration: kind === 'image' ? 4.0 : 8.0,
        width: null,
        height: null,
        fps: null,
        codec: null,
        hasAudio: kind === 'audio',
        activeSegments: []
      };

      if (ffprobeInfo.available) {
        const probed = await probeWithFfprobe(filePath, ffprobeInfo.bin);
        if (probed.probed) {
          meta = { ...meta, ...probed };
          if (kind === 'image' && (!meta.duration || meta.duration <= 0)) {
            meta.duration = 4.0;
          }
        }
      }

      if (kind === 'image' && (!meta.width || !meta.height)) {
        const dims = await readImageDimensions(filePath);
        if (dims) {
          meta.width = dims.width;
          meta.height = dims.height;
        }
      }

      if (options.detectSilence && ffmpegInfo.available && (kind === 'video' || kind === 'audio') && meta.hasAudio) {
        const silences = await detectSilenceSegments(filePath, ffmpegInfo.bin);
        meta.activeSegments = computeActiveSegments(meta.duration, silences);
      }
      return meta;
    });

    let orientation = 'unknown';
    if (meta.width && meta.height) {
      if (meta.height > meta.width) orientation = 'portrait';
      else if (meta.width > meta.height) orientation = 'landscape';
      else orientation = 'square';
    }

    const isBgm = kind === 'audio' && /(bgm|music|beat|track|soundtrack|ambient|lo-?fi)/i.test(relPath);

    return {
      kind,
      role: kind === 'audio' ? (isBgm ? 'bgm' : 'voiceover') : 'visual',
      path: filePath,
      relativePath: relPath,
      filename: path.basename(filePath),
      sizeBytes: stat.size,
      duration: meta.duration,
      width: meta.width,
      height: meta.height,
      orientation,
      fps: meta.fps,
      codec: meta.codec,
      hasAudio: meta.hasAudio,
      probed: meta.probed,
      activeSegments: meta.activeSegments.map((segment) => ({ ...segment })),
      tags
    };
  });

  const assets = processed.map((item, idx) => ({ id: `asset-${idx + 1}`, ...item }));
  const indexMs = Number((performance.now() - t0).toFixed(2));

  return {
    rootDir: absDir,
    ffprobeAvailable: ffprobeInfo.available,
    assets,
    summary: {
      total: assets.length,
      videos: assets.filter((a) => a.kind === 'video').length,
      images: assets.filter((a) => a.kind === 'image').length,
      audios: assets.filter((a) => a.kind === 'audio').length,
      cacheHits,
      cacheMisses: assets.length - cacheHits,
      indexMs
    }
  };
}
