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
  <a href="#ai-agent-skill-codex--claude-code--cursor">Agent Skill</a> ·
  <a href="#template--blueprint-gallery">Templates</a> ·
  <a href="#atomic-patch-undo--quality-inspect">Patch &amp; Inspect</a> ·
  <a href="#multi-nle-bridge">Multi-NLE Bridge</a> ·
  <a href="#cli-reference">CLI</a>
</p>

---

## Try a first edit

With Node.js 20 or newer, run `npm run studio` from this checkout and open the printed URL. Choose **一键体验** to build a sample timeline offline. No API key or footage is required. Missing visuals use motion cards. MP4 rendering requires FFmpeg.

1. Select a VIDEO clip to adjust its duration or edit the narration in the storyboard.
2. Choose **另存草稿** to start autosaving this project in your browser. Return to the same address and port, select the draft and click **打开**.
3. Choose **导出全套工程** for subtitles and editable projects. If you changed the source script, choose **开始智能剪辑** to generate a new storyboard.

Drafts contain script text, storyboard edits, settings and local media paths. Opening one reindexes the media and rebuilds the timeline. Clearing site data removes drafts. Export important work separately and delete drafts on shared devices.

### Rearrange shots

- Drag a VIDEO clip to the left or right half of another clip. A gold marker shows the insertion point. Alternatively, focus a clip with Tab and press Alt + Left or Right. The storyboard arrows also work on touch screens.
- Select a shot and choose **复制镜头** to insert an editable copy immediately after it. The copy has its own narration, duration and motion settings. Rebuilding can rematch footage and snap cuts to beats.
- **撤销 / 重做** undo and redo the last 30 moves, duplications, additions and deletions. Edited text follows its shot when a move is undone. This history excludes text and duration edits and resets on a new plan, draft restore or page reload. Download any MP4 you want to keep before editing.

### Preview and download MP4 in Studio

1. Install FFmpeg with libass, libx264 and AAC support. Check `ffmpeg -version` and restart Studio.
2. Generate a timeline from the sample or local media. In **生成 MP4**, choose **快速** and click **生成视频**. The quick render is 540×960 for portrait or 960×540 for landscape. Use **取消** to cancel.
3. Check pacing and captions in the player. Select **原尺寸** and render again for the full frame size. Click **下载原尺寸 MP4** before editing or closing the page. A timeline without audio assets has a silent audio track.

Only the current result is retained in the browser. Studio renders locally, one job at a time, with a five-minute timeout. Rebuild expired timelines. For longer projects or systems without FFmpeg, export the project and run the scripts on a machine with FFmpeg.

## Why ClipForge?

Most automated video tools force you into **multi-GB Python/CUDA stacks**, output **flat slideshows**, and lock you into **uneditable black-box MP4s**.

**ClipForge** is built on pure Node.js (`0` runtime dependencies): drop a folder of raw footage and notes, and get a retention-structured **5-track timeline** ready for **FFmpeg**, **CapCut / Jianying**, **DaVinci Resolve**, **Final Cut Pro**, or **Adobe Premiere Pro**.

| Feature | Typical AI Video Scripts | ClipForge v0.10 |
| :--- | :--- | :--- |
| **Runtime Footprint** | 2–5 GB Python + PyTorch/CUDA | **Zero runtime dependencies** (Node.js 20+, ~124 kB tarball) |
| **AI Assistant Native** | Manual CLI memorization | **Built-in `SKILL.md` + `AGENTS.md` for Codex CLI, Claude Code & Cursor** |
| **Incremental Editing** | Re-run entire pipeline blindly | **Version-checked atomic `patch`, `diff`, receipts & one-command `undo`** |
| **Reusable Styles** | Hardcoded one-off presets | **Shareable `.cfbp.json` Blueprints extracted from any timeline or video** |
| **Pre-Flight QA** | Blind export, broken subtitles | **0–100 Quality Inspector (`inspect`) + FFmpeg `contact-sheet.png` visual grid** |
| **Editability & Multi-NLE** | Black-box MP4 only | **CapCut/Jianying + DaVinci (`FCPXML 1.10`) + Premiere (`XMEML v5`) + FFmpeg** |
| **Offline & BYOK** | Hard-locked to paid cloud API | **Works 100% offline (~5ms) or BYOK OpenAI / DeepSeek / Qwen / Ollama** |

---

## AI Agent Skill (Codex / Claude Code / Cursor)

ClipForge ships with a native agent workflow guide at [`skills/clipforge/SKILL.md`](./skills/clipforge/SKILL.md) and [`AGENTS.md`](./AGENTS.md). Point **OpenAI Codex CLI**, **Claude Code**, **Cursor**, or **Antigravity** at this repo and ask in plain language:

> *"Scan `./my-shoot`, assemble a 9:16 beat-synced cut using `viral-fast-cut`, run quality inspection, tighten Scene 1 to 2.4s if the hook is slow, and export an editable Jianying + DaVinci timeline."*

Your AI assistant will follow a deterministic, reversible loop: **Discover → Assemble → Inspect → Surgical Patch / Undo → Multi-NLE Sync**.

---

## Template & Blueprint Gallery

<p align="center">
  <img src="./docs/assets/templates-gallery.svg" alt="ClipForge 6 Viral Narrative Templates & Reusable Blueprints Gallery" width="100%" />
</p>

Extract any winning timeline—or reference `.mp4`—into a portable **ClipForge Blueprint (`.cfbp.json`)** and reuse the exact pacing, A/B-Roll ratio, motion rhythm, and subtitle aesthetic on future shoots:

```bash
# List built-in blueprints (viral-fast-cut, tech-explainer, podcast-highlight)
node ./bin/clipforge.mjs blueprint list

# Extract a reusable style blueprint from a project dir, timeline.json, or reference video
node ./bin/clipforge.mjs blueprint extract ./dist-demo --out ./my-style.cfbp.json

# Apply it to your next shoot
node ./bin/clipforge.mjs auto ./next-shoot --blueprint ./my-style.cfbp.json --out ./next-out
```

---

## Atomic Patch, Undo & Quality Inspect

Edit generated timelines like versioned code—every change is **revision-checked**, emits a **structured receipt**, saves a **rollback snapshot** under `.clipforge/history/`, and automatically re-syncs ASS/SRT, FFmpeg scripts, CapCut drafts, FCPXML, and Premiere XML:

```bash
# 1. Audit timeline quality (0–100 score + optional FFmpeg keyframe contact sheet)
node ./bin/clipforge.mjs inspect ./dist-demo --contact-sheet --write-report

# 2. Apply atomic surgical edits with optimistic revision locking
node ./bin/clipforge.mjs patch ./dist-demo \
  --expected-revision 1 \
  --actor codex \
  --reason "Tighten opening hook and lower BGM" \
  --ops '[{"op":"trim","clipId":"v-1","durationMs":2400},{"op":"set-bgm","volumeDb":-18,"ducking":true}]'

# 3. Review revision journal or roll back cleanly in one command
node ./bin/clipforge.mjs history ./dist-demo
node ./bin/clipforge.mjs undo ./dist-demo --steps 1
```

**Preview edits with v0.10.0 or later.** Earlier versions can apply edits even with `--dry-run`. Add `--dry-run --json` to the patch command above and check `diff` and the proposed `timeline`. No files or history are written. To apply, remove `--dry-run` and keep the same `--expected-revision` to catch intervening edits.

For `trim`, use non-negative source times in milliseconds. For example, `"inMs": 500, "outMs": 2500` selects two seconds. When changing only `inMs`, leave at least 400 ms before the existing out-point. Invalid times reject the entire patch with `INVALID_OP`.

### Subtitle timing and readability

`inspect --json` lists fast cues by ID, start time and visible characters per second in
`quality.metrics.subtitleReadability`. The advisory limits are 9 for Chinese and 20 for other languages, excluding whitespace. Speed alone does not lower the grade. Invalid or out-of-project times fail inspection.

Redistribute existing cues by text length without changing the video or subtitle text. This replaces manual timing within the selection. Omit `sceneId` for the entire project. Use the current revision and a scene ID from `timeline.json`.

```bash
node ./bin/clipforge.mjs inspect ./dist-demo --json
node ./bin/clipforge.mjs patch ./dist-demo --expected-revision 1 --ops '[{"op":"retime-subtitles","sceneId":"scene-1"}]'
node ./bin/clipforge.mjs undo ./dist-demo --steps 1 --dry-run --json
```

**Undo preview requires v0.9.0 or newer.** Older versions can undo real edits even with `--dry-run`. Check `currentRevision`, `targetRevision` and `patchIds` before removing `--dry-run` to apply. `--steps` defaults to 1 and must be a positive integer within the available history. If you see `HISTORY_CONFLICT`, check `clipforge history ./dist-demo` against `timeline.json` before retrying.

---

## Live Workflow Preview

<p align="center">
  <img src="./docs/assets/workflow-demo.svg" alt="ClipForge Beat-Synced Multi-Track Pipeline" width="100%" />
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

Select a VIDEO clip with a click or the keyboard, enter a target duration (1.2–20 seconds) and apply it. Studio rebuilds the tracks and returns to the selected shot. Beat sync can move the final cut.

- For a slideshow, place stills in your assets folder and use `--assets <dir>`. FFmpeg applies the pan or zoom once per shot. Image inputs, including GIFs, use only the first frame. Convert animations to video first to preserve their motion.
- Use `build --assets <dir> --deep-probe` with FFmpeg to detect black intervals. The matcher prefers uninterrupted footage. If no clean interval is long enough, FFmpeg holds the last frame of the longest clean interval. Fully black sources are skipped when another visual is available. If all sources are black, replace them before export.
- FFmpeg lowers background music during voice clips with an actual `audioPath` when BGM ducking is enabled. Text alone does not trigger ducking. Use the `set-bgm` patch with `ducking: false` to disable it.
- Repeated indexing in the same process shares up to 2,000 metadata probes. Check `summary.cacheHits` and `summary.cacheMisses` on the media index. Separate CLI processes start cold.

Launch the built-in local Web Studio:

```bash
npm run studio
# Open http://127.0.0.1:4173
```

- **Two Clean Modes**: Switch between **Script / SRT Input** (with 4 starter presets & drag-and-drop import) and **Single-Folder Auto-Edit** (auto-recognizing subjects, shots & SFX).
- **Interactive Multi-Track Editing**: Reorder, add, edit, or delete scenes; switch between 3 generated viral opening hooks; inspect recognized person/B-roll assets; live quality score pill & one-click `.cfbp.json` blueprint export.
- **Live Device Previewer**: Real-time `9:16`, `16:9`, and `1:1` stage preview with safe-area guides, motion simulation, and variable playback speed.
- **External NLE Dispatch**: One-click FFmpeg MP4 render, Jianying/CapCut draft sync, FCPXML/Premiere XML export, or custom CLI hook execution.

---

## CLI Reference

| Command | Description |
| :--- | :--- |
| `clipforge auto <folder>` | Auto-discover scripts + person/B-roll/BGM/SFX assets, apply `--blueprint`/`--beat-sync`/`--transcribe` & invoke NLE |
| `clipforge watch <dir>` | Watch a root folder and auto-edit every new shoot subfolder automatically |
| `clipforge transcribe <media>` | Transcribe speech video/audio to timestamped SRT (local Whisper CLI or OpenAI API) |
| `clipforge build <source>` | Ingest Markdown/TXT/SRT/URL, direct storyboard & export all NLE formats |
| `clipforge patch <outDir>` | Apply version-checked atomic ops (`trim`/`split`/`swap-asset`/`update-subtitle`/`set-bgm`/`set-theme`) & resync NLEs |
| `clipforge undo <outDir>` | Roll back the last N patches from `.clipforge/history/` and resync all exports |
| `clipforge history <outDir>` | Print revision journal & patch receipts for a project directory |
| `clipforge diff <tlA> <tlB>` | Compare two `timeline.json` revisions structurally |
| `clipforge blueprint <list\|extract>` | List built-in styles or extract reusable `.cfbp.json` from a timeline or reference video |
| `clipforge inspect <outDir>` | Audit timeline quality (`0–100`) & optionally generate FFmpeg `contact-sheet.png` |
| `clipforge engines` | Detect locally installed editing engines & NLE paths |
| `clipforge ingest <source>` | Run precision content & subject analysis without building |
| `clipforge studio` | Launch local Web Studio (`--port 4173`, `--host 127.0.0.1`) |
| `clipforge templates` | List all 6 viral templates, aspect presets & ASS subtitle themes |
| `clipforge doctor` | Verify Node.js, FFmpeg/FFprobe, Whisper, installed NLEs & AI configuration |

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
- [x] Native AI Agent Skill (`SKILL.md` / `AGENTS.md`), versioned Timeline Patch/Undo, Reusable Blueprints (`.cfbp.json`) & Quality Inspector (`clipforge inspect`)
- [ ] Optional stock B-roll & semantic vector search plugin hooks
- [ ] OpenTimelineIO (OTIO) exporter & community blueprint registry

---

## Contributing & Security

- Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) for adding templates, subtitle themes, or NLE adapters.
- Security reports: please follow [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE) © 2026 Yiyi
