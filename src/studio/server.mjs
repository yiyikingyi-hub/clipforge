import { VERSION } from '../version.mjs';
/**
 * ClipForge Local Web Studio HTTP Server (v0.3 — Auto-Workspace + Subject Analysis + Multi-NLE Bridge)
 * Zero external dependencies:
 * - Pre-renders and pre-compresses (gzip) Studio HTML into memory for <1ms TTFB
 * - Exposes /api/engines (auto-detects local FFmpeg/Jianying/CapCut/Resolve/Premiere/Shotcut/Blender)
 * - Exposes /api/auto-folder (one-click mixed workspace auto-discovery: script + person/B-roll/BGM/SFX)
 * - Exposes /api/invoke-nle (export + trigger FFmpeg render, sync to Jianying/CapCut, or launch external NLE)
 * - Streams live ASS / SRT / FFmpeg / CapCut / FCPXML / Premiere XML previews alongside Timeline IR
 */

import { createMp4Renderer } from './mp4.mjs';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { ingestContent } from '../ingest/content-ingestor.mjs';
import { indexMediaDirectory, probeBinary } from '../ingest/media-indexer.mjs';
import { analyzeMediaSubjects, discoverWorkspace } from '../ingest/subject-analyzer.mjs';
import { detectAudioBeats } from '../ingest/beat-detector.mjs';
import { detectWhisperEngines } from '../ingest/whisper-adapter.mjs';
import { VIRAL_TEMPLATES, TEMPLATE_CATEGORIES, ASPECT_PRESETS } from '../director/templates.mjs';
import { directStoryboard, evaluateViralScore } from '../director/script-director.mjs';
import { resolveAiConfig } from '../director/llm-client.mjs';
import { buildTimeline } from '../editor/timeline.mjs';
import { SUBTITLE_THEMES, generateAss, generateSrt } from '../editor/subtitle-engine.mjs';
import { compileFfmpegPlan } from '../exporter/ffmpeg-compiler.mjs';
import { buildCapCutDraft, writeCapCutDraft } from '../exporter/capcut-exporter.mjs';
import { buildFcpxml, buildPremiereXml, writeNleProjectFiles } from '../exporter/fcpxml-exporter.mjs';
import { detectInstalledNles, invokeExternalNle } from '../exporter/nle-bridge.mjs';
import { applyTimelinePatch } from '../editor/patcher.mjs';
import {
  BUILTIN_BLUEPRINTS,
  extractBlueprintFromTimeline,
  loadBlueprint,
  applyBlueprintToOptions,
  applyBlueprintPacingToStoryboard
} from '../blueprint/blueprint.mjs';
import { inspectTimelineQuality } from '../inspect/inspector.mjs';
import { renderStudioHtml } from './ui.mjs';

const gzipAsync = promisify(zlib.gzip);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BUILTIN_SAMPLES = {
  'ai-tool': {
    id: 'ai-tool',
    label: 'AI 开源爆款',
    category: 'growth',
    recommendedTemplate: 'hook-pain-solution',
    content: null
  },
  'podcast-srt': {
    id: 'podcast-srt',
    label: '播客 SRT 切片',
    category: 'podcast',
    recommendedTemplate: 'podcast-clip',
    content: `1
00:00:00,000 --> 00:00:02,100
其实 90% 的独立开发者做开源

2
00:00:02,250 --> 00:00:04,100
第一天就输在没人看得懂你的工具！

3
00:00:04,900 --> 00:00:08,200
你写了 5000 行很牛的底层代码，但 README 里全是枯燥参数。

4
00:00:09,000 --> 00:00:12,400
真正让项目一周破千 Star 的秘密，是一条 45 秒直击痛点的演示短视频！

5
00:00:13,200 --> 00:00:16,800
用 ClipForge 直接导入播客字幕，30 秒自动合并碎片句子、提取金句并卡好高亮字幕。

6
00:00:17,500 --> 00:00:21,000
你平时刷 GitHub，会因为一个 30 秒演示视频直接点 Star 吗？评论区聊聊！`
  },
  'product-launch': {
    id: 'product-launch',
    label: '新品炸场发布',
    category: 'launch',
    recommendedTemplate: 'product-launch',
    content: `# 零依赖开源神器发布：30 秒把素材文件夹自动剪成爆款短视频！

> 告别 4 小时手工剪辑，今天开源的 **ClipForge v0.3** 自动识别人物特写、口播主镜、空镜与音效，一键直出 MP4 或拉起剪映、达芬奇、Premiere！

## 旧流程 vs 新范式
传统自动剪辑脚本动辄安装 3GB Python 依赖，出片像呆板 PPT，更致命的是导出成片后完全改不了。

## 三大核心突破
- **人物与全方位素材自动识别**：自动区分人物口播主镜、特写、动作空镜、产品录屏、BGM 与转场音效，按 A/B-Roll 电影感节奏自动交替混剪。
- **6 大爆款结构模板**：覆盖干货科普、新品宣发、播客 SRT 切片与对比测评，内置 60fps 实时预览监视器。
- **全生态外部剪辑软件联动**：支持本机 FFmpeg 一键出片、自动写入剪映专业版草稿箱，并同步导出达芬奇 FCPXML 1.10 与 Premiere XML！

## 免费开源
MIT 协议完全免费，零第三方依赖，支持 OpenAI、DeepSeek 与本地 Ollama。去 GitHub 给 **ClipForge** 点个 Star 立刻体验！`
  },
  'story-twist': {
    id: 'story-twist',
    label: '反转案例复盘',
    category: 'narrative',
    recommendedTemplate: 'story-twist',
    content: `# 花了 2 个月精剪的视频只有 300 播放，改了前 3 秒播放暴涨 80 倍！

> 为什么画面越精致、转场越炫酷的干货视频，完播率反而越惨？

## 冲突升级
很多团队把 80% 精力耗在片头动画和调色上，前 5 秒还没讲到观众关心的问题，75% 的人就已经划走了。

## 关键反转
后来我们做了一组 50 条视频的 A/B 实测：砍掉冗长片头，直接在前 3 秒用人物特写抛出反常识结论和数据锚点，平均每 4 秒在人物主镜与产品 B-Roll 间切换，结果完播率从 11% 直接拉升到 46%！

## 底层方法论
短视频的核心不是炫技，而是**信息密度 × A/B-Roll 节奏卡点 × 视觉锚点**。把这套规则模板化、自动化之后，普通人也能稳定产出高留存内容。

## 互动
你觉得一条爆款视频最重要的是「前 3 秒钩子」还是「画面质感」？评论区投出你的答案！`
  }
};

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 5 * 1024 * 1024) {
      throw new Error('Request payload exceeds 5MB limit.');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function sendJson(req, res, status, payload, startTime) {
  const rawBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  const elapsedMs = (performance.now() - startTime).toFixed(2);
  const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip');

  if (acceptsGzip && rawBuf.length > 1024) {
    const compressed = await gzipAsync(rawBuf, { level: 4 });
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      'Content-Length': compressed.length,
      'X-Response-Time': `${elapsedMs}ms`,
      'Cache-Control': 'no-store'
    });
    res.end(compressed);
    return;
  }

  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': rawBuf.length,
    'X-Response-Time': `${elapsedMs}ms`,
    'Cache-Control': 'no-store'
  });
  res.end(rawBuf);
}

function buildLivePreviews(timeline) {
  const srt = generateSrt(timeline);
  const ass = generateAss(timeline);
  const ffmpeg = compileFfmpegPlan(timeline, {
    outputPath: './output.mp4',
    assPath: './subtitles.ass'
  });
  const capcut = buildCapCutDraft(timeline);
  const fcpxml = buildFcpxml(timeline);
  const premiereXml = buildPremiereXml(timeline);

  return {
    srt,
    ass,
    ffmpegPs1: ffmpeg.powershellScript,
    ffmpegSh: ffmpeg.bashScript,
    capcutJson: JSON.stringify(capcut.draftContent, null, 2),
    fcpxml,
    premiereXml
  };
}

export async function writeProjectBundle(params) {
  const absOut = path.resolve(params.outDir);
  await fs.mkdir(absOut, { recursive: true });

  const storyboardPath = path.join(absOut, 'storyboard.json');
  const timelinePath = path.join(absOut, 'timeline.json');
  const srtPath = path.join(absOut, 'subtitles.srt');
  const assPath = path.join(absOut, 'subtitles.ass');
  const mp4Path = path.join(absOut, 'output.mp4');
  const shPath = path.join(absOut, 'render.sh');
  const ps1Path = path.join(absOut, 'render.ps1');
  const capcutDir = path.join(absOut, 'capcut-draft');

  const srt = generateSrt(params.timeline);
  const ass = generateAss(params.timeline);
  const ffmpegPlan = compileFfmpegPlan(params.timeline, {
    outputPath: mp4Path,
    assPath
  });

  const [, , , , , , , nleFiles] = await Promise.all([
    fs.writeFile(storyboardPath, JSON.stringify(params.storyboard, null, 2), 'utf8'),
    fs.writeFile(timelinePath, JSON.stringify(params.timeline, null, 2), 'utf8'),
    fs.writeFile(srtPath, srt, 'utf8'),
    fs.writeFile(assPath, ass, 'utf8'),
    fs.writeFile(shPath, ffmpegPlan.bashScript, 'utf8'),
    fs.writeFile(ps1Path, ffmpegPlan.powershellScript, 'utf8'),
    writeCapCutDraft(params.timeline, capcutDir),
    writeNleProjectFiles(params.timeline, absOut)
  ]);

  if (params.brief) {
    await fs.writeFile(path.join(absOut, 'brief.json'), JSON.stringify(params.brief, null, 2), 'utf8');
  }

  return {
    outputDir: absOut,
    mp4Path,
    assPath,
    srtPath,
    ffmpegPlan,
    capcutDir,
    fcpxmlPath: nleFiles.fcpxmlPath,
    premiereXmlPath: nleFiles.premiereXmlPath,
    files: [
      'storyboard.json',
      'timeline.json',
      'subtitles.srt',
      'subtitles.ass',
      'render.ps1',
      'render.sh',
      'timeline.fcpxml',
      'premiere-project.xml',
      'capcut-draft/draft_content.json',
      'capcut-draft/draft_meta_info.json'
    ]
  };
}

export async function createStudioServer(options = {}) {
  const host = options.host || '127.0.0.1';
  const port = options.port ?? 4173;
  const exportBaseDir = path.resolve(options.exportBaseDir || path.join(process.cwd(), 'clipforge-exports'));

  const mp4 = createMp4Renderer();
  const htmlRawBuf = Buffer.from(renderStudioHtml(), 'utf8');
  const htmlGzipBuf = await gzipAsync(htmlRawBuf, { level: 6 });

  const samplePath = path.resolve(__dirname, '../../examples/sample-brief.md');
  const fileSample = await fs.readFile(samplePath, 'utf8').catch(
    () => '# 为什么 90% 的短视频创作者都在浪费时间？\n\n手动切素材、对字幕、找节奏太耗时了！\n只需一键接入 ClipForge，30秒自动完成爆款分镜、高亮字幕和剪映草稿导出。'
  );

  const samples = {
    ...BUILTIN_SAMPLES,
    'ai-tool': { ...BUILTIN_SAMPLES['ai-tool'], content: fileSample }
  };

  probeBinary('ffmpeg').catch(() => {});

  const server = http.createServer(async (req, res) => {
    const startTime = performance.now();
    try {
      const url = new URL(req.url || '/', `http://${host}:${port}`);

      if (req.method === 'GET' && url.pathname === '/') {
        const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip');
        const elapsedMs = (performance.now() - startTime).toFixed(2);
        if (acceptsGzip) {
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Encoding': 'gzip',
            'Content-Length': htmlGzipBuf.length,
            'X-Response-Time': `${elapsedMs}ms`
          });
          res.end(htmlGzipBuf);
        } else {
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Length': htmlRawBuf.length,
            'X-Response-Time': `${elapsedMs}ms`
          });
          res.end(htmlRawBuf);
        }
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/status') {
        const aiCfg = resolveAiConfig();
        const [ffmpeg, whisper] = await Promise.all([probeBinary('ffmpeg'), detectWhisperEngines()]);
        await sendJson(req, res, 200, {
          name: 'ClipForge Studio',
          version: VERSION,
          ai: { enabled: aiCfg.enabled, model: aiCfg.model, baseUrl: aiCfg.baseUrl },
          ffmpeg,
          whisper
        }, startTime);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/engines') {
        const nles = await detectInstalledNles();
        await sendJson(req, res, 200, nles, startTime);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/catalog') {
        await sendJson(req, res, 200, {
          categories: TEMPLATE_CATEGORIES,
          templates: VIRAL_TEMPLATES,
          aspects: ASPECT_PRESETS,
          subtitleThemes: SUBTITLE_THEMES,
          blueprints: BUILTIN_BLUEPRINTS,
          samples: Object.values(samples).map((s) => ({
            id: s.id,
            label: s.label,
            category: s.category,
            recommendedTemplate: s.recommendedTemplate
          }))
        }, startTime);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/blueprints') {
        await sendJson(req, res, 200, { blueprints: BUILTIN_BLUEPRINTS }, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/blueprint/extract') {
        const body = await readJsonBody(req);
        if (!body.timeline) {
          await sendJson(req, res, 400, { error: 'timeline is required.' }, startTime);
          return;
        }
        const blueprint = extractBlueprintFromTimeline(body.timeline, {
          id: body.id,
          name: body.name,
          description: body.description
        });
        await sendJson(req, res, 200, { blueprint }, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/inspect') {
        const body = await readJsonBody(req);
        if (!body.timeline) {
          await sendJson(req, res, 400, { error: 'timeline is required.' }, startTime);
          return;
        }
        const quality = inspectTimelineQuality(body.timeline);
        await sendJson(req, res, 200, { quality }, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/patch') {
        const body = await readJsonBody(req);
        if (!body.timeline || !Array.isArray(body.ops)) {
          await sendJson(req, res, 400, { error: 'timeline and ops array are required.' }, startTime);
          return;
        }
        const patched = applyTimelinePatch(body.timeline, {
          expectedRevision: body.expectedRevision,
          actor: body.actor || 'studio-user',
          reason: body.reason || 'studio-patch',
          ops: body.ops
        });
        if (!patched.ok) {
          await sendJson(req, res, 409, patched, startTime);
          return;
        }
        const previews = buildLivePreviews(patched.timeline);
        const quality = inspectTimelineQuality(patched.timeline);
        await sendJson(req, res, 200, {
          ...patched,
          previews,
          quality
        }, startTime);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/sample') {
        const presetId = url.searchParams.get('id') || 'ai-tool';
        const chosen = samples[presetId] || samples['ai-tool'];
        await sendJson(req, res, 200, chosen, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/auto-folder') {
        const body = await readJsonBody(req);
        if (!body.workspaceDir) {
          await sendJson(req, res, 400, { error: 'workspaceDir is required.' }, startTime);
          return;
        }
        const discovered = await discoverWorkspace(body.workspaceDir, {
          detectSilence: Boolean(body.detectSilence),
          deepVideoProbe: Boolean(body.deepVideoProbe)
        });
        const bp = body.blueprint ? (typeof body.blueprint === 'string' ? await loadBlueprint(body.blueprint) : body.blueprint) : null;
        const merged = applyBlueprintToOptions(bp, {
          template: body.template,
          aspect: body.aspect,
          subtitleTheme: body.subtitleTheme,
          beatSync: body.beatSync !== undefined ? Boolean(body.beatSync) : undefined,
          bpm: body.bpm ? Number(body.bpm) : undefined
        });
        const storyboard = applyBlueprintPacingToStoryboard(
          await directStoryboard(discovered.brief, {
            template: merged.template,
            speechRate: body.speechRate ? Number(body.speechRate) : undefined,
            forceOffline: Boolean(body.forceOffline)
          }),
          bp
        );
        const beatAnalysis = merged.beatSync
          ? await detectAudioBeats(discovered.mediaIndex.assets.find((a) => a.role === 'bgm')?.path || null, {
              durationSec: Math.max(storyboard.totalDurationSec + 5, 30),
              fallbackBpm: merged.bpm || 120
            })
          : null;
        const timeline = buildTimeline(storyboard, discovered.mediaIndex, {
          aspect: merged.aspect || '9:16',
          subtitleTheme: merged.subtitleTheme || 'cyber-gold',
          bgmVolumeDb: merged.bgmVolumeDb,
          beatAnalysis
        });
        const previews = buildLivePreviews(timeline);
        const quality = inspectTimelineQuality(timeline);
        const computeMs = Number((performance.now() - startTime).toFixed(2));
        await sendJson(req, res, 200, {
          workspaceDir: discovered.workspaceDir,
          scriptFiles: discovered.scriptFiles,
          brief: discovered.brief,
          mediaIndex: discovered.mediaIndex,
          storyboard,
          timeline,
          renderId: mp4.remember(timeline),
          previews,
          quality,
          computeMs
        }, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/plan') {
        const body = await readJsonBody(req);
        const brief = ingestContent(body.content || '', {
          source: 'studio-input',
          format: body.format || undefined
        });
        const mediaRaw = body.assetsDir ? await indexMediaDirectory(body.assetsDir) : null;
        const mediaIndex = mediaRaw ? await analyzeMediaSubjects(mediaRaw) : null;
        const bp = body.blueprint ? (typeof body.blueprint === 'string' ? await loadBlueprint(body.blueprint) : body.blueprint) : null;
        const merged = applyBlueprintToOptions(bp, {
          template: body.template,
          aspect: body.aspect,
          subtitleTheme: body.subtitleTheme,
          beatSync: body.beatSync !== undefined ? Boolean(body.beatSync) : undefined,
          bpm: body.bpm ? Number(body.bpm) : undefined
        });
        const storyboard = applyBlueprintPacingToStoryboard(
          await directStoryboard(brief, {
            template: merged.template,
            speechRate: body.speechRate ? Number(body.speechRate) : undefined,
            forceOffline: Boolean(body.forceOffline)
          }),
          bp
        );
        const beatAnalysis = merged.beatSync
          ? await detectAudioBeats(mediaIndex?.assets?.find((a) => a.role === 'bgm')?.path || null, {
              durationSec: Math.max(storyboard.totalDurationSec + 5, 30),
              fallbackBpm: merged.bpm || 120
            })
          : null;
        const timeline = buildTimeline(storyboard, mediaIndex, {
          aspect: merged.aspect || '9:16',
          subtitleTheme: merged.subtitleTheme || 'cyber-gold',
          bgmVolumeDb: merged.bgmVolumeDb,
          beatAnalysis
        });
        const previews = buildLivePreviews(timeline);
        const quality = inspectTimelineQuality(timeline);
        const computeMs = Number((performance.now() - startTime).toFixed(2));
        await sendJson(req, res, 200, { brief, mediaIndex, storyboard, timeline, renderId: mp4.remember(timeline), previews, quality, computeMs }, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/rebuild') {
        const body = await readJsonBody(req);
        const mediaRaw = body.assetsDir ? await indexMediaDirectory(body.assetsDir) : null;
        const mediaIndex = mediaRaw ? await analyzeMediaSubjects(mediaRaw) : body.mediaIndex || null;
        const storyboard = body.storyboard;
        if (!Array.isArray(storyboard?.scenes) || !storyboard.scenes.length) {
          await sendJson(req, res, 400, { error: 'At least one scene is required.' }, startTime);
          return;
        }
        const durationMs = storyboard.scenes.reduce((sum, scene) =>
          sum + Math.max(1200, Math.round((scene.estimatedDurationSec || 3.5) * 1000)), 0);
        storyboard.totalDurationSec = durationMs / 1000;
        if (body.brief) {
          storyboard.viralScore = evaluateViralScore(storyboard.scenes, body.brief);
        }
        const beatAnalysis = body.beatSync
          ? await detectAudioBeats(mediaIndex?.assets?.find((a) => a.role === 'bgm')?.path || null, {
              durationSec: Math.max(storyboard?.totalDurationSec || 30, 30),
              fallbackBpm: body.bpm ? Number(body.bpm) : 120
            })
          : null;
        const timeline = buildTimeline(storyboard, mediaIndex, {
          aspect: body.aspect || '9:16',
          subtitleTheme: body.subtitleTheme || 'cyber-gold',
          beatAnalysis
        });
        const previews = buildLivePreviews(timeline);
        const quality = inspectTimelineQuality(timeline);
        const computeMs = Number((performance.now() - startTime).toFixed(2));
        await sendJson(req, res, 200, { storyboard, mediaIndex, timeline, renderId: mp4.remember(timeline), previews, quality, computeMs }, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/mp4') {
        const result = await mp4.serve(await readJsonBody(req), res);
        if (result && !res.destroyed && !res.headersSent) {
          await sendJson(req, res, result.status, { error: result.error }, startTime);
        }
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/export') {
        const body = await readJsonBody(req);
        const slug = `project-${Date.now()}`;
        const outDir = path.join(exportBaseDir, slug);
        const bundle = await writeProjectBundle({
          brief: body.brief,
          storyboard: body.storyboard,
          timeline: body.timeline,
          outDir
        });
        const computeMs = Number((performance.now() - startTime).toFixed(2));
        await sendJson(req, res, 200, { outputDir: bundle.outputDir, files: bundle.files, computeMs }, startTime);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/invoke-nle') {
        const body = await readJsonBody(req);
        if (!body.timeline || !body.storyboard) {
          await sendJson(req, res, 400, { error: 'storyboard and timeline are required.' }, startTime);
          return;
        }
        const slug = `nle-${body.engine || 'ffmpeg'}-${Date.now()}`;
        const outDir = path.join(exportBaseDir, slug);
        const bundle = await writeProjectBundle({
          brief: body.brief,
          storyboard: body.storyboard,
          timeline: body.timeline,
          outDir
        });
        const nleResult = await invokeExternalNle({
          engine: body.engine || 'ffmpeg',
          bundle,
          projectTitle: body.storyboard.title,
          launch: Boolean(body.launch),
          dryRun: Boolean(body.dryRun),
          customExecutable: body.customExecutable || undefined,
          customArgs: Array.isArray(body.customArgs) ? body.customArgs : undefined
        });
        const computeMs = Number((performance.now() - startTime).toFixed(2));
        await sendJson(req, res, 200, { outputDir: bundle.outputDir, files: bundle.files, nle: nleResult, computeMs }, startTime);
        return;
      }

      await sendJson(req, res, 404, { error: 'Not found' }, startTime);
    } catch (err) {
      await sendJson(req, res, 500, { error: err instanceof Error ? err.message : String(err) }, startTime);
    }
  });

  await new Promise((resolve) => server.listen(port, host, resolve));
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;

  return {
    server,
    host,
    port: actualPort,
    url: `http://${host}:${actualPort}`,
    close: () => new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())))
  };
}
