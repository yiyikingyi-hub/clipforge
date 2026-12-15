# Contributing to ClipForge

Thank you for your interest in contributing to **ClipForge**!

## Great Areas to Contribute

- **New Viral Narrative Templates** (`src/director/templates.mjs`): e.g., product comparison, tutorial walkthrough, founder update, news breakdown.
- **New Dynamic ASS Subtitle Themes** (`src/editor/subtitle-engine.mjs`): word-by-word karaoke highlights, dual-language captions, custom typography presets.
- **Additional NLE Exporters** (`src/exporter/`): DaVinci Resolve (FCPXML / OTIO), Adobe Premiere Pro, Shotcut/MLT.
- **Precision Ingest Plugins** (`src/ingest/`): PDF/DOCX extraction, Whisper transcript alignment, audio beat onset detection.

## Development Workflow

1. Fork the repository and create a topic branch from `main`.
2. Ensure you are running **Node.js >= 20.0.0**.
3. Keep runtime dependencies at **zero** unless strictly justified and discussed in an issue first.
4. Add unit or integration tests under `test/` for all new behavior.
5. Verify everything passes locally:
   ```bash
   npm test
   ```
6. Open a Pull Request describing the motivation, behavior changes, and test evidence.

## Code Guidelines

- Use clean ES Modules (`.mjs`) with accurate JSDoc types and matching updates in `types/index.d.ts`.
- Never commit API keys, personal media files, or generated output directories.
- Handle missing external binaries (`ffmpeg` / `ffprobe`) gracefully with clear error messages or fallbacks.
