<p align="center">
  <img src="./docs/assets/hero-banner.svg" alt="ClipForge — Open-Source AI Subject Auto-Recognition & Multi-NLE Video Editing Engine" width="100%" />
</p>

<h1 align="center">ClipForge</h1>

<p align="center">
  <strong>Zero-dependency AI short-video engine that turns scripts, SRTs, and raw footage folders into editable multi-track timelines.</strong>
</p>

<p align="center">
  <a href="https://github.com/yiyikingyi-hub/clipforge/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/yiyikingyi-hub/clipforge/actions/workflows/ci.yml/badge.svg" />
  </a>
  <a href="https://github.com/yiyikingyi-hub/clipforge/releases/latest">
    <img alt="Release" src="https://img.shields.io/github/v/release/yiyikingyi-hub/clipforge?style=flat&color=2563eb" />
  </a>
  <a href="https://github.com/yiyikingyi-hub/clipforge/stargazers">
    <img alt="Stars" src="https://img.shields.io/github/stars/yiyikingyi-hub/clipforge?style=flat&color=eab308" />
  </a>
  <img alt="Node >= 20" src="https://img.shields.io/badge/node-%3E%3D20-22c55e?style=flat" />
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/dependencies-0-18181b?style=flat" />
  <a href="./LICENSE">
    <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-71717a?style=flat" />
  </a>
</p>

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#multi-nle-bridge">Multi-NLE Bridge</a> ·
  <a href="#web-studio">Web Studio</a> ·
  <a href="#cli-reference">CLI</a> ·
  <a href="#programmatic-api">API</a>
</p>

---

## Why ClipForge?

Most automated video tools force you into **multi-GB Python/CUDA stacks**, output **flat slideshows**, and lock you into **uneditable black-box MP4s**.

**ClipForge** is built on pure Node.js (`0` runtime dependencies): drop a folder of raw footage and notes, and get a retention-structured **5-track timeline** ready for **FFmpeg**, **CapCut / Jianying**, **DaVinci Resolve**, **Final Cut Pro**, or **Adobe Premiere Pro**.

| Feature | Typical AI Video Scripts | ClipForge v0.4 |
| :--- | :--- | :--- |
| **Runtime Footprint** | 2–5 GB Python + PyTorch/CUDA | **Zero runtime dependencies** (Node.js 20+, ~99 kB tarball) |
| **Subject & Speech Awareness** | Random clip concatenation | **Auto-classifies person close-ups, talking-head, B-roll, screen demos, BGM & SFX + Whisper SRT** |
| **Editing Rhythm** | Flat slideshow pacing | **BGM beat-onset snapping (`--beat-sync`), A/B-Roll alternation, 6 templates & SFX transitions** |
| **Editability** | Black-box MP4 only | **Editable drafts: CapCut/Jianying + FCPXML 1.10 + Premiere XMEML v5 + FFmpeg** |
| **External NLE & Batch Watch** | Manual copy/import | **Auto-detects NLEs, syncs drafts, launches apps, custom CLI hooks & `clipforge watch`** |
| **Offline & BYOK** | Hard-locked to paid cloud API | **Works 100% offline (~5ms) or BYOK OpenAI / DeepSeek / Qwen / Ollama** |

---

## Live Workflow Preview

<p align="center">
  <img src="./docs/assets/workflow-demo.svg" alt="ClipForge v0.4 Beat-Synced Multi-Track Pipeline" width="100%" />
</p>

---

## Architecture

```mermaid
flowchart LR
  IN["Mixed Folder / MD / SRT / URL"] --> SUB["Content & Subject Analyzer\n(Person · Shot Size · Angle · SFX)"]
  SUB --> DIR["Viral Script Director\n(6 Templates · Offline or BYOK LLM)"]
  DIR --> TL["A/B-Roll Matcher & 5-Track Timeline IR\n(Video · Voice · Subs · SFX · BGM)"]
  TL --> ASS["Dynamic ASS & SRT Engine"]
  TL --> BR["Multi-NLE Bridge"]
  BR --> FF["FFmpeg MP4 / Scripts"]
  BR --> CC["CapCut / Jianying Draft Sync"]
  BR --> DR["DaVinci Resolve / FCP (FCPXML 1.10)"]
  BR --> PR["Premiere Pro / Shotcut (XMEML v5)"]
  TL --> ST["Local Web Studio"]
```

---

## Quick Start

### Prerequisites
- **Node.js `>= 20.0.0`**
- **Optional:** `ffmpeg` & `ffprobe` in `PATH` (for direct MP4 rendering and deep scene/silence probing)
- **Optional:** Any OpenAI-compatible API key (works out of the box offline)

### 1. Clone & Verify

```bash
git clone https://github.com/yiyikingyi-hub/clipforge.git
cd clipforge
npm test
```

### 2. One-Command Mixed Folder Auto-Edit (Recommended)

Drop your script (`.md` / `.txt` / `.srt`), person shots, screen recordings, B-roll, BGM, and transition SFX into a single folder:

```bash
# Auto-discover everything, snap cuts to BGM beats, sync to Jianying draft box & open
node ./bin/clipforge.mjs auto ./my-shoot-folder --out ./dist --beat-sync --engine jianying --launch

# Unattended batch watch mode: drop new shoot folders to auto-edit automatically
node ./bin/clipforge.mjs watch ./incoming-shoots --out ./rendered --beat-sync --engine ffmpeg

# Auto-transcribe a raw talking-head video into SRT via local Whisper or OpenAI API
node ./bin/clipforge.mjs transcribe ./host_talking.mp4 --language zh
```

### 3. Build from a Single Script or Article (Zero Footage Required)

```bash
node ./bin/clipforge.mjs build ./examples/sample-brief.md \
  --out ./dist-demo \
  --template hook-pain-solution \
  --aspect 9:16 \
  --theme cyber-gold
```

Every build produces a complete, inspectable production bundle:

| Artifact | Purpose |
| :--- | :--- |
| `storyboard.json` / `timeline.json` | Full viral storyboard & millisecond-precision 5-track Timeline IR |
| `subtitles.ass` / `subtitles.srt` | Platform safe-area dynamic subtitles with keyword highlight styling |
| `render.ps1` / `render.sh` | Cross-platform FFmpeg render scripts (`-14 LUFS` audio + Ken Burns + ASS burn-in) |
| `capcut-draft/` | Editable CapCut / Jianying draft (`draft_content.json` + `draft_meta_info.json`) |
| `timeline.fcpxml` | Standards-compliant **FCPXML 1.10** for DaVinci Resolve & Final Cut Pro |
| `premiere-project.xml` | Standards-compliant **XMEML v5** for Adobe Premiere Pro, Shotcut & Kdenlive |

---

## Multi-NLE Bridge

Detect locally installed editing software and dispatch timelines directly:

```bash
# Scan local FFmpeg, Jianying Pro, CapCut, DaVinci Resolve, Premiere Pro, Shotcut & Blender
node ./bin/clipforge.mjs engines

# Export FCPXML 1.10 and launch DaVinci Resolve
node ./bin/clipforge.mjs auto ./my-shoot-folder --engine resolve --launch

# Invoke any custom external CLI editor/renderer safely via placeholders
node ./bin/clipforge.mjs auto ./my-shoot-folder \
  --engine custom \
  --custom-bin /path/to/editor \
  --custom-args "--import,{fcpxml},--out,{outputDir}"
```

> **Safety first:** Syncing to Jianying/CapCut always creates a brand-new unique folder (`ClipForge_<slug>_<timestamp>`) and never overwrites existing user drafts. External commands use strict `execFile`/`spawn` argument arrays with zero shell concatenation.

---

## Web Studio

Launch the built-in local Web Studio:

```bash
npm run studio
# Open http://127.0.0.1:4173
```

- **Two Clean Modes**: Switch between **Script / SRT Input** (with 4 starter presets & drag-and-drop import) and **Single-Folder Auto-Edit** (auto-recognizing subjects, shots & SFX).
- **Interactive Multi-Track Editing**: Reorder, add, edit, or delete scenes; switch between 3 generated viral opening hooks; inspect recognized person/B-roll assets.
- **Live Device Previewer**: Real-time `9:16`, `16:9`, and `1:1` stage preview with safe-area guides, motion simulation, and variable playback speed.
- **External NLE Dispatch**: One-click FFmpeg MP4 render, Jianying/CapCut draft sync, FCPXML/Premiere XML export, or custom CLI hook execution.

---

## CLI Reference

| Command | Description |
| :--- | :--- |
| `clipforge auto <folder>` | Auto-discover scripts + person/B-roll/BGM/SFX assets, optional `--beat-sync`/`--transcribe` & invoke NLE |
| `clipforge watch <dir>` | Watch a root folder and auto-edit every new shoot subfolder automatically |
| `clipforge transcribe <media>` | Transcribe speech video/audio to timestamped SRT (local Whisper CLI or OpenAI API) |
| `clipforge build <source>` | Ingest Markdown/TXT/SRT/URL, direct storyboard & export all NLE formats |
| `clipforge engines` | Detect locally installed editing engines & NLE paths |
| `clipforge ingest <source>` | Run precision content & subject analysis without building |
| `clipforge studio` | Launch local Web Studio (`--port 4173`, `--host 127.0.0.1`) |
| `clipforge templates` | List all 6 viral templates, aspect presets & ASS subtitle themes |
| `clipforge doctor` | Verify Node.js, FFmpeg/FFprobe, installed NLEs & AI configuration |

<details>
<summary><strong>AI Provider Configuration (BYOK — OpenAI / DeepSeek / Qwen / Ollama)</strong></summary>

ClipForge runs offline by default. Set environment variables to enable LLM storyboard rewriting and TTS voiceover (never hardcode keys):

```bash
# OpenAI
export CLIPFORGE_API_KEY="your-api-key"
export CLIPFORGE_MODEL="gpt-4o-mini"

# DeepSeek / Qwen / OpenRouter / Local Ollama
export CLIPFORGE_BASE_URL="https://api.deepseek.com/v1"
export CLIPFORGE_MODEL="deepseek-chat"

# Run with LLM director + TTS voiceover + FFmpeg MP4 render
node ./bin/clipforge.mjs auto ./my-shoot-folder --tts --engine ffmpeg --render
```

</details>

---

## Programmatic API

Full ESM exports with bundled TypeScript declarations ([types/index.d.ts](./types/index.d.ts)):

```js
import {
  discoverWorkspace,
  directStoryboard,
  buildTimeline,
  writeProjectBundle,
  invokeExternalNle
} from 'clipforge';

const ws = await discoverWorkspace('./my-shoot-folder', { detectSilence: true });
const storyboard = await directStoryboard(ws.brief, { template: 'hook-pain-solution' });
const timeline = buildTimeline(storyboard, ws.mediaIndex, { aspect: '9:16', subtitleTheme: 'cyber-gold' });
const bundle = await writeProjectBundle({ brief: ws.brief, storyboard, timeline, outDir: './dist' });

await invokeExternalNle({ engine: 'jianying', bundle, projectTitle: storyboard.title });
```

---

## Roadmap

- [x] Precision content ingest (Markdown, HTML, SRT coalescing, hook scoring & deduplication)
- [x] Subject & person auto-recognition + A/B-Roll SFX timeline sequencing
- [x] Multi-NLE exporters: FFmpeg, CapCut/Jianying, DaVinci Resolve (`FCPXML 1.10`) & Premiere Pro (`XMEML v5`)
- [x] Local NLE auto-detection, safe draft sync & custom external CLI bridge
- [x] Audio beat-onset detection & BPM cut snapping (`--beat-sync`)
- [x] Local Whisper / Faster-Whisper / whisper.cpp & OpenAI API speech-to-SRT adapter (`clipforge transcribe`)
- [x] Unattended batch folder watch mode (`clipforge watch`)
- [ ] Optional stock B-roll & semantic vector search plugin hooks
- [ ] OpenTimelineIO (OTIO) exporter & community template marketplace

---

## Contributing & Security

- Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) for adding templates, subtitle themes, or NLE adapters.
- Security reports: please follow [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE) © 2026 Yiyi