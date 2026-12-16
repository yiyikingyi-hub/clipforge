# AGENTS.md — AI Coding & Editing Agent Guide for ClipForge

This repository ships with a native AI Agent Skill at [`skills/clipforge/SKILL.md`](./skills/clipforge/SKILL.md) compatible with **OpenAI Codex CLI**, **Claude Code**, **Cursor**, and **Antigravity**.

## Repository Conventions
- **Runtime**: Pure Node.js `>= 20.0.0` ES Modules (`.mjs`), **zero third-party runtime dependencies**. Do not add external packages to `dependencies` in `package.json`.
- **Verification**: Always run `npm test` (`node --test`) and `npm run demo` before finishing any code change.
- **Security**: Never hardcode API keys or execute shell strings with `exec`; always use `execFile` with explicit argument arrays. Never overwrite existing user CapCut/Jianying draft folders.

## Using ClipForge as an AI Video Editor
1. Run `node ./bin/clipforge.mjs doctor --json` to inspect available local tools.
2. Assemble initial cuts via `auto <folder>` or `build <source>` (optionally passing `--blueprint` and `--beat-sync`).
3. Run `node ./bin/clipforge.mjs inspect <outDir> --json` to audit timeline quality before delivering results.
4. Perform follow-up edits atomically via `node ./bin/clipforge.mjs patch <outDir> --expected-revision <N> --ops '<json>'` and roll back safely via `undo <outDir>` if needed.
5. Extract reusable style templates via `node ./bin/clipforge.mjs blueprint extract <outDir-or-video> --out style.cfbp.json`.

See [`skills/clipforge/SKILL.md`](./skills/clipforge/SKILL.md) for the full operational reference.
