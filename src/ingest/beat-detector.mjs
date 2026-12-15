/**
 * Audio Beat-Onset Detector & Beat-Sync Timeline Snapper (v0.4)
 * Zero third-party dependencies:
 * - Decodes local BGM via FFmpeg to 8kHz mono s16le PCM and computes energy-flux beat onsets + BPM
 * - Falls back cleanly to a deterministic BPM beat grid when FFmpeg or BGM is unavailable
 * - Provides millisecond-accurate cut-point snapping for punchy beat-synced edits
 */

import { spawn } from 'node:child_process';
import { probeBinary } from './media-indexer.mjs';

/**
 * Generate a deterministic beat grid in milliseconds for a given duration and BPM.
 * @param {number} durationSec
 * @param {number} [bpm=120]
 * @returns {{ bpm: number, beatsMs: number[], mode: 'grid' }}
 */
export function generateBeatGrid(durationSec, bpm = 120) {
  const safeBpm = Math.max(60, Math.min(200, Number(bpm) || 120));
  const stepMs = (60 / safeBpm) * 1000;
  const totalMs = Math.max(1000, Math.round((Number(durationSec) || 30) * 1000));
  const beatsMs = [];
  for (let t = 0; t <= totalMs; t += stepMs) {
    beatsMs.push(Math.round(t));
  }
  return { bpm: Number(safeBpm.toFixed(1)), beatsMs, mode: 'grid' };
}

/**
 * Detect beat onset timestamps (ms) and estimate BPM directly from 16-bit signed LE mono PCM bytes.
 * @param {Buffer} pcmBuffer
 * @param {{ sampleRate?: number, frameMs?: number, minBeatGapMs?: number, sensitivity?: number }} [options]
 * @returns {{ bpm: number, beatsMs: number[], energyPeakCount: number, mode: 'pcm-onset' }}
 */
export function detectBeatsFromPcm(pcmBuffer, options = {}) {
  const sampleRate = options.sampleRate || 8000;
  const frameMs = options.frameMs || 25;
  const minBeatGapMs = options.minBeatGapMs || 280;
  const sensitivity = options.sensitivity || 1.45;

  const samplesPerFrame = Math.max(1, Math.floor((sampleRate * frameMs) / 1000));
  const totalSamples = Math.floor((pcmBuffer?.length || 0) / 2);
  const frameCount = Math.floor(totalSamples / samplesPerFrame);

  if (frameCount < 4) {
    return { bpm: 120, beatsMs: [], energyPeakCount: 0, mode: 'pcm-onset' };
  }

  // 1. Short-time RMS energy per frame
  const energies = new Float64Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    let sumSq = 0;
    const baseSample = f * samplesPerFrame;
    for (let s = 0; s < samplesPerFrame; s++) {
      const val = pcmBuffer.readInt16LE((baseSample + s) * 2) / 32768;
      sumSq += val * val;
    }
    energies[f] = Math.sqrt(sumSq / samplesPerFrame);
  }

  // 2. Half-wave rectified first-order energy flux (onset strength)
  const flux = new Float64Array(frameCount);
  for (let f = 1; f < frameCount; f++) {
    const diff = energies[f] - energies[f - 1];
    flux[f] = diff > 0 ? diff : 0;
  }

  // 3. Adaptive sliding window threshold + refractory peak picking
  const winRadius = Math.max(4, Math.round(450 / frameMs));
  const beatsMs = [];
  let lastBeatMs = -minBeatGapMs;

  for (let f = 1; f < frameCount - 1; f++) {
    const cur = flux[f];
    if (cur <= 0.012) continue;
    if (cur < flux[f - 1] || cur < flux[f + 1]) continue;

    const start = Math.max(0, f - winRadius);
    const end = Math.min(frameCount - 1, f + winRadius);
    let localSum = 0;
    for (let j = start; j <= end; j++) localSum += flux[j];
    const localAvg = localSum / (end - start + 1);

    if (cur > Math.max(0.018, localAvg * sensitivity)) {
      const tsMs = Math.round(f * frameMs);
      if (tsMs - lastBeatMs >= minBeatGapMs) {
        beatsMs.push(tsMs);
        lastBeatMs = tsMs;
      }
    }
  }

  // 4. Estimate BPM from median inter-onset interval (IOI)
  let bpm = 120;
  if (beatsMs.length >= 3) {
    const intervals = [];
    for (let i = 1; i < beatsMs.length; i++) {
      const gap = beatsMs[i] - beatsMs[i - 1];
      if (gap >= 240 && gap <= 1500) intervals.push(gap);
    }
    if (intervals.length > 0) {
      intervals.sort((a, b) => a - b);
      const medianMs = intervals[Math.floor(intervals.length / 2)];
      let est = 60000 / medianMs;
      while (est < 75) est *= 2;
      while (est > 175) est /= 2;
      bpm = Number(est.toFixed(1));
    }
  }

  return {
    bpm,
    beatsMs,
    energyPeakCount: beatsMs.length,
    mode: 'pcm-onset'
  };
}

/**
 * Decode an audio/video file to 8kHz mono s16le PCM using FFmpeg (capped to maxDurationSec).
 * @param {string} ffmpegBin
 * @param {string} audioPath
 * @param {number} maxDurationSec
 * @returns {Promise<Buffer>}
 */
function decodeAudioToPcm(ffmpegBin, audioPath, maxDurationSec = 90) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      ffmpegBin,
      [
        '-v', 'error',
        '-t', String(maxDurationSec),
        '-i', audioPath,
        '-ac', '1',
        '-ar', '8000',
        '-f', 's16le',
        'pipe:1'
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const chunks = [];
    let totalBytes = 0;
    const maxBytes = maxDurationSec * 8000 * 2 + 65536;

    child.stdout.on('data', (chunk) => {
      if (totalBytes < maxBytes) {
        chunks.push(chunk);
        totalBytes += chunk.length;
      }
    });

    let errText = '';
    child.stderr.on('data', (d) => {
      if (errText.length < 1000) errText += d.toString('utf8');
    });

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('FFmpeg beat decode timed out.'));
    }, 20000);

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && totalBytes > 0) {
        resolve(Buffer.concat(chunks));
      } else {
        reject(new Error(errText || `FFmpeg exited with code ${code}`));
      }
    });
  });
}

/**
 * Analyze a local audio file for beat onsets & BPM, with automatic fallback to BPM beat grid.
 * @param {string | null} audioPath
 * @param {{ durationSec?: number, fallbackBpm?: number, maxDurationSec?: number }} [options]
 */
export async function detectAudioBeats(audioPath, options = {}) {
  const durationSec = Number(options.durationSec || 60);
  const fallbackBpm = Number(options.fallbackBpm || 120);

  if (audioPath) {
    const ffmpeg = await probeBinary('ffmpeg');
    if (ffmpeg.available) {
      try {
        const pcm = await decodeAudioToPcm(ffmpeg.bin, audioPath, options.maxDurationSec || Math.min(90, Math.ceil(durationSec + 5)));
        const detected = detectBeatsFromPcm(pcm);
        if (detected.beatsMs.length >= 3) {
          return { ...detected, source: audioPath };
        }
      } catch {
        // Fall through cleanly to deterministic beat grid
      }
    }
  }

  const grid = generateBeatGrid(durationSec, fallbackBpm);
  return { ...grid, energyPeakCount: grid.beatsMs.length, source: audioPath || null };
}

/**
 * Snap a proposed cut timestamp (ms) to the nearest beat onset within +/- maxShiftMs.
 * @param {number} targetMs
 * @param {number[]} beatsMs
 * @param {number} [maxShiftMs=450]
 * @returns {{ snappedMs: number, beatMatched: boolean, deltaMs: number }}
 */
export function snapMsToNearestBeat(targetMs, beatsMs, maxShiftMs = 450) {
  if (!Array.isArray(beatsMs) || beatsMs.length === 0) {
    return { snappedMs: targetMs, beatMatched: false, deltaMs: 0 };
  }

  let bestBeat = null;
  let bestDist = Infinity;
  for (const beat of beatsMs) {
    const dist = Math.abs(beat - targetMs);
    if (dist < bestDist) {
      bestDist = dist;
      bestBeat = beat;
    }
    if (beat - targetMs > maxShiftMs) break;
  }

  if (bestBeat !== null && bestDist <= maxShiftMs) {
    return {
      snappedMs: bestBeat,
      beatMatched: true,
      deltaMs: bestBeat - targetMs
    };
  }

  return { snappedMs: targetMs, beatMatched: false, deltaMs: 0 };
}
