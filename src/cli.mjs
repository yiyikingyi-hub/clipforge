import { VERSION } from './version.mjs';
/**
 * ClipForge CLI Orchestrator
 * Commands:
 *   clipforge auto <folder>         - Auto-discover script + person/B-roll/BGM/SFX, optional Whisper + beat-sync & invoke NLE
 *   clipforge watch <dir>           - Unattended batch folder watcher for automatic multi-video production
 *   clipforge transcribe <media>    - Auto-transcribe talking-head video/audio to SRT via local Whisper or OpenAI API
 *   clipforge build <source>        - Full pipeline: ingest -> direct -> beat-sync timeline -> ASS/SRT -> all NLE formats
 *   clipforge patch <outDir>        - Apply version-checked atomic timeline edits with receipts & resync all NLE exports
 *   clipforge undo <outDir>         - Roll back the last N timeline patches and resync all NLE exports
 *   clipforge history <outDir>      - Inspect revision journal & patch history for a project directory
 *   clipforge diff <tlA> <tlB>      - Compare two timeline.json revisions structurally
 *   clipforge blueprint <subcmd>    - List built-in blueprints or extract a reusable .cfbp.json from a project/video
 *   clipforge inspect <outDir>      - Audit timeline quality (0-100) & optionally render FFmpeg contact-sheet.png
 *   clipforge ingest <source>       - Precision content & subject/media analysis
 *   clipforge engines               - Detect locally installed NLE editors & rendering engines
 *   clipforge studio                - Launch local minimalist Web Studio
 *   clipforge templates             - List built-in viral narrative templates, aspect presets & subtitle themes
 *   clipforge doctor                - Verify Node.js, FFmpeg/FFprobe, Whisper, NLE editors & AI API environment
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { ingestFromSource } from './ingest/content-ingestor.mjs';
import { indexMediaDirectory, probeBinary } from './ingest/media-indexer.mjs';
import { analyzeMediaSubjects, discoverWorkspace } from './ingest/subject-analyzer.mjs';
import { detectAudioBeats } from './ingest/beat-detector.mjs';
import { detectWhisperEngines, transcribeToSrt } from './ingest/whisper-adapter.mjs';
import { startWorkspaceWatcher } from './cli/watcher.mjs';
import { VIRAL_TEMPLATES, ASPECT_PRESETS } from './director/templates.mjs';
import { resolveAiConfig, synthesizeVoiceover } from './director/llm-client.mjs';
import { directStoryboard } from './director/script-director.mjs';
import { buildTimeline } from './editor/timeline.mjs';
import {
  applyProjectPatch,
  undoProjectPatch,
  listProjectHistory,
  diffTimelines
} from './editor/patcher.mjs';
import {
  BUILTIN_BLUEPRINTS,
  extractBlueprint,
  loadBlueprint,
  applyBlueprintToOptions,
  applyBlueprintPacingToStoryboard
} from './blueprint/blueprint.mjs';
import { inspectProjectDir } from './inspect/inspector.mjs';
import { SUBTITLE_THEMES } from './editor/subtitle-engine.mjs';
import { executeFfmpegRender } from './exporter/ffmpeg-compiler.mjs';
import { detectInstalledNles, invokeExternalNle } from './exporter/nle-bridge.mjs';
import { createStudioServer, writeProjectBundle } from './studio/server.mjs';

const USE_COLOR = !process.env.NO_COLOR && process.stdout.isTTY;
const c = {
  bold: (s) => (USE_COLOR ? `\x1b[1m${s}\x1b[0m` : s),
  dim: (s) => (USE_COLOR ? `\x1b[2m${s}\x1b[0m` : s),
  cyan: (s) => (USE_COLOR ? `\x1b[36m${s}\x1b[0m` : s),
  gold: (s) => (USE_COLOR ? `\x1b[33m${s}\x1b[0m` : s),
  green: (s) => (USE_COLOR ? `\x1b[32m${s}\x1b[0m` : s),
  red: (s) => (USE_COLOR ? `\x1b[31m${s}\x1b[0m` : s)
};

export function parseArgs(argv) {
  const positionals = [];
  const flags = {};

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx !== -1) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('-')) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else if (token.startsWith('-') && token.length === 2) {
      const shortMap = { o: 'out', t: 'template', a: 'aspect', p: 'port', e: 'engine', h: 'help', v: 'version' };
      const mapped = shortMap[token[1]] || token[1];
      const next = argv[i + 1];
      if (next && !next.startsWith('-') && mapped !== 'help' && mapped !== 'version') {
        flags[mapped] = next;
        i++;
      } else {
        flags[mapped] = true;
      }
    } else {
      positionals.push(token);
    }
  }

  return { command: positionals[0] || 'help', positionals: positionals.slice(1), flags };
}

function printHelp() {
  console.log(`
${c.bold(c.gold('ClipForge'))} ${c.dim('v' + VERSION)} — AI Agent-Ready Video Engine: Auto-Cut, Patch/Undo, Blueprints, Quality Inspect & Multi-NLE Bridge

${c.bold('USAGE')}
  clipforge <command> [options]

${c.bold('COMMANDS')}
  ${c.cyan('auto <folder>')}            Auto-discover script + person/B-roll/BGM/SFX, beat-sync & invoke external NLE
  ${c.cyan('watch <dir>')}              Watch a root folder and auto-edit every new shoot subfolder automatically
  ${c.cyan('transcribe <media>')}       Transcribe speech video/audio to timestamped SRT (local Whisper or API)
  ${c.cyan('build <source>')}           Ingest brief/SRT/URL, direct storyboard, build timeline & export all NLE formats
  ${c.cyan('patch <outDir>')}           Apply timeline edits or preview them with --dry-run
  ${c.cyan('undo <outDir>')}            Roll back patches with --steps N or preview with --dry-run
  ${c.cyan('history <outDir>')}         Inspect patch revision journal for a ClipForge project directory
  ${c.cyan('diff <tlA> <tlB>')}         Show structural diff between two timeline.json files
  ${c.cyan('blueprint <list|extract>')} List built-in styles or extract reusable .cfbp.json from a timeline/video
  ${c.cyan('inspect <outDir>')}         Audit timeline quality (0-100 score) & optionally render contact-sheet.png
  ${c.cyan('ingest <source>')}          Analyze source content & comprehensive person/shot subject tags
  ${c.cyan('engines')}                  Detect installed external editing software (FFmpeg/Jianying/CapCut/Resolve/Premiere)
  ${c.cyan('studio')}                   Launch interactive local Web Studio (default: http://127.0.0.1:4173)
  ${c.cyan('templates')}                List 6 viral templates, aspect presets, blueprints & ASS subtitle themes
  ${c.cyan('doctor')}                   Check Node.js, FFmpeg/FFprobe, Whisper, installed NLEs, and AI API config

${c.bold('OPTIONS (auto / watch / build)')}
  -o, --out <dir>          Output directory (default: ./clipforge-out)
  -t, --template <id>      hook-pain-solution | listicle-fast | story-twist | product-launch | podcast-clip | versus-breakdown
  -a, --aspect <ratio>     9:16 | 16:9 | 1:1 (default: 9:16)
  -e, --engine <name>      ffmpeg | jianying | capcut | resolve | premiere | shotcut | custom
      --blueprint <id|fp>  Apply reusable .cfbp.json blueprint (or built-in: viral-fast-cut | tech-explainer | podcast-highlight)
      --theme <id>         cyber-gold | neon-impact | minimal-clean
      --assets <dir>       Local media directory (for build command)
      --beat-sync          Snap video cut points to detected BGM audio beats (or --bpm grid)
      --bpm <number>       Fallback BPM when BGM is absent (default: 120)
      --transcribe         Auto-transcribe talking-head footage via Whisper when folder has no script
      --silence-cut        Enable FFmpeg silence detection for jump-cut slicing
      --deep-probe         Enable FFmpeg scene-cut & black-frame avoidance probing
      --launch             Launch the chosen external NLE app after exporting/syncing project
      --render             Render final MP4 immediately with local FFmpeg
      --dry-run            Preview patch, undo or external NLE invocation without applying changes
      --custom-bin <exe>   Custom external CLI editor executable (with --engine custom)
      --custom-args <csv>  Comma-separated argument template with {timeline}/{fcpxml}/{capcutDir}
      --tts                Generate scene voiceovers via OpenAI-compatible TTS API
      --offline            Force offline heuristic director
      --json               Print structured JSON summary

${c.bold('EXAMPLES')}
  clipforge auto ./my-shoot-folder --blueprint viral-fast-cut --beat-sync --engine jianying --launch
  clipforge inspect ./dist-demo --contact-sheet --json
  clipforge patch ./dist-demo --expected-revision 1 --ops '[{"op":"trim","clipId":"v-1","durationMs":2400}]'
  clipforge undo ./dist-demo --steps 1
  clipforge blueprint extract ./dist-demo --out ./my-style.cfbp.json
`);
}

export async function runCli(argv) {
  const { command, positionals, flags } = parseArgs(argv);

  if (flags.version || command === 'version') {
    console.log('clipforge/' + VERSION);
    return 0;
  }

  if (flags.help || command === 'help') {
    printHelp();
    return 0;
  }

  if (command === 'templates') {
    if (flags.json) {
      console.log(JSON.stringify({ templates: VIRAL_TEMPLATES, aspects: ASPECT_PRESETS, subtitleThemes: SUBTITLE_THEMES }, null, 2));
      return 0;
    }
    console.log(c.bold('\nViral Narrative Templates (6):'));
    for (const t of Object.values(VIRAL_TEMPLATES)) {
      console.log(`  ${c.gold(t.id.padEnd(20))} [${t.category}] ${t.nameZh} (${t.beats.length} beats, ~${t.targetDurationSec}s)`);
    }
    console.log(c.bold('\nAspect Presets:'));
    for (const a of Object.values(ASPECT_PRESETS)) {
      console.log(`  ${c.cyan(a.id.padEnd(20))} ${a.width}x${a.height} @ ${a.fps}fps — ${a.label}`);
    }
    console.log(c.bold('\nDynamic ASS Subtitle Themes:'));
    for (const [k, s] of Object.entries(SUBTITLE_THEMES)) {
      console.log(`  ${c.green(k.padEnd(20))} ${s.name}`);
    }
    console.log('');
    return 0;
  }

  if (command === 'engines') {
    const nles = await detectInstalledNles();
    if (flags.json) {
      console.log(JSON.stringify(nles, null, 2));
      return 0;
    }
    console.log(c.bold(`\nDetected Local Editing Software (${nles.platform}):\n`));
    for (const eng of Object.values(nles.engines)) {
      const status = eng.available ? c.green('READY  ') : c.gold('EXPORT ');
      const detail = eng.executable || eng.draftRoot || `Exports ${eng.exportFormat}`;
      console.log(`  ${status} ${c.cyan(eng.id.padEnd(10))} ${eng.nameZh.padEnd(32)} ${c.dim(detail)}`);
    }
    console.log('');
    return 0;
  }

  if (command === 'doctor') {
    const [ffmpeg, ffprobe, nles, whisper] = await Promise.all([
      probeBinary('ffmpeg'),
      probeBinary('ffprobe'),
      detectInstalledNles(),
      detectWhisperEngines()
    ]);
    const ai = resolveAiConfig();
    const report = {
      node: process.version,
      ffmpeg,
      ffprobe,
      whisper,
      nles: nles.engines,
      ai: { enabled: ai.enabled, baseUrl: ai.baseUrl, model: ai.model }
    };

    if (flags.json) {
      console.log(JSON.stringify(report, null, 2));
      return 0;
    }

    console.log(c.bold('\nClipForge Environment Doctor (v' + VERSION + ')\n'));
    console.log(`  Node.js   : ${c.green(process.version)}`);
    console.log(`  FFmpeg    : ${ffmpeg.available ? c.green(ffmpeg.version || ffmpeg.bin) : c.gold('Not in PATH (script & NLE project export still work)')}`);
    console.log(`  FFprobe   : ${ffprobe.available ? c.green(ffprobe.version || ffprobe.bin) : c.gold('Not in PATH (built-in header probe fallback active)')}`);
    console.log(`  Whisper   : ${whisper.local.available ? c.green(`Local (${whisper.local.preferred})`) : whisper.api.available ? c.green(`API (${whisper.api.model})`) : c.gold('Not detected (install whisper / faster-whisper or set API key)')}`);
    console.log(`  AI Engine : ${ai.enabled ? c.green(`${ai.model} @ ${ai.baseUrl}`) : c.gold('Offline Heuristic Mode (set CLIPFORGE_API_KEY or OPENAI_API_KEY for LLM)')}`);
    const detectedNames = Object.values(nles.engines).filter((e) => e.available).map((e) => e.id);
    console.log(`  NLE Apps  : ${detectedNames.length ? c.green(detectedNames.join(', ')) : c.gold('None detected locally (CapCut/FCPXML/Premiere export active)')}`);
    console.log('');
    return 0;
  }

  if (command === 'patch') {
    const projectDir = positionals[0];
    if (!projectDir) {
      console.error(c.red('Error: missing project directory. Usage: clipforge patch <outDir> --ops <json> [--file patch.json] [--expected-revision N] [--dry-run]'));
      return 1;
    }
    let payload = null;
    if (typeof flags.file === 'string') {
      payload = JSON.parse(await fs.readFile(path.resolve(flags.file), 'utf8'));
    } else if (typeof flags.ops === 'string') {
      payload = { ops: JSON.parse(flags.ops) };
    } else {
      console.error(c.red('Error: provide --ops <json-array> or --file <patch.json>.'));
      return 1;
    }
    const req = {
      ...payload,
      expectedRevision: flags['expected-revision'] !== undefined ? Number(flags['expected-revision']) : payload.expectedRevision,
      actor: typeof flags.actor === 'string' ? flags.actor : (payload.actor || 'cli'),
      reason: typeof flags.reason === 'string' ? flags.reason : (payload.reason || 'cli-patch')
    };
    const res = await applyProjectPatch(projectDir, req, { dryRun: Object.hasOwn(flags, 'dry-run') });
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return res.ok ? 0 : 1;
    }
    if (!res.ok) {
      console.error(c.red(`\n✗ Patch rejected [${res.code}]: ${res.error}\n`));
      return 1;
    }
    console.log(c.green(`\n${res.dryRun ? 'Patch preview' : '✓ Patched'} ${res.projectDir}: rev ${res.receipt.baseRevision} -> ${res.receipt.nextRevision} (${res.receipt.appliedOps.length} op(s))`));
    console.log(`  Duration Δ  : ${res.diff.durationDeltaMs >= 0 ? '+' : ''}${res.diff.durationDeltaMs}ms | Clips: ${res.diff.clipCountBefore} -> ${res.diff.clipCountAfter}`);
    console.log(res.dryRun ? '  No files changed.\n' : `  Synced NLEs : ${res.syncedFiles.join(', ')}\n`);
    return 0;
  }

  if (command === 'undo') {
    const projectDir = positionals[0];
    if (!projectDir) {
      console.error(c.red('Error: missing project directory. Usage: clipforge undo <outDir> [--steps 1] [--dry-run]'));
      return 1;
    }
    const rawSteps = flags.steps ?? '1';
    const steps = /^\d+$/.test(rawSteps) ? Number(rawSteps) : NaN;
    const res = await undoProjectPatch(projectDir, steps, { dryRun: Object.hasOwn(flags, 'dry-run') });
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return res.ok ? 0 : 1;
    }
    if (!res.ok) {
      console.error(c.gold(`\n! ${res.error}\n`));
      return 1;
    }
    if (res.dryRun) {
      console.log(`Undo preview: revision ${res.currentRevision} -> ${res.targetRevision}. No files changed.`);
      console.log(`Patches: ${res.patchIds.join(', ')}`);
      return 0;
    }
    console.log(c.green(`\n↺ Rolled back ${res.rolledBackSteps} step(s) -> restored revision ${res.restoredRevision}`));
    console.log(`  Synced NLEs : ${res.syncedFiles.join(', ')}\n`);
    return 0;
  }

  if (command === 'history') {
    const projectDir = positionals[0];
    if (!projectDir) {
      console.error(c.red('Error: missing project directory. Usage: clipforge history <outDir>'));
      return 1;
    }
    const hist = await listProjectHistory(projectDir);
    if (flags.json) {
      console.log(JSON.stringify(hist, null, 2));
      return 0;
    }
    console.log(c.bold(`\nRevision History (${hist.count} patch(es)) — ${hist.projectDir}\n`));
    if (hist.count === 0) {
      console.log(c.dim('  No patches recorded yet.\n'));
      return 0;
    }
    for (const e of hist.entries) {
      console.log(`  ${c.cyan(`rev ${e.baseRevision}->${e.nextRevision}`)}  ${c.dim(e.appliedAt)}  [${e.actor}] ${e.reason} (${e.appliedOps?.length || 0} ops)`);
    }
    console.log('');
    return 0;
  }

  if (command === 'diff') {
    const [pathA, pathB] = positionals;
    if (!pathA || !pathB) {
      console.error(c.red('Error: usage: clipforge diff <timelineA.json> <timelineB.json>'));
      return 1;
    }
    const a = JSON.parse(await fs.readFile(path.resolve(pathA), 'utf8'));
    const b = JSON.parse(await fs.readFile(path.resolve(pathB), 'utf8'));
    const diff = diffTimelines(a, b);
    if (flags.json) {
      console.log(JSON.stringify(diff, null, 2));
      return 0;
    }
    console.log(c.bold('\nTimeline Structural Diff:\n'));
    console.log(`  Revision    : ${diff.baseRevision} -> ${diff.nextRevision}`);
    console.log(`  Duration Δ  : ${diff.durationDeltaMs >= 0 ? '+' : ''}${diff.durationDeltaMs}ms`);
    console.log(`  Clips       : ${diff.clipCountBefore} -> ${diff.clipCountAfter} (added: ${diff.addedClips.length}, removed: ${diff.removedClips.length}, modified: ${diff.modifiedClips.length})`);
    console.log(`  Subtitles Δ : ${diff.subtitlesModified} cue(s) changed\n`);
    return 0;
  }

  if (command === 'blueprint') {
    const sub = positionals[0] || 'list';
    if (sub === 'list') {
      if (flags.json) {
        console.log(JSON.stringify(BUILTIN_BLUEPRINTS, null, 2));
        return 0;
      }
      console.log(c.bold('\nBuilt-in Reusable Blueprints (.cfbp.json):\n'));
      for (const bp of Object.values(BUILTIN_BLUEPRINTS)) {
        console.log(`  ${c.gold(bp.id.padEnd(20))} ${bp.nameZh} (${bp.aspect}, ${bp.subtitleTheme}, avg ${(bp.rhythm.avgClipDurationMs / 1000).toFixed(1)}s/cut)`);
      }
      console.log('');
      return 0;
    }
    if (sub === 'extract') {
      const target = positionals[1];
      if (!target) {
        console.error(c.red('Error: usage: clipforge blueprint extract <outDir|timeline.json|video.mp4> [--out style.cfbp.json]'));
        return 1;
      }
      const bp = await extractBlueprint(target, {
        id: typeof flags.id === 'string' ? flags.id : undefined,
        name: typeof flags.name === 'string' ? flags.name : undefined
      });
      const outFile = path.resolve(typeof flags.out === 'string' ? flags.out : `${bp.id}.cfbp.json`);
      await fs.writeFile(outFile, JSON.stringify(bp, null, 2), 'utf8');
      if (flags.json) {
        console.log(JSON.stringify({ outputPath: outFile, blueprint: bp }, null, 2));
        return 0;
      }
      console.log(c.green(`\n✓ Extracted reusable blueprint -> ${outFile}`));
      console.log(`  Style       : ${bp.name} (${bp.aspect}, ${bp.subtitleTheme}, avg ${(bp.rhythm.avgClipDurationMs / 1000).toFixed(2)}s/cut, beatSync=${bp.rhythm.beatSync})\n`);
      return 0;
    }
    console.error(c.red(`Unknown blueprint subcommand "${sub}". Use "list" or "extract".`));
    return 1;
  }

  if (command === 'inspect') {
    const projectDir = positionals[0];
    if (!projectDir) {
      console.error(c.red('Error: missing project directory. Usage: clipforge inspect <outDir> [--contact-sheet] [--write-report]'));
      return 1;
    }
    const report = await inspectProjectDir(projectDir, {
      contactSheet: Boolean(flags['contact-sheet']),
      writeReport: Boolean(flags['write-report'])
    });
    if (flags.json) {
      console.log(JSON.stringify(report, null, 2));
      return report.quality.passed ? 0 : 1;
    }
    const gradeColor = report.quality.grade === 'A' ? c.green : report.quality.grade === 'B' ? c.cyan : c.gold;
    console.log(c.bold(`\n🔍 ClipForge Quality Inspection — ${report.projectDir}\n`));
    console.log(`  Score       : ${gradeColor(`${report.quality.score}/100 (Grade ${report.quality.grade})`)} | Passed: ${report.quality.passed ? c.green('YES') : c.red('NO')}`);
    console.log(`  Artifacts   : ${report.artifacts.present}/${report.artifacts.total} present`);
    console.log(`  Metrics     : rev ${report.quality.metrics.revision} | ${report.quality.metrics.clipCount} clips | avg ${(report.quality.metrics.avgClipDurationMs / 1000).toFixed(2)}s/cut | ${report.quality.metrics.subtitleCount} subtitles`);
    const reading = report.quality.metrics.subtitleReadability;
    console.log(`  Reading     : peak ${reading.peakCps} chars/s | ${reading.fastSubtitles.length} over ${reading.maxCps} chars/s`);
    if (report.quality.issues.length > 0) {
      console.log(c.bold('\n  Findings:'));
      for (const iss of report.quality.issues) {
        console.log(`    [${iss.severity.toUpperCase()}] ${iss.code}: ${iss.message}`);
      }
    }
    if (report.contactSheet?.generated) {
      console.log(`  ContactSheet: ${c.green(report.contactSheet.outputPath)} (${report.contactSheet.grid})`);
    }
    console.log('');
    return report.quality.passed ? 0 : 1;
  }

  if (command === 'transcribe') {
    const mediaPath = positionals[0];
    if (!mediaPath) {
      console.error(c.red('Error: missing media file path. Usage: clipforge transcribe <video-or-audio> [options]'));
      return 1;
    }
    const res = await transcribeToSrt(mediaPath, {
      outDir: typeof flags.out === 'string' ? flags.out : undefined,
      backend: typeof flags.backend === 'string' ? flags.backend : 'auto',
      language: typeof flags.language === 'string' ? flags.language : 'auto',
      model: typeof flags.model === 'string' ? flags.model : undefined
    });
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return res.transcribed ? 0 : 1;
    }
    if (res.transcribed) {
      console.log(c.green(`\n✓ Transcribed via ${res.backend} -> ${res.srtPath}\n`));
      return 0;
    }
    console.error(c.gold(`\n! ${res.reason}\n`));
    return 1;
  }

  if (command === 'watch') {
    const watchDir = positionals[0];
    if (!watchDir) {
      console.error(c.red('Error: missing watch root directory. Usage: clipforge watch <dir> [options]'));
      return 1;
    }
    const watcher = await startWorkspaceWatcher(watchDir, {
      outRoot: typeof flags.out === 'string' ? flags.out : undefined,
      template: typeof flags.template === 'string' ? flags.template : undefined,
      aspect: typeof flags.aspect === 'string' ? flags.aspect : '9:16',
      subtitleTheme: typeof flags.theme === 'string' ? flags.theme : 'cyber-gold',
      beatSync: Boolean(flags['beat-sync']),
      bpm: flags.bpm ? Number(flags.bpm) : 120,
      transcribe: Boolean(flags.transcribe),
      silenceCut: Boolean(flags['silence-cut']),
      deepProbe: Boolean(flags['deep-probe']),
      engine: typeof flags.engine === 'string' ? flags.engine : (flags.render ? 'ffmpeg' : undefined),
      launch: Boolean(flags.launch),
      dryRun: Boolean(flags['dry-run']),
      offline: Boolean(flags.offline),
      onProcessed: (r) => {
        console.log(`${c.green('✓')} Auto-edited ${c.cyan(r.folderPath)} -> ${r.outputDir} (${r.scenes} scenes, ${r.durationSec}s)`);
      },
      onError: (err) => {
        console.error(c.red(`Watch error: ${err.message}`));
      }
    });
    console.log(c.bold(`\n👁️ ClipForge Batch Watcher active on ${c.cyan(watcher.watchDir)}`));
    console.log(c.dim('   Drop new shoot subfolders to auto-edit. Press Ctrl+C to stop.\n'));
    await new Promise(() => {});
    return 0;
  }

  if (command === 'ingest') {
    const src = positionals[0];
    if (!src) {
      console.error(c.red('Error: missing source file path or URL. Usage: clipforge ingest <source>'));
      return 1;
    }
    const brief = await ingestFromSource(src);
    const mediaRaw = flags.assets ? await indexMediaDirectory(String(flags.assets), { detectSilence: Boolean(flags['silence-cut']) }) : null;
    const media = mediaRaw ? await analyzeMediaSubjects(mediaRaw, { deepVideoProbe: Boolean(flags['deep-probe']) }) : null;

    if (flags.json) {
      console.log(JSON.stringify({ brief, media }, null, 2));
      return 0;
    }

    console.log(c.bold(`\nIngested: ${brief.title}`));
    console.log(`  Format: ${brief.format} | Language: ${brief.language} | Segments: ${brief.stats.segmentCount} | Avg Hook Score: ${c.gold(String(brief.stats.avgHookScore))}/100`);
    console.log(`  Top Keywords: ${c.cyan(brief.keywords.slice(0, 8).join(', '))}`);
    if (media) {
      console.log(c.bold(`\nSubject & Media Classification (${media.rootDir}):`));
      console.log(`  Total: ${media.summary.total} | Person Shots: ${media.subjectSummary.personAssets} | A-Roll: ${media.subjectSummary.aRollCount} | B-Roll: ${media.subjectSummary.bRollCount} | SFX: ${media.subjectSummary.sfxCount}`);
    }
    console.log('');
    return 0;
  }

  if (command === 'auto') {
    const folder = positionals[0];
    if (!folder) {
      console.error(c.red('Error: missing workspace folder. Usage: clipforge auto <folder> [options]'));
      return 1;
    }

    const outDir = path.resolve(String(flags.out || path.join(folder, 'clipforge-out')));
    let discovered = await discoverWorkspace(folder, {
      detectSilence: Boolean(flags['silence-cut']),
      deepVideoProbe: Boolean(flags['deep-probe'])
    });

    if (flags.transcribe && discovered.scriptFiles.length === 0) {
      const speechAsset = discovered.mediaIndex.assets.find(
        (a) => a.category === 'talking-head' || a.category === 'voiceover' || (a.kind === 'video' && a.hasAudio)
      );
      if (speechAsset) {
        const tr = await transcribeToSrt(speechAsset.path, { outDir: folder });
        if (tr.transcribed) {
          discovered = await discoverWorkspace(folder, {
            detectSilence: Boolean(flags['silence-cut']),
            deepVideoProbe: Boolean(flags['deep-probe'])
          });
        }
      }
    }

    const bp = typeof flags.blueprint === 'string' ? await loadBlueprint(flags.blueprint) : null;
    const autoOpts = applyBlueprintToOptions(bp, {
      template: typeof flags.template === 'string' ? flags.template : undefined,
      aspect: typeof flags.aspect === 'string' ? flags.aspect : undefined,
      subtitleTheme: typeof flags.theme === 'string' ? flags.theme : undefined,
      beatSync: flags['beat-sync'] ? true : undefined,
      bpm: flags.bpm ? Number(flags.bpm) : undefined
    });

    const storyboard = applyBlueprintPacingToStoryboard(
      await directStoryboard(discovered.brief, {
        template: autoOpts.template,
        forceOffline: Boolean(flags.offline)
      }),
      bp
    );

    if (flags.tts) {
      const voiceDir = path.join(outDir, 'voiceover');
      for (const scene of storyboard.scenes) {
        const outAudio = path.join(voiceDir, `${scene.id}.mp3`);
        await synthesizeVoiceover({ text: scene.narration, outputPath: outAudio });
        scene.audioPath = outAudio;
      }
    }

    let beatAnalysis = null;
    if (autoOpts.beatSync) {
      const bgm = discovered.mediaIndex.assets.find((a) => a.role === 'bgm') || null;
      beatAnalysis = await detectAudioBeats(bgm?.path || null, {
        durationSec: Math.max(storyboard.totalDurationSec + 5, 30),
        fallbackBpm: autoOpts.bpm || 120
      });
    }

    const timeline = buildTimeline(storyboard, discovered.mediaIndex, {
      aspect: autoOpts.aspect || '9:16',
      subtitleTheme: autoOpts.subtitleTheme || 'cyber-gold',
      bgmVolumeDb: autoOpts.bgmVolumeDb,
      beatAnalysis
    });

    const bundle = await writeProjectBundle({
      brief: discovered.brief,
      storyboard,
      timeline,
      outDir
    });

    let nleResult = null;
    const engine = typeof flags.engine === 'string' ? flags.engine : (flags.render ? 'ffmpeg' : null);
    if (engine) {
      nleResult = await invokeExternalNle({
        engine,
        bundle,
        projectTitle: storyboard.title,
        launch: Boolean(flags.launch),
        dryRun: Boolean(flags['dry-run']),
        customExecutable: typeof flags['custom-bin'] === 'string' ? flags['custom-bin'] : undefined,
        customArgs: typeof flags['custom-args'] === 'string' ? flags['custom-args'].split(',') : undefined
      });
    }

    if (flags.json) {
      console.log(JSON.stringify({
        workspaceDir: discovered.workspaceDir,
        scriptFiles: discovered.scriptFiles,
        subjectSummary: discovered.mediaIndex.subjectSummary,
        outputDir: bundle.outputDir,
        viralScore: storyboard.viralScore,
        durationSec: timeline.totalDurationSec,
        scenes: storyboard.scenes.length,
        beatSync: timeline.beatSync,
        files: bundle.files,
        nle: nleResult
      }, null, 2));
      return 0;
    }

    console.log(c.bold(`\n🤖 ClipForge Auto-Edit Complete`));
    console.log(`  Workspace   : ${discovered.workspaceDir}`);
    console.log(`  Scripts     : ${discovered.scriptFiles.length ? discovered.scriptFiles.join(', ') : '(auto-synthesized from media assets)'}`);
    console.log(`  Subjects    : ${discovered.mediaIndex.subjectSummary.totalAssets} assets (Person: ${discovered.mediaIndex.subjectSummary.personAssets}, A-Roll: ${discovered.mediaIndex.subjectSummary.aRollCount}, B-Roll: ${discovered.mediaIndex.subjectSummary.bRollCount}, SFX: ${discovered.mediaIndex.subjectSummary.sfxCount})`);
    console.log(`  Viral Score : ${c.gold(String(storyboard.viralScore.total))}/100  |  Duration: ${timeline.totalDurationSec}s  |  Scenes: ${storyboard.scenes.length}`);
    console.log(`  Output Dir  : ${c.green(bundle.outputDir)}`);
    console.log(`  Exports     : CapCut Draft + FCPXML 1.10 (Resolve) + XMEML v5 (Premiere) + ASS/SRT + FFmpeg scripts`);
    if (nleResult) {
      console.log(`  NLE Action  : ${nleResult.executed ? c.green(nleResult.message) : c.gold(nleResult.message)}`);
    }
    console.log('');
    return 0;
  }

  if (command === 'build') {
    const src = positionals[0];
    if (!src) {
      console.error(c.red('Error: missing source file path or URL. Usage: clipforge build <source> [options]'));
      return 1;
    }

    const outDir = path.resolve(String(flags.out || './clipforge-out'));
    const brief = await ingestFromSource(src);
    const mediaRaw = flags.assets
      ? await indexMediaDirectory(String(flags.assets), { detectSilence: Boolean(flags['silence-cut']) })
      : null;
    const media = mediaRaw ? await analyzeMediaSubjects(mediaRaw, { deepVideoProbe: Boolean(flags['deep-probe']) }) : null;

    const bp = typeof flags.blueprint === 'string' ? await loadBlueprint(flags.blueprint) : null;
    const buildOpts = applyBlueprintToOptions(bp, {
      template: typeof flags.template === 'string' ? flags.template : undefined,
      aspect: typeof flags.aspect === 'string' ? flags.aspect : undefined,
      subtitleTheme: typeof flags.theme === 'string' ? flags.theme : undefined,
      beatSync: flags['beat-sync'] ? true : undefined,
      bpm: flags.bpm ? Number(flags.bpm) : undefined
    });

    const storyboard = applyBlueprintPacingToStoryboard(
      await directStoryboard(brief, {
        template: buildOpts.template,
        forceOffline: Boolean(flags.offline)
      }),
      bp
    );

    if (flags.tts) {
      const voiceDir = path.join(outDir, 'voiceover');
      for (const scene of storyboard.scenes) {
        const outAudio = path.join(voiceDir, `${scene.id}.mp3`);
        await synthesizeVoiceover({ text: scene.narration, outputPath: outAudio });
        scene.audioPath = outAudio;
      }
    }

    let beatAnalysis = null;
    if (buildOpts.beatSync) {
      const bgm = media?.assets?.find((a) => a.role === 'bgm') || null;
      beatAnalysis = await detectAudioBeats(bgm?.path || null, {
        durationSec: Math.max(storyboard.totalDurationSec + 5, 30),
        fallbackBpm: buildOpts.bpm || 120
      });
    }

    const timeline = buildTimeline(storyboard, media, {
      aspect: buildOpts.aspect || '9:16',
      subtitleTheme: buildOpts.subtitleTheme || 'cyber-gold',
      bgmVolumeDb: buildOpts.bgmVolumeDb,
      beatAnalysis
    });

    const bundle = await writeProjectBundle({ brief, storyboard, timeline, outDir });

    let renderResult = null;
    if (flags.engine) {
      renderResult = await invokeExternalNle({
        engine: String(flags.engine),
        bundle,
        projectTitle: storyboard.title,
        launch: Boolean(flags.launch),
        dryRun: Boolean(flags['dry-run']),
        customExecutable: typeof flags['custom-bin'] === 'string' ? flags['custom-bin'] : undefined,
        customArgs: typeof flags['custom-args'] === 'string' ? flags['custom-args'].split(',') : undefined
      });
    } else if (flags.render) {
      renderResult = await executeFfmpegRender(bundle.ffmpegPlan);
    }

    if (flags.json) {
      console.log(JSON.stringify({
        outputDir: bundle.outputDir,
        mode: storyboard.mode,
        viralScore: storyboard.viralScore,
        durationSec: timeline.totalDurationSec,
        scenes: storyboard.scenes.length,
        subtitles: timeline.tracks.subtitles.length,
        files: bundle.files,
        render: renderResult
      }, null, 2));
      return 0;
    }

    console.log(c.bold(`\n⚡ ClipForge Build Complete`));
    console.log(`  Title       : ${c.cyan(storyboard.title)}`);
    console.log(`  Director    : ${storyboard.mode} (${storyboard.templateId})`);
    console.log(`  Viral Score : ${c.gold(String(storyboard.viralScore.total))}/100  |  Duration: ${timeline.totalDurationSec}s  |  Scenes: ${storyboard.scenes.length}  |  Subtitles: ${timeline.tracks.subtitles.length}`);
    console.log(`  Output Dir  : ${c.green(bundle.outputDir)}`);
    console.log(`  Artifacts   : ${bundle.files.join(', ')}`);
    if (renderResult) {
      const msg = renderResult.message || (renderResult.rendered ? `Rendered -> ${renderResult.outputPath}` : renderResult.reason);
      console.log(`  NLE/Render  : ${renderResult.executed || renderResult.rendered ? c.green(msg) : c.gold(msg)}`);
    } else {
      console.log(`  Next Step   : Run ${c.cyan('render.ps1')} / import ${c.cyan('capcut-draft/')} / ${c.cyan('timeline.fcpxml')} / ${c.cyan('premiere-project.xml')}`);
    }
    console.log('');
    return 0;
  }

  if (command === 'studio') {
    const port = flags.port ? Number(flags.port) : 4173;
    const host = typeof flags.host === 'string' ? flags.host : '127.0.0.1';
    const studio = await createStudioServer({ host, port });
    console.log(c.bold(`\n🎬 ClipForge Studio v${VERSION} running at ${c.cyan(studio.url)}`));
    console.log(c.dim('   Press Ctrl+C to stop the server.\n'));
    await new Promise(() => {});
    return 0;
  }

  console.error(c.red(`Unknown command "${command}". Run "clipforge --help" for usage.`));
  return 1;
}
