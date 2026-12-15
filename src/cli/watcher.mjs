/**
 * Batch Folder Watcher & Unattended Video Factory (v0.4)
 * Watches a root workspace directory for new/updated shoot subfolders,
 * runs discoverWorkspace -> optional Whisper transcribe -> beat-sync timeline -> multi-NLE export/dispatch,
 * and persists processed signatures in `.clipforge-processed.json` to avoid duplicate runs.
 */

import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { discoverWorkspace } from '../ingest/subject-analyzer.mjs';
import { detectAudioBeats } from '../ingest/beat-detector.mjs';
import { transcribeToSrt } from '../ingest/whisper-adapter.mjs';
import { directStoryboard } from '../director/script-director.mjs';
import { buildTimeline } from '../editor/timeline.mjs';
import { writeProjectBundle } from '../studio/server.mjs';
import { invokeExternalNle } from '../exporter/nle-bridge.mjs';

const STATE_FILE = '.clipforge-processed.json';

/**
 * Compute a lightweight deterministic signature for a project folder based on its files and mtimes.
 * @param {string} folderPath
 */
export async function computeFolderSignature(folderPath) {
  const entries = [];
  async function walk(dir) {
    let items;
    try {
      items = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const it of items) {
      if (it.name.startsWith('.') || it.name === 'node_modules' || it.name.startsWith('clipforge-')) continue;
      const full = path.join(dir, it.name);
      if (it.isDirectory()) {
        await walk(full);
      } else if (it.isFile()) {
        const st = await fs.stat(full).catch(() => null);
        if (st) {
          const rel = path.relative(folderPath, full).replace(/\\/g, '/');
          entries.push(`${rel}:${st.size}:${Math.trunc(st.mtimeMs)}`);
        }
      }
    }
  }
  await walk(folderPath);
  entries.sort();
  return entries.join('|');
}

async function readProcessedState(statePath) {
  try {
    const raw = await fs.readFile(statePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function writeProcessedState(statePath, state) {
  await fs.writeFile(statePath, JSON.stringify(state, null, 2), 'utf8');
}

/**
 * Process a single shoot subfolder end-to-end.
 * @param {string} folderPath
 * @param {{
 *   outRoot?: string,
 *   template?: string,
 *   aspect?: string,
 *   subtitleTheme?: string,
 *   beatSync?: boolean,
 *   bpm?: number,
 *   transcribe?: boolean,
 *   silenceCut?: boolean,
 *   deepProbe?: boolean,
 *   engine?: string,
 *   launch?: boolean,
 *   dryRun?: boolean,
 *   offline?: boolean
 * }} [options]
 */
export async function processWorkspaceOnce(folderPath, options = {}) {
  const absFolder = path.resolve(folderPath);
  const folderName = path.basename(absFolder);
  const outDir = options.outRoot
    ? path.join(path.resolve(options.outRoot), folderName)
    : path.join(absFolder, 'clipforge-out');

  let discovered = await discoverWorkspace(absFolder, {
    detectSilence: Boolean(options.silenceCut),
    deepVideoProbe: Boolean(options.deepProbe)
  });

  // Optional Whisper auto-transcription when no script/SRT exists yet
  let transcribeResult = null;
  if (options.transcribe && discovered.scriptFiles.length === 0) {
    const speechCandidate = discovered.mediaIndex.assets.find(
      (a) => a.category === 'talking-head' || a.category === 'voiceover' || (a.kind === 'video' && a.hasAudio)
    );
    if (speechCandidate) {
      transcribeResult = await transcribeToSrt(speechCandidate.path, { outDir: absFolder });
      if (transcribeResult.transcribed) {
        discovered = await discoverWorkspace(absFolder, {
          detectSilence: Boolean(options.silenceCut),
          deepVideoProbe: Boolean(options.deepProbe)
        });
      }
    }
  }

  const storyboard = await directStoryboard(discovered.brief, {
    template: options.template,
    forceOffline: Boolean(options.offline)
  });

  let beatAnalysis = null;
  if (options.beatSync) {
    const bgm = discovered.mediaIndex.assets.find((a) => a.role === 'bgm') || null;
    beatAnalysis = await detectAudioBeats(bgm?.path || null, {
      durationSec: Math.max(storyboard.totalDurationSec + 5, 30),
      fallbackBpm: options.bpm || 120
    });
  }

  const timeline = buildTimeline(storyboard, discovered.mediaIndex, {
    aspect: options.aspect || '9:16',
    subtitleTheme: options.subtitleTheme || 'cyber-gold',
    beatAnalysis
  });

  const bundle = await writeProjectBundle({
    brief: discovered.brief,
    storyboard,
    timeline,
    outDir
  });

  let nleResult = null;
  if (options.engine) {
    nleResult = await invokeExternalNle({
      engine: options.engine,
      bundle,
      projectTitle: storyboard.title,
      launch: Boolean(options.launch),
      dryRun: Boolean(options.dryRun)
    });
  }

  return {
    folderPath: absFolder,
    outputDir: bundle.outputDir,
    scenes: storyboard.scenes.length,
    durationSec: timeline.totalDurationSec,
    beatSync: beatAnalysis ? { bpm: beatAnalysis.bpm, snappedCuts: timeline.beatSync?.snappedCuts || 0 } : null,
    transcribe: transcribeResult,
    nle: nleResult,
    files: bundle.files
  };
}

/**
 * Scan a root watch folder for new or modified shoot subfolders and process them once.
 * @param {string} watchDir
 * @param {object} [options]
 */
export async function scanAndProcessWatchDir(watchDir, options = {}) {
  const absWatch = path.resolve(watchDir);
  const statePath = path.join(absWatch, STATE_FILE);
  const state = await readProcessedState(statePath);
  const entries = await fs.readdir(absWatch, { withFileTypes: true }).catch(() => []);
  const results = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name.startsWith('clipforge-')) continue;
    if (options.outRoot && path.resolve(absWatch, entry.name) === path.resolve(options.outRoot)) continue;

    const subDir = path.join(absWatch, entry.name);
    const sig = await computeFolderSignature(subDir);
    if (!sig) continue; // Ignore empty folders
    if (state[entry.name]?.signature === sig) continue; // Already processed unchanged folder

    const res = await processWorkspaceOnce(subDir, options);
    state[entry.name] = {
      signature: sig,
      processedAt: new Date().toISOString(),
      outputDir: res.outputDir
    };
    await writeProcessedState(statePath, state);
    results.push(res);
    if (typeof options.onProcessed === 'function') {
      options.onProcessed(res);
    }
  }

  return results;
}

/**
 * Start a debounced folder watcher with periodic fallback scanning.
 * @param {string} watchDir
 * @param {object} [options]
 */
export async function startWorkspaceWatcher(watchDir, options = {}) {
  const absWatch = path.resolve(watchDir);
  await fs.mkdir(absWatch, { recursive: true });
  const debounceMs = options.debounceMs ?? 600;
  const pollIntervalMs = options.pollIntervalMs ?? 4000;

  let running = false;
  let queued = false;
  let debounceTimer = null;

  const runScanNow = async () => {
    if (running) {
      queued = true;
      return [];
    }
    running = true;
    try {
      return await scanAndProcessWatchDir(absWatch, options);
    } finally {
      running = false;
      if (queued) {
        queued = false;
        setTimeout(runScanNow, debounceMs);
      }
    }
  };

  // Run an initial pass immediately
  await runScanNow();

  let fsWatcher = null;
  try {
    fsWatcher = fsSync.watch(absWatch, { persistent: false }, () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        runScanNow().catch((err) => {
          if (typeof options.onError === 'function') options.onError(err);
        });
      }, debounceMs);
    });
  } catch {
    // Polling fallback still handles environments where fs.watch is unavailable
  }

  const pollTimer = setInterval(() => {
    runScanNow().catch((err) => {
      if (typeof options.onError === 'function') options.onError(err);
    });
  }, pollIntervalMs);

  return {
    watchDir: absWatch,
    statePath: path.join(absWatch, STATE_FILE),
    runScanNow,
    stop: () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(pollTimer);
      if (fsWatcher) fsWatcher.close();
    }
  };
}
