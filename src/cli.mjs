/**
 * ClipForge CLI Orchestrator
 * Commands:
 *   clipforge build <source>   - Full pipeline: ingest -> direct -> timeline -> ASS/SRT -> FFmpeg & CapCut export
 *   clipforge ingest <source>  - Precision content & media analysis
 *   clipforge studio           - Launch local dark-mode visual Web Studio
 *   clipforge templates        - List built-in viral narrative templates, aspect presets & subtitle themes
 *   clipforge doctor           - Verify Node.js, FFmpeg/FFprobe & AI API environment
 */

import path from 'node:path';
import { ingestFromSource } from './ingest/content-ingestor.mjs';
import { indexMediaDirectory, probeBinary } from './ingest/media-indexer.mjs';
import { VIRAL_TEMPLATES, ASPECT_PRESETS } from './director/templates.mjs';
import { resolveAiConfig, synthesizeVoiceover } from './director/llm-client.mjs';
import { directStoryboard } from './director/script-director.mjs';
import { buildTimeline } from './editor/timeline.mjs';
import { SUBTITLE_THEMES } from './editor/subtitle-engine.mjs';
import { executeFfmpegRender } from './exporter/ffmpeg-compiler.mjs';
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

/**
 * Simple zero-dependency argument parser.
 * @param {string[]} argv
 */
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
      const shortMap = { o: 'out', t: 'template', a: 'aspect', p: 'port', h: 'help', v: 'version' };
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
${c.bold(c.gold('ClipForge'))} ${c.dim('v0.2.0')} — AI Precision Ingest & Viral Short-Video Editing Engine

${c.bold('USAGE')}
  clipforge <command> [options]

${c.bold('COMMANDS')}
  ${c.cyan('build <source>')}       Ingest brief/SRT/URL, direct viral storyboard, build timeline & export bundle
  ${c.cyan('ingest <source>')}      Analyze source content (hook scores, keywords, segments) & optional media dir
  ${c.cyan('studio')}               Launch interactive local Web Studio (default: http://127.0.0.1:4173)
  ${c.cyan('templates')}            List viral templates, aspect ratios, and dynamic ASS subtitle themes
  ${c.cyan('doctor')}               Check Node.js, FFmpeg, FFprobe, and AI API configuration

${c.bold('OPTIONS (build)')}
  -o, --out <dir>          Output directory (default: ./clipforge-out)
  -t, --template <id>      hook-pain-solution | listicle-fast | story-twist | product-launch | podcast-clip | versus-breakdown
  -a, --aspect <ratio>     9:16 | 16:9 | 1:1 (default: 9:16)
      --theme <id>         cyber-gold | neon-impact | minimal-clean
      --assets <dir>       Local media directory (videos, images, BGM audio)
      --silence-cut        Enable FFmpeg silence detection for smart jump-cut slicing
      --tts                Generate scene voiceovers via OpenAI-compatible TTS API
      --render             Execute local FFmpeg immediately to render output.mp4
      --offline            Force offline heuristic director even when API key is set
      --json               Print structured JSON summary

${c.bold('EXAMPLES')}
  clipforge build ./examples/sample-brief.md --out ./dist-video --aspect 9:16
  clipforge build ./podcast.srt --assets ./footage --template podcast-clip --render
  clipforge studio --port 4173
`);
}

/**
 * Run the CLI with an argv array (without node & script path).
 * @param {string[]} argv
 * @returns {Promise<number>}
 */
export async function runCli(argv) {
  const { command, positionals, flags } = parseArgs(argv);

  if (flags.version || command === 'version') {
    console.log('clipforge/0.2.0');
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
    console.log(c.bold('\nViral Narrative Templates:'));
    for (const t of Object.values(VIRAL_TEMPLATES)) {
      console.log(`  ${c.gold(t.id.padEnd(20))} ${t.nameZh} (${t.beats.length} beats, ~${t.targetDurationSec}s)`);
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

  if (command === 'doctor') {
    const ffmpeg = await probeBinary('ffmpeg');
    const ffprobe = await probeBinary('ffprobe');
    const ai = resolveAiConfig();
    const report = {
      node: process.version,
      ffmpeg,
      ffprobe,
      ai: { enabled: ai.enabled, baseUrl: ai.baseUrl, model: ai.model }
    };

    if (flags.json) {
      console.log(JSON.stringify(report, null, 2));
      return 0;
    }

    console.log(c.bold('\nClipForge Environment Doctor\n'));
    console.log(`  Node.js   : ${c.green(process.version)}`);
    console.log(`  FFmpeg    : ${ffmpeg.available ? c.green(ffmpeg.version || ffmpeg.bin) : c.gold('Not in PATH (script & CapCut export still work)')}`);
    console.log(`  FFprobe   : ${ffprobe.available ? c.green(ffprobe.version || ffprobe.bin) : c.gold('Not in PATH (built-in header probe fallback active)')}`);
    console.log(`  AI Engine : ${ai.enabled ? c.green(`${ai.model} @ ${ai.baseUrl}`) : c.gold('Offline Heuristic Mode (set CLIPFORGE_API_KEY or OPENAI_API_KEY for LLM)')}`);
    console.log('');
    return 0;
  }

  if (command === 'ingest') {
    const src = positionals[0];
    if (!src) {
      console.error(c.red('Error: missing source file path or URL. Usage: clipforge ingest <source>'));
      return 1;
    }
    const brief = await ingestFromSource(src);
    const media = flags.assets ? await indexMediaDirectory(String(flags.assets), { detectSilence: Boolean(flags['silence-cut']) }) : null;

    if (flags.json) {
      console.log(JSON.stringify({ brief, media }, null, 2));
      return 0;
    }

    console.log(c.bold(`\nIngested: ${brief.title}`));
    console.log(`  Format: ${brief.format} | Language: ${brief.language} | Segments: ${brief.stats.segmentCount} | Avg Hook Score: ${c.gold(String(brief.stats.avgHookScore))}/100`);
    console.log(`  Top Keywords: ${c.cyan(brief.keywords.slice(0, 8).join(', '))}`);
    console.log(c.bold('\nTop 3 Viral Hook Candidates:'));
    for (const h of brief.topHooks) {
      console.log(`  [${c.gold(String(h.hookScore))}] ${h.text}`);
    }
    if (media) {
      console.log(c.bold(`\nIndexed Media (${media.rootDir}):`));
      console.log(`  Total: ${media.summary.total} (videos: ${media.summary.videos}, images: ${media.summary.images}, audio: ${media.summary.audios})`);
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
    const media = flags.assets
      ? await indexMediaDirectory(String(flags.assets), { detectSilence: Boolean(flags['silence-cut']) })
      : null;

    const storyboard = await directStoryboard(brief, {
      template: typeof flags.template === 'string' ? flags.template : undefined,
      forceOffline: Boolean(flags.offline)
    });

    // Optional TTS voiceover generation per scene
    if (flags.tts) {
      const voiceDir = path.join(outDir, 'voiceover');
      for (const scene of storyboard.scenes) {
        const outAudio = path.join(voiceDir, `${scene.id}.mp3`);
        await synthesizeVoiceover({ text: scene.narration, outputPath: outAudio });
        scene.audioPath = outAudio;
      }
    }

    const timeline = buildTimeline(storyboard, media, {
      aspect: typeof flags.aspect === 'string' ? flags.aspect : '9:16',
      subtitleTheme: typeof flags.theme === 'string' ? flags.theme : 'cyber-gold'
    });

    const bundle = await writeProjectBundle({ brief, storyboard, timeline, outDir });

    let renderResult = null;
    if (flags.render) {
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
      console.log(`  FFmpeg      : ${renderResult.rendered ? c.green(`Rendered -> ${renderResult.outputPath}`) : c.gold(renderResult.reason)}`);
    } else {
      console.log(`  Next Step   : Run ${c.cyan('render.ps1')} / ${c.cyan('render.sh')} or import ${c.cyan('capcut-draft/')} into Jianying/CapCut.`);
    }
    console.log('');
    return 0;
  }

  if (command === 'studio') {
    const port = flags.port ? Number(flags.port) : 4173;
    const host = typeof flags.host === 'string' ? flags.host : '127.0.0.1';
    const studio = await createStudioServer({ host, port });
    console.log(c.bold(`\n🎬 ClipForge Studio running at ${c.cyan(studio.url)}`));
    console.log(c.dim('   Press Ctrl+C to stop the server.\n'));
    await new Promise(() => {});
    return 0;
  }

  console.error(c.red(`Unknown command "${command}". Run "clipforge --help" for usage.`));
  return 1;
}
