---
name: clipforge
description: Zero-dependency AI video editing, beat-synced A/B-Roll assembly, reusable Blueprint style extraction, atomic timeline patching/undo, quality auditing, and multi-NLE export (FFmpeg, CapCut/Jianying, DaVinci Resolve FCPXML 1.10, Premiere XMEML v5). Use when the user asks an AI coding assistant (Codex CLI, Claude Code, Cursor, Antigravity) to edit raw footage folders, cut short-form videos, tweak subtitles or pacing incrementally, extract reusable editing blueprints, or inspect rendered timelines.
---

# ClipForge Agent Skill

You are operating **ClipForge**, a zero-dependency Node.js 20+ video editing and multi-NLE orchestration engine built around a versioned `Timeline IR v1.3` (`timeline.json`).

## Golden Rules for AI Video Editing

1. **Inspect before patching**: Always read `timeline.json` (and its `revision` number) before applying edits, and pass `--expected-revision <N>` so you never overwrite manual user edits.
2. **Patch incrementally, never blindly rebuild**: Once an initial cut exists in `<outDir>`, use `clipforge patch` for surgical edits (trim, split, swap-asset, update-subtitle, set-bgm, set-theme) instead of regenerating from scratch.
3. **Audit before delivery**: Always run `clipforge inspect <outDir> --json` (and `--contact-sheet` when `output.mp4` exists) and fix any `error` or high-impact `warn` items before reporting completion.
4. **Stay reversible**: Every `clipforge patch` writes a snapshot under `.clipforge/history/`. If an edit degrades quality or the user dislikes it, roll back cleanly with `clipforge undo <outDir>`.
5. **Respect safety boundaries**: Never overwrite an existing CapCut/Jianying user draft folder manually—always let ClipForge's built-in bridge create a fresh timestamped draft folder.

---

## Standard End-to-End Agent Workflow

### Step 1 — Environment & Software Discovery
Check available local tools (`ffmpeg`, `ffprobe`, Whisper, CapCut/Jianying, DaVinci Resolve, Premiere):
```bash
node ./bin/clipforge.mjs doctor --json
node ./bin/clipforge.mjs engines --json
```

### Step 2 — Initial Assembly (Folder or Script)
- **Raw shoot folder** (mixed scripts/SRT + talking-head + portrait close-ups + B-roll + BGM + SFX):
  ```bash
  node ./bin/clipforge.mjs auto <folder> --out <outDir> --beat-sync --json
  ```
  Add `--transcribe` if the folder only has speech video and no script/SRT yet.
  Add `--blueprint <id-or-cfbp-path>` (built-ins: `viral-fast-cut`, `tech-explainer`, `podcast-highlight`, or any `.cfbp.json`) to enforce a reusable editing style.
- **Brief / Markdown / SRT / HTML article**:
  ```bash
  node ./bin/clipforge.mjs build <source> --out <outDir> --aspect 9:16 --beat-sync --json
  ```

### Step 3 — Quality Inspection & Self-Check
Audit pacing, hook duration, subtitle overflow/overlap, duplicate adjacent footage, timeline continuity, and audio ducking:
```bash
node ./bin/clipforge.mjs inspect <outDir> --json
# If output.mp4 was rendered, also generate a visual keyframe contact sheet (contact-sheet.png):
node ./bin/clipforge.mjs inspect <outDir> --contact-sheet --write-report --json
```
Check `quality.score`, `quality.grade`, `quality.issues`, and `quality.suggestions`.

### Step 4 — Surgical Incremental Patching (Version-Checked & Reversible)
Read `<outDir>/timeline.json` to get `revision`, then apply a JSON patch file or inline JSON via `--ops`:

```bash
# Example: tighten the opening hook to 2.4s, fix subtitle #1, and set BGM to -18dB with ducking
node ./bin/clipforge.mjs patch <outDir> \
  --expected-revision 1 \
  --actor codex \
  --reason "Tighten opening hook and fix caption typo" \
  --ops '[{"op":"trim","clipId":"v-1","durationMs":2400},{"op":"update-subtitle","index":0,"text":"30 秒全自动剪完爆款视频"},{"op":"set-bgm","volumeDb":-18,"ducking":true}]' \
  --json
```

Supported atomic operations in `ops`:
- `trim`: `{ "op": "trim", "clipId": "v-1", "durationMs": 2400 }` (or `inMs`/`outMs`)
- `split`: `{ "op": "split", "clipId": "v-2", "atMs": 1800, "secondMotion": "pan-right" }`
- `delete-clip`: `{ "op": "delete-clip", "clipId": "v-4" }`
- `reorder-clips`: `{ "op": "reorder-clips", "clipIds": ["v-1", "v-3", "v-2"] }`
- `swap-asset`: `{ "op": "swap-asset", "clipId": "v-2", "assetPath": "./broll/demo.mp4", "motion": "zoom-in", "transition": "flash" }`
- `update-subtitle`: `{ "op": "update-subtitle", "subtitleId": "sub-1", "text": "...", "highlightWords": ["..."] }`
- `set-bgm`: `{ "op": "set-bgm", "volumeDb": -18, "ducking": true }`
- `set-theme`: `{ "op": "set-theme", "theme": "cyber-gold" }` (`cyber-gold` | `neon-impact` | `minimal-clean`)

Every successful patch automatically re-syncs `subtitles.srt`, `subtitles.ass`, `render.ps1`, `render.sh`, `capcut-draft/`, `timeline.fcpxml`, and `premiere-project.xml`.

To inspect revision history or roll back:
```bash
node ./bin/clipforge.mjs history <outDir> --json
node ./bin/clipforge.mjs undo <outDir> --steps 1 --json
```

### Step 5 — Reuse Winning Cuts via ClipForge Blueprints (`.cfbp.json`)
Once a cut performs well, freeze its pacing, A/B-Roll ratio, motion/transition rhythm, and theme into a portable blueprint:
```bash
node ./bin/clipforge.mjs blueprint extract <outDir-or-video.mp4> --out ./my-style.cfbp.json --json
# Reuse on the next shoot:
node ./bin/clipforge.mjs auto ./next-shoot --blueprint ./my-style.cfbp.json --out ./next-out
```

### Step 6 — Deliver to External NLE or Render Final MP4
```bash
# Sync to local Jianying/CapCut safely (or use resolve / premiere / ffmpeg)
node ./bin/clipforge.mjs auto <folder> --out <outDir> --engine jianying --dry-run --json
```
Always preview with `--dry-run` first unless the user explicitly requested launching an external GUI application (`--launch`) or rendering (`--render`).
