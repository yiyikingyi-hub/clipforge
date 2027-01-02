# Changelog

All notable changes to **ClipForge** will be documented in this file.

## [0.10.1] - 2027-01-02

- Fixed trim operations that could save null or reversed source timestamps. Preview and apply now reject invalid values before writing files. Moving only the in-point must leave at least 400 ms before the existing out-point.
- 修复裁剪可能写入空时间戳或颠倒素材入点与出点的问题。预览和应用均会在写入前拒绝无效参数。仅移动入点时，须在原出点前保留至少 400 毫秒。

## [0.10.0] - 2027-01-01

- Preview edits with `clipforge patch <outDir> --ops '<json>' --dry-run --json` or `applyProjectPatch(dir, request, { dryRun: true })`. Inspect the proposed timeline and diff without changing exports or history. Revision checks still apply. Upgrade first because earlier versions could apply edits despite the flag.
- 新增剪辑预览。升级后在 `patch` 命令中加入 `--dry-run --json` 可查看预期时间轴与差异，保留版本冲突检查，不写入导出文件或历史记录。旧版可能会忽略该参数并实际修改工程。

## [0.9.0] - 2026-12-31

- Preview undo with `clipforge undo <outDir> --dry-run --json` or `undoProjectPatch(dir, steps, { dryRun: true })`. Earlier versions could perform a real undo when given this flag.
- Reject invalid or excessive step counts and mismatched revision history before writing. Keep the journal intact if export synchronization fails.
- 撤销前可预览当前版本、目标版本和补丁 ID。旧版会忽略 `--dry-run` 并直接撤销，请先升级。
- 当步数无效、超出历史范围或版本记录不匹配时停止撤销。导出同步失败时保留撤销日志。

## [0.8.0] - 2026-12-31

### Studio 镜头编辑
- 拖动 VIDEO 轨镜头调整顺序，或聚焦后用 Alt + 左右方向键移动。选中镜头可复制到下一镜。
- 支持撤销和重做最近 30 次排序、复制、新增和删除操作。撤销移动时保留随后编辑的旁白，重建失败时保留历史。
- 修复编辑后分镜总时长未刷新的问题。重建会同步更新字幕、旁白和画面时间。

### Studio shot editing
- Drag VIDEO clips to reorder them or use Alt + Left/Right on a focused clip. Duplicate a shot next to the original.
- Undo and redo up to 30 structural edits per session. Undoing a move preserves later narration edits. A failed rebuild does not consume history.
- Recalculate storyboard duration after edits and rebuild the video, voice and subtitle tracks together.

## [0.7.0] - 2026-12-31

### Studio 成片预览与下载
- 在 Studio 里直接生成、播放、下载 MP4，可选快速预览或原尺寸。使用本机 FFmpeg，无需上传素材。
- 支持取消渲染。编辑分镜后清除旧视频，避免误下载。请在继续编辑前保存需要的版本。
- 需要支持 libass、libx264 和 AAC 的 FFmpeg。单个任务限时 5 分钟，长片可使用工程导出的脚本。

### Studio MP4 preview and download
- Render, play and download quick or full-size MP4 files directly in Studio with local FFmpeg.
- Cancel an active render. Editing a scene clears the previous result, so download any version you want to keep first.
- Requires FFmpeg with libass, libx264 and AAC support. Use the exported scripts for renders longer than five minutes.

## [0.6.1] - 2026-12-31

### 图片切换修复
- 修复 FFmpeg 导出时第一张图片持续过久、遮住后续镜头的问题。平移和缩放现在按分镜时长执行一次。
- 已经生成的渲染脚本需要重新导出。GIF 等图片输入只使用首帧，如需保留动画请先转为视频。

### Still image timing
- Fixed an FFmpeg slideshow bug where the first image could outlast its scene and hide later shots. Each pan or zoom now runs once for the intended shot duration.
- Regenerate previously exported render scripts to pick up this fix. GIFs and other image inputs use their first frame. Convert animated assets to video to preserve motion.

## [0.6.0] - 2026-12-31

### Added
- Try Studio with an offline sample, edit durations directly on the VIDEO track and opt into per-project browser drafts.
- Retime subtitle cues by scene or project with the reversible `retime-subtitles` patch. Inspect reading speed and invalid intervals.
- Report media cache hits and misses. Lower music under recorded voices in FFmpeg when ducking is enabled.

### Changed
- Select visual matches in one pass, use beat-aligned shot lengths and skip fully black sources when alternatives exist and score continuous clean footage. FFmpeg holds the last usable frame for short sources.
- Preserve grapheme clusters and keep generated subtitles within dense scenes after trimming.
- Read CLI, Studio and timeline generator versions from package.json.

## [0.5.0] - 2026-12-16

### Added
- **Native AI Agent Skill (`skills/clipforge/SKILL.md` & `AGENTS.md`)**: Ready-to-use agent workflow instructions enabling **OpenAI Codex CLI**, **Claude Code**, **Cursor**, and **Antigravity** to drive end-to-end footage discovery, rough cuts, quality inspection, surgical timeline edits, and multi-NLE export without plugins.
- **Atomic Timeline Patch, Diff & Revision Rollback (`src/editor/patcher.mjs`)**: Added `clipforge patch`, `clipforge undo`, `clipforge history`, and `clipforge diff` on top of versioned `Timeline IR v1.3` (`revision` optimistic locking). Supports `trim`, `split`, `delete-clip`, `reorder-clips`, `swap-asset`, `update-subtitle`, `set-bgm`, and `set-theme` with structured receipts, `.clipforge/history/` snapshots, and automatic re-sync across FFmpeg, CapCut/Jianying, DaVinci Resolve (`FCPXML 1.10`), and Premiere Pro (`XMEML v5`).
- **Reusable Style Blueprints (`.cfbp.json`, `src/blueprint/blueprint.mjs`)**: Added `clipforge blueprint list|extract` and `--blueprint <id|path>` ("edit once, reuse forever") to capture shot pacing, A/B-Roll ratios, motions, transitions, subtitle theme, and beat-sync rules from any timeline or reference video into a shareable JSON blueprint, plus 3 built-in styles (`viral-fast-cut`, `tech-explainer`, `podcast-highlight`).
- **Quality Auditor & Visual Contact-Sheet Inspector (`src/inspect/inspector.mjs` & `clipforge inspect`)**: Scores timelines `0–100` (`A–D`) across opening hook punchiness, clip pacing, subtitle safe-zone overflow/overlaps, consecutive duplicate assets, timeline continuity, and BGM mix; optionally renders an FFmpeg `contact-sheet.png` keyframe grid for visual review.
- **Web Studio v0.5 & Visual Template Gallery**: Added real-time quality score pill, one-click `.cfbp.json` blueprint export, REST endpoints (`/api/patch`, `/api/inspect`, `/api/blueprints`, `/api/blueprint/extract`), original 6-template visual gallery (`docs/assets/templates-gallery.svg`), and upgraded GitHub Actions CI to `actions/checkout@v7` & `actions/setup-node@v7`.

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
