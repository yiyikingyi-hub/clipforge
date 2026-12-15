/**
 * Whisper Speech-to-SRT Transcription Adapter (v0.4)
 * Zero third-party dependencies:
 * - Auto-detects local Whisper CLIs (whisper, faster-whisper, whisper-cli / whisper.cpp)
 * - Supports BYOK OpenAI-compatible /audio/transcriptions (response_format=srt) via native fetch + FormData
 * - Enables zero-script raw talking-head video auto-editing inside `clipforge auto`
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { probeBinary } from './media-indexer.mjs';
import { resolveAiConfig } from '../director/llm-client.mjs';

const execFileAsync = promisify(execFile);

/**
 * Detect available local Whisper CLIs and cloud transcription API readiness.
 */
export async function detectWhisperEngines() {
  const [whisperCli, fasterWhisper, whisperCpp] = await Promise.all([
    probeBinary('whisper'),
    probeBinary('faster-whisper'),
    probeBinary('whisper-cli')
  ]);
  const ai = resolveAiConfig();

  return {
    local: {
      whisper: whisperCli,
      fasterWhisper,
      whisperCpp,
      available: Boolean(whisperCli.available || fasterWhisper.available || whisperCpp.available),
      preferred: whisperCli.available
        ? 'whisper'
        : fasterWhisper.available
          ? 'faster-whisper'
          : whisperCpp.available
            ? 'whisper-cli'
            : null
    },
    api: {
      available: ai.enabled,
      baseUrl: ai.baseUrl,
      model: process.env.CLIPFORGE_WHISPER_MODEL || 'whisper-1'
    }
  };
}

/**
 * Build CLI arguments for supported local Whisper binaries (pure argument arrays, zero shell injection).
 * @param {'whisper' | 'faster-whisper' | 'whisper-cli'} backend
 * @param {string} mediaPath
 * @param {string} outDir
 * @param {{ language?: string, model?: string, whisperModelPath?: string }} options
 */
export function buildLocalWhisperArgs(backend, mediaPath, outDir, options = {}) {
  const lang = options.language || 'auto';
  const model = options.model || 'small';
  const baseName = path.basename(mediaPath, path.extname(mediaPath));

  if (backend === 'whisper-cli') {
    const args = ['-f', mediaPath, '-osrt', '-of', path.join(outDir, baseName)];
    if (options.whisperModelPath) args.push('-m', options.whisperModelPath);
    if (lang && lang !== 'auto') args.push('-l', lang);
    return args;
  }

  // Standard OpenAI whisper / faster-whisper CLI flags
  const args = [mediaPath, '--output_format', 'srt', '--output_dir', outDir, '--model', model];
  if (lang && lang !== 'auto') {
    args.push('--language', lang);
  }
  return args;
}

/**
 * Transcribe a local video/audio file via OpenAI-compatible /audio/transcriptions API returning SRT text.
 * @param {string} mediaPath
 * @param {{ language?: string, model?: string, ai?: object, fetchImpl?: typeof fetch }} [options]
 */
export async function transcribeViaApi(mediaPath, options = {}) {
  const ai = resolveAiConfig(options.ai);
  if (!ai.enabled) {
    throw new Error('No API key configured for cloud Whisper transcription (set CLIPFORGE_API_KEY or OPENAI_API_KEY).');
  }

  const fetchFn = options.fetchImpl || globalThis.fetch;
  const buf = await fs.readFile(mediaPath);
  const filename = path.basename(mediaPath);
  const form = new FormData();
  form.append('file', new Blob([buf]), filename);
  form.append('model', options.model || process.env.CLIPFORGE_WHISPER_MODEL || 'whisper-1');
  form.append('response_format', 'srt');
  if (options.language && options.language !== 'auto') {
    form.append('language', options.language);
  }

  const endpoint = `${ai.baseUrl}/audio/transcriptions`;
  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ai.apiKey}` },
    body: form
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Whisper API error (${res.status}): ${errBody.slice(0, 300)}`);
  }

  return await res.text();
}

/**
 * Transcribe a media file to an SRT file using local Whisper CLI or OpenAI-compatible API.
 * @param {string} mediaPath
 * @param {{
 *   outDir?: string,
 *   backend?: 'auto' | 'local' | 'api',
 *   language?: string,
 *   model?: string,
 *   whisperModelPath?: string,
 *   ai?: object,
 *   execRunner?: Function,
 *   fetchImpl?: typeof fetch
 * }} [options]
 */
export async function transcribeToSrt(mediaPath, options = {}) {
  const absMedia = path.resolve(mediaPath);
  const outDir = path.resolve(options.outDir || path.dirname(absMedia));
  await fs.mkdir(outDir, { recursive: true });

  const baseName = path.basename(absMedia, path.extname(absMedia));
  const srtPath = path.join(outDir, `${baseName}.srt`);
  const backendMode = options.backend || 'auto';
  const engines = await detectWhisperEngines();

  // 1. Try local Whisper CLI first when requested or available
  if (backendMode === 'local' || (backendMode === 'auto' && engines.local.available)) {
    const chosen = engines.local.preferred || 'whisper';
    const bin = engines.local[chosen === 'faster-whisper' ? 'fasterWhisper' : chosen === 'whisper-cli' ? 'whisperCpp' : 'whisper']?.bin || chosen;
    const args = buildLocalWhisperArgs(chosen, absMedia, outDir, options);
    const runner = options.execRunner || execFileAsync;

    await runner(bin, args, { timeout: 600000, maxBuffer: 10 * 1024 * 1024 });
    const srtContent = await fs.readFile(srtPath, 'utf8');
    return {
      transcribed: true,
      backend: chosen,
      mediaPath: absMedia,
      srtPath,
      srtContent
    };
  }

  // 2. Try OpenAI-compatible transcription API
  if (backendMode === 'api' || (backendMode === 'auto' && engines.api.available)) {
    const srtContent = await transcribeViaApi(absMedia, options);
    await fs.writeFile(srtPath, srtContent, 'utf8');
    return {
      transcribed: true,
      backend: 'api',
      mediaPath: absMedia,
      srtPath,
      srtContent
    };
  }

  return {
    transcribed: false,
    backend: 'none',
    mediaPath: absMedia,
    srtPath: null,
    srtContent: '',
    reason: 'No local Whisper CLI (whisper / faster-whisper / whisper-cli) detected and no CLIPFORGE_API_KEY configured.'
  };
}
