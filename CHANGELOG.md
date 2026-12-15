# Changelog

All notable changes to **ClipForge** will be documented in this file.

## [0.4.0] - 2026-12-15

### Added
- **BGM Beat-Onset Detector & Cut Snapping (`src/ingest/beat-detector.mjs`)**: Decodes local BGM via FFmpeg to 8kHz mono PCM, computes half-wave rectified energy flux and adaptive peak picking to estimate BPM and beat timestamps, with deterministic BPM grid fallback; Timeline IR v1.2 snaps cut boundaries onto BGM beats (`--beat-sync`, `--bpm`).
- **Whisper Speech-to-SRT Adapter (`src/ingest/whisper-adapter.mjs` & `clipforge transcribe`)**: Auto-detects local `whisper`, `faster-whisper`, and `whisper-cli` (whisper.cpp) binaries plus BYOK OpenAI-compatible `/audio/transcriptions` API via native `FormData` + `fetch`, enabling zero-script auto-editing from raw talking-head video (`--transcribe`).
- **Unattended Batch Folder Watcher (`src/cli/watcher.mjs` & `clipforge watch <dir>`)**: Watches a root workspace directory with debounced `fs.watch` + polling fallback, automatically editing each new/updated shoot subfolder and persisting signatures in `.clipforge-processed.json`.
- **Web Studio v0.4 & Visual Assets**: Added BGM Beat-Sync toggle & BPM selector to the minimalist Web Studio, plus animated vector workflow preview (`docs/assets/workflow-demo.svg`) and expanded automated test suite to 25 passing tests.

## [0.3.0] - 2026-12-15

### Added
- **Subject & Comprehensive Asset Recognition (`src/ingest/subject-analyzer.mjs`)**: Automatically classifies person/talking-head, portrait close-ups, action B-roll, screen demos, graphics, voiceovers, BGM, and SFX; infers shot size (`closeup` / `medium` / `wide` / `screen`), camera angle (`front` / `side` / `over-shoulder` / `top-down`), and energy level; optional FFmpeg scene-cut & black-frame avoidance probing.
- **One-Command Auto-Edit Workspace (`clipforge auto <folder>`)**: Drop scripts/SRT + footage + BGM + SFX into one folder to auto-discover scripts, classify all subjects, sequence A-Roll/B-Roll cutaways with SFX transitions, and invoke your chosen editor.
- **Multi-NLE Exporters & Bridge (`fcpxml-exporter.mjs` + `nle-bridge.mjs`)**:
  - **FCPXML 1.10** (`timeline.fcpxml`) for DaVinci Resolve & Final Cut Pro;
  - **XMEML v5** (`premiere-project.xml`) for Adobe Premiere Pro, Shotcut & Kdenlive;
  - **Local NLE Auto-Detection (`clipforge engines`)**: Detects FFmpeg, Jianying Pro, CapCut, DaVinci Resolve, Adobe Premiere Pro, Shotcut, and Blender;
  - **Safe Draft Sync & External Launch**: Safely copies drafts into a unique folder inside Jianying/CapCut draft roots, launches installed desktop NLEs, or runs custom external CLI hooks with `{timeline}`/`{fcpxml}`/`{capcutDir}` placeholders.
- **Web Studio v0.3 Panels**: Added one-click mixed-folder auto-edit input, **Subject & Media Asset Library** tab, **External NLE Dispatch Center** tab, and live preview/download for `timeline.fcpxml` & `premiere-project.xml`.

## [0.2.0] - 2026-12-15

### Added
- **6 Categorized Viral Templates**: Added `product-launch`, `podcast-clip`, and `versus-breakdown` alongside `hook-pain-solution`, `story-twist`, and `listicle-fast` under 4 creator categories (`growth`, `narrative`, `launch`, `podcast`).
- **3-Style Viral Hook Switcher**: Automatically generates 3 hook variants (Data Shock, Contrarian Twist, Original Punchline) with one-click application to Scene 1.
- **Multi-Platform Publish Pack**: Generates cover headline mockup copy, platform titles, hashtags, and high-conversion pinned comment copy.
- **v2 Precision Content & Media Ingest**: Readability-style HTML extraction, boundary-aware bilingual keyword segmentation, SRT fragmented cue coalescing (`coalesceSrtCues`), bigram near-duplicate & noise filtering, bounded-concurrency media indexing, mtime cache, and zero-dependency WebP (`VP8`/`VP8L`/`VP8X`) dimension reading.
- **Aurora + Micro-Grid Web Studio**: Redesigned GitHub Dark/Linear glassmorphic UI with 4 built-in creator presets, drag-and-drop local file import, live device previewer (60fps motion simulation, 1x/1.25x/1.5x playback, safe-area guides), scene reorder/add/delete, live ASS/SRT/FFmpeg/CapCut source viewer with one-click download, and pre-compressed Gzip server (`< 1ms` HTML TTFB, `~5ms` end-to-end planning).

## [0.1.0] - 2026-12-15

### Added
- **Precision Content Ingestor**: Markdown, plain text, HTML/URL, and timestamped SRT transcript parsing with hook potential scoring, numeric anchor extraction, and bilingual (`zh`/`en`) keyword mining.
- **Precision Media Indexer**: Recursive video/image/audio indexing with `ffprobe` probing, zero-dependency PNG/JPEG/GIF dimension fallback, silence-based active segment calculation, and sidecar `asset-tags.json` support.
- **Viral Director Engine**: 3 retention-tested templates (`hook-pain-solution`, `story-twist`, `listicle-fast`), Viral Readiness Score breakdown, multi-platform title generator, OpenAI-compatible LLM & TTS adapter, and zero-key offline heuristic mode.
- **Smart Matcher & Multi-Track Timeline IR**: Semantic visual asset matching with diversity scoring, kinetic card fallback, millisecond-precision 4-track timeline (`video`, `voice`, `bgm`, `subtitles` + `overlays`).
- **Dynamic ASS & SRT Subtitle Engine**: Platform safe-area presets (`9:16`, `16:9`, `1:1`), 3 stylized ASS themes (`cyber-gold`, `neon-impact`, `minimal-clean`), automatic keyword color/scale emphasis, and top hook banner styling.
- **Dual Exporter**: Complex `FFmpeg` filtergraph compiler (`render.ps1`, `render.sh`, direct MP4 rendering) and **CapCut / Jianying (`剪映`)** compatible draft exporter (`draft_content.json` + `draft_meta_info.json`).
- **Local Web Studio & CLI**: Zero-dependency dark NLE-inspired visual studio (`clipforge studio`) and full CLI (`build`, `ingest`, `templates`, `doctor`).
- **TypeScript Declarations & Test Suite**: Complete `types/index.d.ts` and 17 automated unit & end-to-end integration tests.