# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `0.2.x` | Yes |
| `0.1.x` | Yes |

## Security Principles

- **Zero Runtime Dependencies**: ClipForge uses only Node.js built-in modules to minimize supply-chain exposure.
- **No Hardcoded Credentials**: API keys for LLM/TTS providers are read strictly from environment variables (`CLIPFORGE_API_KEY` / `OPENAI_API_KEY`) or runtime options and are never written to exported project bundles.
- **Local-First Studio**: `clipforge studio` binds to `127.0.0.1` by default and should not be exposed directly to the public internet without authentication.
- **Safe Process Execution**: External `ffmpeg` and `ffprobe` invocations use `execFile` with explicit argument arrays rather than shell string interpolation.

## Reporting a Vulnerability

If you discover a security vulnerability (such as path traversal, command/filter injection, or credential exposure), please **do not** open a public issue. Instead, report it privately via GitHub Security Advisories on this repository so we can investigate and release a fix promptly.
