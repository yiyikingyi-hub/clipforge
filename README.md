<p align="center">
  <img src="./docs/assets/hero-banner.svg" alt="ClipForge — AI Precision Ingest & Viral Short-Video Editing Engine" width="100%" />
</p>

# ClipForge

<p align="center">
  <strong>AI Precision Ingest & Viral Short-Video Editing Engine</strong><br/>
  Turn raw articles, scripts, SRT transcripts & local footage into retention-engineered short videos — with dynamic ASS subtitles, FFmpeg render pipelines, CapCut/Jianying editable drafts, and a built-in dark-mode Web Studio.
</p>

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-web-studio">Web Studio</a> ·
  <a href="#-cli-reference">CLI Reference</a> ·
  <a href="#-programmatic-api">API</a>
</p>

<p align="center">
  <img alt="Node.js >= 20" src="https://img.shields.io/badge/node-%3E%3D20.0.0-22c55e?style=flat-square&logo=node.js&logoColor=white" />
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/dependencies-0-38bdf8?style=flat-square" />
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-f5b942?style=flat-square" />
  <img alt="CapCut & FFmpeg Ready" src="https://img.shields.io/badge/export-FFmpeg%20%7C%20CapCut%20%7C%20ASS-a78bfa?style=flat-square" />
</p>

---

## Why ClipForge?

Most automated video tools suffer from three fatal flaws: **heavy multi-GB Python/CUDA environments**, **flat slideshow output**, and **black-box rendering you cannot fine-tune**.

**ClipForge** takes a different approach:

| Capability | What ClipForge Does |
| :--- | :--- |
| **Precision Content & Media Ingest** | Ingests Markdown, TXT, URLs, and timestamped SRT transcripts; scores viral hook potential & numeric anchors; probes local video/image/audio via `ffprobe` (with zero-dependency PNG/JPEG/GIF header fallback) and supports silence-based jump-cut slicing. |
| **Viral Narrative Director** | **6 categorized retention templates** (`hook-pain-solution`, `listicle-fast`, `story-twist`, `product-launch`, `podcast-clip`, `versus-breakdown`), **3-style Viral Hook Switcher**, **Multi-Platform Publish Pack** (cover headlines, hashtags & pinned comment CTA), and Viral Readiness Score (0–100). Works with **any OpenAI-compatible LLM** **and works offline with zero API keys**. |
| **Millisecond Multi-Track Timeline** | Aligns video clips, voiceover/TTS, BGM ducking, top hook banners, and short-form dynamic subtitles into a clean, inspectable Timeline IR. |
| **Viral Dynamic ASS Subtitles** | Automatically respects platform safe areas (`9:16` TikTok/Douyin/Reels/Shorts, `16:9` YouTube/Bilibili, `1:1`), highlighting key numbers & power words in vivid color/scale. |
| **Subject & A/B-Roll Auto-Editor** | Auto-discovers mixed folders (`clipforge auto <folder>`), classifies person talking-head, portrait close-ups, action B-roll, screen demos, BGM & SFX, and alternates A-Roll/B-Roll shots with transition SFX. |
| **Multi-NLE Export & External Launch** | Compiles full `FFmpeg` MP4 filtergraphs AND exports **CapCut/Jianying drafts**, **DaVinci Resolve / FCP (`FCPXML 1.10`)**, and **Adobe Premiere Pro (`XMEML v5`)** — with local software auto-detection (`clipforge engines`), safe Jianying draft sync, external app launch, and custom CLI hooks. |
| **Aurora Dark-Mode Web Studio** | Run `clipforge studio` for a GitHub-inspired frosted-glass NLE workspace with live 60fps device previewer, drag-and-drop file ingest, 4 creator presets, scene reorder/add/delete, live ASS/SRT/FFmpeg/CapCut code viewer + single-file download, and pre-compressed Gzip responses (`< 1ms` UI TTFB). |

---

## Architecture

```mermaid
flowchart LR
  A["Raw Material\n(MD / TXT / SRT / URL)"] --> B["Precision Ingestor\n(Hook Score + Fact Anchors)"]
  M["Local Footage & BGM\n(Video / Image / Audio)"] --> I["Media Indexer\n(ffprobe + Silence Cut + Tags)"]
  B --> D["Viral Director\n(OpenAI-Compatible LLM / Offline Engine)"]
  D --> T["Smart Matcher & Multi-Track Timeline IR"]
  I --> T
  T --> S["Dynamic Subtitle Engine\n(SRT + Styled ASS)"]
  T --> F["FFmpeg Compiler\n(render.ps1 / render.sh / MP4)"]
  T --> C["CapCut / Jianying\nDraft Exporter"]
  T --> W["Local Web Studio\n(Interactive Editor)"]
```

---

## Quick Start

### Requirements
- **Node.js `>= 20.0.0`** (zero third-party runtime dependencies)
- **Optional:** `ffmpeg` & `ffprobe` in `PATH` (for direct MP4 rendering & deep media probing)
- **Optional:** Any OpenAI-compatible API key (OpenAI / DeepSeek / Qwen / Ollama)

### 1. Clone & Verify

```bash
git clone https://github.com/yiyikingyi-hub/clipforge.git
cd clipforge
npm test
```

### 2. Run the Full Pipeline in 5 Seconds (Works Offline!)

```bash
node ./bin/clipforge.mjs build ./examples/sample-brief.md \
  --out ./dist-demo \
  --template hook-pain-solution \
  --aspect 9:16 \
  --theme cyber-gold
```

This generates a complete production bundle inside `./dist-demo`:
- `brief.json` — Precision ingested segments, hook scores & extracted keywords
- `storyboard.json` — Beat-by-beat viral script, highlight words & multi-platform title hooks
- `timeline.json` — Millisecond multi-track Timeline IR (`video` / `voice` / `bgm` / `subtitles` / `overlays`)
- `subtitles.ass` & `subtitles.srt` — Safe-area dynamic keyword-highlighted subtitles
- `render.ps1` & `render.sh` — Ready-to-run FFmpeg render scripts (or add `--render` to render `output.mp4` immediately)
- `capcut-draft/` — Editable CapCut / Jianying (`剪映`) draft (`draft_content.json` + `draft_meta_info.json`)

### 3. Pair with Your Own Footage & Render MP4 Directly

```bash
node ./bin/clipforge.mjs build ./my-article.md \
  --assets ./my-footage \
  --out ./dist-video \
  --aspect 9:16 \
  --silence-cut \
  --render
```

---

## Web Studio

Launch the built-in dark-mode visual editing studio with a single command:

```bash
npm run studio
# or
node ./bin/clipforge.mjs studio --port 4173
```

Open `http://127.0.0.1:4173` in your browser to:
1. Paste any article, product brief, or SRT transcript (or click **Load Sample**).
2. Choose a viral template, aspect ratio (`9:16`, `16:9`, `1:1`), and dynamic ASS subtitle theme.
3. Review the **Viral Readiness Score (0–100)** and platform-tailored title hooks.
4. Inspect the **4-track timeline** (`VIDEO` / `VOICE` / `SUBS` / `BGM`) and edit any scene narration or duration live.
5. Export the full production bundle (including CapCut/Jianying draft + FFmpeg scripts) in one click.

---

## AI Mode (BYOK — Any OpenAI-Compatible Provider)

ClipForge works out of the box offline, and unlocks LLM script rewriting + TTS voiceover when configured via environment variables (never hardcoded):

```bash
# OpenAI
export CLIPFORGE_API_KEY="your-api-key"
export CLIPFORGE_MODEL="gpt-4o-mini"

# Or DeepSeek / Qwen / OpenRouter / Local Ollama
export CLIPFORGE_BASE_URL="https://api.deepseek.com/v1"
export CLIPFORGE_MODEL="deepseek-chat"

# Run with LLM storyboard + TTS voiceover + direct FFmpeg MP4 render
node ./bin/clipforge.mjs build ./brief.md --assets ./footage --tts --render
```

---

## CLI Reference

| Command | Description |
| :--- | :--- |
| `clipforge build <source>` | Full pipeline: ingest → viral director → timeline → ASS/SRT → FFmpeg scripts & CapCut draft |
| `clipforge ingest <source>` | Analyze Markdown/TXT/SRT/URL and optional `--assets <dir>` without building |
| `clipforge studio` | Launch local Web Studio (`--port 4173`, `--host 127.0.0.1`) |
| `clipforge templates` | List viral narrative templates, aspect presets, and ASS subtitle themes |
| `clipforge doctor` | Inspect Node.js, FFmpeg/FFprobe availability, and AI provider config |

---

## Programmatic API

ClipForge ships with full ESM exports and TypeScript declarations (`types/index.d.ts`):

```js
import {
  ingestContent,
  indexMediaDirectory,
  directStoryboard,
  buildTimeline,
  generateAss,
  compileFfmpegPlan,
  writeCapCutDraft
} from 'clipforge';

const brief = ingestContent('# Why 90% of edits feel slow\nAutomate subtitles and cuts in 30s!');
const media = await indexMediaDirectory('./assets', { detectSilence: true });
const storyboard = await directStoryboard(brief, { template: 'hook-pain-solution' });
const timeline = buildTimeline(storyboard, media, { aspect: '9:16', subtitleTheme: 'cyber-gold' });

const ass = generateAss(timeline);
const ffmpegPlan = compileFfmpegPlan(timeline, { outputPath: './out/video.mp4', assPath: './out/subtitles.ass' });
await writeCapCutDraft(timeline, './out/capcut-draft');
```

---

## Roadmap

- [ ] Beat-synced BGM cut points via audio onset detection
- [ ] Stock B-roll connector plugins (Pexels / Pixabay / local semantic vector search)
- [ ] DaVinci Resolve (FCPXML / OTIO) and Premiere Pro timeline exporters
- [ ] Local Whisper / Faster-Whisper auto-transcription adapter
- [ ] Community template marketplace & batch folder watch mode

---

## Contributing & Security

- Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on adding new viral templates, subtitle themes, or NLE exporters.
- Found a security issue? Please review [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE) © 2026 Yiyi