import { createSceneEditor, dropPosition } from './scene-edits.mjs';
import { installSceneControls } from './scene-controls.mjs';
import { installMp4Controls } from './mp4-controls.mjs';
import { VERSION } from '../version.mjs';
import { createDraftStore } from './drafts.mjs';
import { installDraftControls } from './draft-controls.mjs';

/**
 * ClipForge Web Studio UI (v0.6 — Minimalist High-Star OSS Aesthetic inspired by Linear / Vercel / shadcn-ui)
 * - Clean neutral zinc/slate surface palette, crisp 1px borders, subtle ambient radial glow, zero visual clutter
 * - Unified Mode Switcher (Script / SRT Mode vs. Single-Folder Auto-Edit Mode) — no duplicated path inputs
 * - Zero personal usernames, zero hardcoded drive letters, zero raw engineering debug noise
 * - Full v0.6 workflow: Subject/Person Asset Library, 5-Track Timeline (Video/Voice/Subs/SFX/BGM),
 *   3-Style Hook Switcher, Quality Score Pill, Blueprint (.cfbp.json) Export, Live Multi-Aspect Previewer & Multi-NLE Dispatch
 */

export function renderStudioHtml() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ClipForge Studio · 开源 AI 自动剪辑工作台</title>
  <style>
    :root {
      --bg: #09090b;
      --surface: #111114;
      --surface-2: #18181b;
      --surface-3: #0d0d10;
      --hover: #222228;
      --border: rgba(255, 255, 255, 0.09);
      --border-strong: rgba(255, 255, 255, 0.18);
      --fg: #fafafa;
      --fg-soft: #d4d4d8;
      --muted: #a1a1aa;
      --subtle: #71717a;
      --accent: #fafafa;
      --accent-fg: #09090b;
      --blue: #60a5fa;
      --purple: #c084fc;
      --green: #4ade80;
      --gold: #facc15;
      --rose: #fb7185;
      --cyan: #38bdf8;
      --radius: 10px;
      --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
      --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, "PingFang SC", "Microsoft YaHei", sans-serif;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      background: var(--bg);
      color: var(--fg);
      font-family: var(--sans);
      min-height: 100vh;
      line-height: 1.5;
      overflow-x: hidden;
      -webkit-font-smoothing: antialiased;
    }

    /* Subtle Linear/Vercel Ambient Top Glow & Dot Matrix */
    .bg-stage {
      position: fixed;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      background:
        radial-gradient(ellipse 70% 42% at 50% -10%, rgba(96, 165, 250, 0.13), transparent 70%),
        radial-gradient(ellipse 45% 30% at 85% 0%, rgba(192, 132, 252, 0.08), transparent 70%),
        var(--bg);
    }
    .bg-dots {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(rgba(255, 255, 255, 0.06) 1px, transparent 1px);
      background-size: 26px 26px;
      mask-image: linear-gradient(to bottom, rgba(0,0,0,0.8), transparent 65%);
      -webkit-mask-image: linear-gradient(to bottom, rgba(0,0,0,0.8), transparent 65%);
    }

    /* Clean Top Navigation Bar */
    .topbar {
      height: 54px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 0 22px;
      background: rgba(9, 9, 11, 0.82);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 40;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand-mark {
      width: 28px; height: 28px; border-radius: 7px;
      background: linear-gradient(135deg, #ffffff 0%, #a1a1aa 100%);
      display: grid; place-items: center;
      font-weight: 900; font-size: 12px; color: #09090b;
      letter-spacing: -0.5px;
    }
    .brand-title { font-size: 14px; font-weight: 700; letter-spacing: -0.2px; color: var(--fg); }
    .brand-ver {
      font-size: 11px; font-family: var(--mono); color: var(--muted);
      padding: 1px 7px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface);
    }
    .topbar-right { display: flex; align-items: center; gap: 8px; }

    .badge {
      font-size: 11px; font-weight: 500;
      padding: 3px 9px; border-radius: 999px;
      border: 1px solid var(--border); background: var(--surface); color: var(--muted);
      display: inline-flex; align-items: center; gap: 5px;
    }
    .badge.ok { border-color: rgba(74, 222, 128, 0.35); color: var(--green); background: rgba(74, 222, 128, 0.08); }
    .badge.warn { border-color: rgba(250, 204, 21, 0.32); color: var(--gold); background: rgba(250, 204, 21, 0.07); }
    .dot { width: 6px; height: 6px; border-radius: 999px; background: currentColor; }

    /* Main 3-Column Studio Layout */
    .workspace {
      display: grid;
      grid-template-columns: 380px minmax(0, 1fr) 310px;
      gap: 14px;
      padding: 16px 22px 32px;
      max-width: 1740px;
      margin: 0 auto;
      align-items: start;
    }
    @media (max-width: 1340px) {
      .workspace { grid-template-columns: 356px minmax(0, 1fr); }
      .stage-col { grid-column: 1 / -1; }
    }
    @media (max-width: 900px) {
      .workspace { grid-template-columns: 1fr; padding: 12px; }
    }

    /* Card Panels */
    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      overflow: hidden;
    }
    .panel-hd {
      height: 42px;
      padding: 0 14px;
      border-bottom: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.015);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      font-size: 12.5px; font-weight: 600; color: var(--fg);
    }
    .panel-bd { padding: 14px; }

    .section-lbl {
      font-size: 11px; font-weight: 600; color: var(--muted);
      margin: 14px 0 7px; display: flex; align-items: center; justify-content: space-between;
    }
    .section-lbl:first-child { margin-top: 0; }

    /* Segmented Mode Switcher */
    .mode-switch {
      display: grid; grid-template-columns: 1fr 1fr; gap: 4px;
      padding: 3px; border-radius: 8px; background: var(--surface-3); border: 1px solid var(--border);
      margin-bottom: 12px;
    }
    .mode-btn {
      border: none; background: transparent; color: var(--muted);
      font-size: 12px; font-weight: 600; padding: 6px 8px; border-radius: 6px;
      cursor: pointer; transition: all 0.14s ease;
    }
    .mode-btn:hover { color: var(--fg); }
    .mode-btn.active { background: var(--surface-2); color: var(--fg); box-shadow: 0 1px 2px rgba(0,0,0,0.4); }
    .mode-pane { display: none; }
    .mode-pane.active { display: block; }

    /* Pills & Inputs */
    .pill-group { display: flex; gap: 6px; flex-wrap: wrap; }
    .pill-btn {
      font-size: 11.5px; font-weight: 500; padding: 4px 10px; border-radius: 999px;
      border: 1px solid var(--border); background: var(--surface-3); color: var(--muted);
      cursor: pointer; transition: all 0.14s ease;
    }
    .pill-btn:hover { color: var(--fg); border-color: var(--border-strong); }
    .pill-btn.active { color: var(--accent-fg); background: var(--accent); border-color: var(--accent); font-weight: 600; }

    .drop-wrap.dragover textarea {
      border-color: var(--blue);
      box-shadow: 0 0 0 2px rgba(96, 165, 250, 0.25);
    }
    textarea, input, select {
      width: 100%;
      background: var(--surface-3);
      border: 1px solid var(--border);
      color: var(--fg);
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 13px;
      font-family: inherit;
      outline: none;
      transition: border-color 0.14s, box-shadow 0.14s;
    }
    textarea:focus, input:focus, select:focus {
      border-color: var(--border-strong);
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.08);
    }
    textarea#source-text { min-height: 156px; resize: vertical; line-height: 1.55; }

    /* Template Grid */
    .tpl-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 7px;
      margin-top: 8px; max-height: 224px; overflow-y: auto; padding-right: 2px;
    }
    .tpl-card {
      text-align: left; cursor: pointer;
      background: var(--surface-3); border: 1px solid var(--border);
      border-radius: 8px; padding: 9px 10px; color: var(--fg);
      transition: all 0.14s ease; display: flex; flex-direction: column; gap: 4px;
    }
    .tpl-card:hover { border-color: var(--border-strong); background: var(--surface-2); }
    .tpl-card.active {
      border-color: rgba(255, 255, 255, 0.45);
      background: rgba(255, 255, 255, 0.06);
    }
    .tpl-top { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
    .tpl-badge {
      font-size: 10px; font-family: var(--mono); padding: 1px 5px; border-radius: 4px;
      background: rgba(255, 255, 255, 0.07); color: var(--fg-soft);
    }
    .tpl-dur { font-size: 10px; font-family: var(--mono); color: var(--subtle); }
    .tpl-name { font-size: 12px; font-weight: 600; line-height: 1.3; }
    .tpl-desc { font-size: 10.5px; color: var(--muted); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

    /* Segmented Option Cards */
    .seg-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .opt-card {
      background: var(--surface-3); border: 1px solid var(--border); border-radius: 8px;
      padding: 7px 6px; text-align: center; cursor: pointer; color: var(--fg);
      transition: all 0.14s ease;
    }
    .opt-card:hover { border-color: var(--border-strong); }
    .opt-card.active { border-color: rgba(255, 255, 255, 0.48); background: rgba(255, 255, 255, 0.07); }
    .opt-card .big { font-family: var(--mono); font-size: 12px; font-weight: 700; }
    .opt-card .sm { font-size: 10px; color: var(--muted); margin-top: 2px; }
    .swatch { display: inline-block; width: 9px; height: 9px; border-radius: 2px; vertical-align: -1px; margin-right: 4px; }

    /* High-Contrast Monochrome Primary Buttons (Vercel / shadcn style) */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      border-radius: 8px; padding: 8px 12px;
      font-size: 12.5px; font-weight: 600; cursor: pointer;
      border: 1px solid var(--border); background: var(--surface-2); color: var(--fg);
      transition: all 0.14s ease; user-select: none; text-decoration: none;
    }
    .btn:hover:not(:disabled) { background: var(--hover); border-color: var(--border-strong); }
    .btn:active:not(:disabled) { transform: translateY(1px); }
    .btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn-primary {
      background: var(--accent); border-color: var(--accent); color: var(--accent-fg);
    }
    .btn-primary:hover:not(:disabled) { background: #e4e4e7; border-color: #e4e4e7; }
    .btn-glow {
      background: rgba(96, 165, 250, 0.12); border-color: rgba(96, 165, 250, 0.35); color: #bfdbfe;
    }
    .btn-glow:hover:not(:disabled) { background: rgba(96, 165, 250, 0.2); border-color: rgba(96, 165, 250, 0.55); }
    .btn-sm { padding: 4px 9px; font-size: 11.5px; border-radius: 6px; }
    .btn-icon { padding: 3px 6px; font-size: 11px; border-radius: 5px; }
    .kbd {
      font-family: var(--mono); font-size: 10px; padding: 1px 5px; border-radius: 4px;
      background: rgba(0, 0, 0, 0.14); border: 1px solid rgba(0, 0, 0, 0.18);
    }

    /* Center Column */
    .center-col { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; }
    @media (max-width: 760px) { .kpi-grid { grid-template-columns: repeat(2, 1fr); } }
    .kpi {
      background: var(--surface-3); border: 1px solid var(--border);
      border-radius: 8px; padding: 10px 12px;
    }
    .kpi-lbl { font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; }
    .kpi-val { font-size: 21px; font-weight: 700; font-family: var(--mono); margin-top: 3px; letter-spacing: -0.5px; }
    .kpi-sub { font-size: 11px; color: var(--subtle); margin-top: 2px; }
    .mini-bar { height: 3px; border-radius: 99px; background: rgba(255,255,255,0.08); margin-top: 6px; overflow: hidden; }
    .mini-bar > i { display: block; height: 100%; border-radius: 99px; background: var(--fg); transition: width 0.35s ease; }

    /* Hook Switcher */
    .hooks-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 8px; }
    @media (max-width: 780px) { .hooks-grid { grid-template-columns: 1fr; } }
    .hook-card {
      background: var(--surface-3); border: 1px solid var(--border);
      border-radius: 8px; padding: 9px 10px; cursor: pointer; text-align: left; color: var(--fg);
      transition: all 0.14s ease;
    }
    .hook-card:hover { border-color: var(--border-strong); background: var(--surface-2); }
    .hook-card .hk-style { font-size: 10.5px; font-family: var(--mono); color: var(--gold); font-weight: 600; display: flex; justify-content: space-between; margin-bottom: 4px; }
    .hook-card .hk-text { font-size: 12px; color: var(--fg-soft); line-height: 1.42; }

    /* 5-Track Timeline */
    .tl-wrap { display: flex; flex-direction: column; gap: 6px; }
    .tl-row { display: grid; grid-template-columns: 54px 1fr; gap: 8px; align-items: center; }
    .tl-lbl { font-family: var(--mono); font-size: 10px; color: var(--subtle); font-weight: 600; }
    .tl-lane {
      position: relative; height: 28px; background: var(--surface-3);
      border: 1px solid var(--border); border-radius: 6px; overflow: hidden; cursor: pointer;
    }
    .tl-clip {
      position: absolute; top: 3px; bottom: 3px; border-radius: 4px;
      padding: 0 6px; font-size: 10px; font-family: var(--mono);
      display: flex; align-items: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      border: 1px solid rgba(255,255,255,0.12); transition: filter 0.12s;
    }
    .tl-clip.v.dragging { opacity: 0.45; }
    .tl-clip.v.drop-before { box-shadow: inset 3px 0 var(--gold); }
    .tl-clip.v.drop-after { box-shadow: inset -3px 0 var(--gold); }
    .shot-tools { display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px; }
    .shot-tools span { color:var(--muted); font-size:11px; flex:1; min-width:140px; }
    .tl-clip.v { cursor: grab; text-align: left; }
    .tl-clip.v[aria-pressed="true"], .tl-clip.v:focus-visible { outline: 2px solid #60a5fa; outline-offset: -2px; }
    .tl-edit:not([hidden]) { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; font-size: 12px; }
    .tl-edit input { width: 78px; padding: 4px 6px; }
    .tl-edit output { color: var(--muted); font-family: var(--mono); }
    .tl-clip:hover { filter: brightness(1.22); }
    .tl-clip.v { background: rgba(96, 165, 250, 0.25); color: #dbeafe; }
    .tl-clip.vo { background: rgba(161, 161, 170, 0.2); color: #e4e4e7; }
    .tl-clip.sub { background: rgba(250, 204, 21, 0.2); color: #fef08a; }
    .tl-clip.sfx { background: rgba(251, 113, 133, 0.26); color: #fecdd3; }
    .tl-clip.bgm { background: rgba(74, 222, 128, 0.2); color: #bbf7d0; }
    .playhead {
      position: absolute; top: 0; bottom: 0; width: 2px; background: var(--rose);
      pointer-events: none; z-index: 6;
    }

    /* Clean Tabs */
    .tab-bar {
      display: flex; gap: 2px; padding: 0 12px; border-bottom: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.015); overflow-x: auto; align-items: center;
    }
    .tab-btn {
      background: transparent; border: none; border-bottom: 2px solid transparent;
      color: var(--muted); font-size: 12px; font-weight: 600; padding: 10px 11px;
      cursor: pointer; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
      transition: color 0.12s;
    }
    .tab-btn:hover { color: var(--fg); }
    .tab-btn.active { color: var(--fg); border-bottom-color: var(--fg); }
    .tab-cnt { font-family: var(--mono); font-size: 10px; padding: 1px 6px; border-radius: 999px; background: rgba(255,255,255,0.08); color: var(--muted); }
    .tab-pane { display: none; }
    .tab-pane.active { display: block; }

    /* Storyboard Cards */
    .scenes-list { display: flex; flex-direction: column; gap: 8px; max-height: 430px; overflow-y: auto; padding-right: 4px; }
    .sc-card {
      background: var(--surface-3); border: 1px solid var(--border); border-radius: 8px;
      padding: 10px; display: grid; grid-template-columns: 96px 1fr 138px; gap: 10px; align-items: start;
      transition: border-color 0.14s;
    }
    .sc-card.active { border-color: rgba(96, 165, 250, 0.65); }
    @media (max-width: 760px) { .sc-card { grid-template-columns: 1fr; } }
    .role-tag {
      font-family: var(--mono); font-size: 10px; font-weight: 700; text-align: center;
      padding: 4px 6px; border-radius: 6px; text-transform: uppercase;
      background: rgba(255,255,255,0.06); color: var(--fg-soft); border: 1px solid var(--border);
    }
    .role-tag.hook { color: var(--gold); border-color: rgba(250,204,21,0.35); background: rgba(250,204,21,0.08); }
    .role-tag.pain { color: var(--rose); border-color: rgba(251,113,133,0.35); background: rgba(251,113,133,0.08); }
    .role-tag.cta { color: var(--green); border-color: rgba(74,222,128,0.35); background: rgba(74,222,128,0.08); }
    .sc-actions { display: flex; gap: 4px; justify-content: center; margin-top: 6px; }
    .sc-narration { min-height: 52px; font-size: 13px; background: var(--bg); }
    .chip-wrap { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 6px; }
    .chip {
      font-size: 11px; padding: 1px 7px; border-radius: 999px;
      background: rgba(255,255,255,0.06); color: var(--fg-soft); border: 1px solid var(--border);
    }
    .chip.gold { color: var(--gold); border-color: rgba(250,204,21,0.3); background: rgba(250,204,21,0.08); }
    .chip.blue { color: var(--blue); border-color: rgba(96,165,250,0.3); background: rgba(96,165,250,0.08); }
    .chip.green { color: var(--green); border-color: rgba(74,222,128,0.3); background: rgba(74,222,128,0.08); }

    /* Asset & NLE Cards */
    .nle-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
    .nle-card {
      background: var(--surface-3); border: 1px solid var(--border); border-radius: 8px;
      padding: 11px; display: flex; flex-direction: column; gap: 6px;
    }
    .nle-card.ready { border-color: rgba(74, 222, 128, 0.35); }
    .nle-hd { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; }
    .nle-meta { font-size: 10.5px; color: var(--muted); font-family: var(--mono); word-break: break-all; }
    .asset-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(206px, 1fr)); gap: 8px; max-height: 360px; overflow-y: auto; }
    .asset-card {
      background: var(--surface-3); border: 1px solid var(--border); border-radius: 8px;
      padding: 9px 10px; font-size: 11.5px; display: flex; flex-direction: column; gap: 5px;
    }
    .asset-card.person { border-color: rgba(250, 204, 21, 0.36); }

    /* Ingest & Publish & Code */
    .seg-list { display: flex; flex-direction: column; gap: 7px; max-height: 360px; overflow-y: auto; }
    .seg-card { background: var(--surface-3); border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; font-size: 12px; }
    .seg-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-family: var(--mono); font-size: 10.5px; color: var(--muted); margin-bottom: 4px; }
    .pub-grid { display: grid; grid-template-columns: 215px 1fr; gap: 12px; }
    @media (max-width: 720px) { .pub-grid { grid-template-columns: 1fr; } }
    .cover-mock {
      border-radius: 10px; padding: 15px 13px;
      background: linear-gradient(155deg, #18181b 0%, #09090b 65%, #1e1b4b 100%);
      border: 1px solid var(--border-strong);
      display: flex; flex-direction: column; justify-content: space-between; min-height: 168px;
    }
    .cover-corner { align-self: flex-start; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 4px; background: var(--gold); color: #09090b; }
    .cover-big { font-size: 19px; font-weight: 800; line-height: 1.25; color: #fff; margin: 10px 0 6px; }
    .cover-sub { font-size: 11px; color: var(--muted); }
    .pub-item { background: var(--surface-3); border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; margin-bottom: 8px; font-size: 12px; }
    .pub-item-hd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-family: var(--mono); font-size: 10px; color: var(--muted); text-transform: uppercase; }
    .code-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 9px; }
    pre.code-view {
      background: var(--bg); border: 1px solid var(--border); border-radius: 8px;
      padding: 12px; font-family: var(--mono); font-size: 11.5px; color: var(--fg-soft);
      max-height: 360px; overflow: auto; white-space: pre; line-height: 1.5;
    }

    /* Right Column: Live Stage Monitor */
    .stage-col { display: flex; flex-direction: column; gap: 14px; }
    .device-frame {
      width: 100%; max-width: 272px; margin: 0 auto;
      padding: 7px; border-radius: 24px;
      background: linear-gradient(145deg, #27272a, #09090b);
      border: 1px solid rgba(255,255,255,0.14);
      box-shadow: 0 20px 44px rgba(0, 0, 0, 0.55);
      transition: max-width 0.2s ease, border-radius 0.2s ease;
    }
    .device-frame.landscape { max-width: 100%; border-radius: 14px; padding: 6px; }
    .stage-vp {
      width: 100%; aspect-ratio: 9 / 16;
      border-radius: 17px; background: #09090b; position: relative; overflow: hidden;
      transition: aspect-ratio 0.2s ease;
    }
    .stage-vp.aspect-16-9 { aspect-ratio: 16 / 9; border-radius: 9px; }
    .stage-vp.aspect-1-1 { aspect-ratio: 1 / 1; border-radius: 14px; }
    .stage-bg-layer {
      position: absolute; inset: -6%;
      background: radial-gradient(circle at 50% 30%, rgba(96,165,250,0.24), #09090b 72%);
      transition: transform 0.35s ease, background 0.3s ease;
    }
    .stage-vp.playing.motion-zoom-in .stage-bg-layer { transform: scale(1.09); }
    .stage-vp.playing.motion-punch-in .stage-bg-layer { transform: scale(1.13); }
    .stage-vp.playing.motion-zoom-out .stage-bg-layer { transform: scale(0.96); }
    .stage-vp.playing.motion-pan-left .stage-bg-layer { transform: translateX(-4%) scale(1.06); }
    .stage-vp.playing.motion-pan-right .stage-bg-layer { transform: translateX(4%) scale(1.06); }
    .notch {
      position: absolute; top: 7px; left: 50%; transform: translateX(-50%);
      width: 64px; height: 13px; border-radius: 999px; background: #050506; z-index: 4;
    }
    .stage-vp.aspect-16-9 .notch, .stage-vp.aspect-1-1 .notch { display: none; }
    .accent-bar { position: absolute; left: 0; right: 0; height: 3px; background: var(--gold); z-index: 3; transition: background 0.25s; }
    .accent-bar.top { top: 0; }
    .accent-bar.bot { bottom: 0; opacity: 0.6; }
    .safe-guide {
      position: absolute; inset: 12% 13% 20% 7%;
      border: 1px dashed rgba(96, 165, 250, 0.45); border-radius: 8px;
      pointer-events: none; display: none; z-index: 4;
    }
    .stage-vp.show-guides .safe-guide { display: block; }
    .stage-hud {
      position: absolute; top: 24px; left: 12px; right: 12px; z-index: 3;
      display: flex; justify-content: space-between; font-family: var(--mono); font-size: 9px; color: rgba(255,255,255,0.65);
    }
    .stage-vp.aspect-16-9 .stage-hud { top: 10px; }
    .hook-banner {
      position: absolute; top: 14%; left: 9%; right: 9%; z-index: 4;
      background: rgba(9, 9, 11, 0.86); border: 1px solid rgba(250, 204, 21, 0.65);
      color: var(--gold); font-weight: 700; font-size: 12.5px; text-align: center;
      padding: 5px 9px; border-radius: 7px; display: none;
    }
    .stage-center { position: absolute; top: 37%; left: 10%; right: 10%; text-align: center; z-index: 3; pointer-events: none; }
    .stage-motion-tag {
      display: inline-block; font-family: var(--mono); font-size: 9px; padding: 2px 8px;
      border-radius: 999px; background: rgba(255,255,255,0.1); color: var(--fg); margin-bottom: 8px;
    }
    .stage-headline { font-size: 14.5px; font-weight: 700; text-shadow: 0 2px 10px rgba(0,0,0,0.65); }
    .stage-sub {
      position: absolute; bottom: 19%; left: 8%; right: 8%; z-index: 4;
      text-align: center; font-size: 14.5px; font-weight: 800; line-height: 1.38; color: #fff;
      text-shadow: -1.5px -1.5px 0 #09090b, 1.5px -1.5px 0 #09090b, -1.5px 1.5px 0 #09090b, 1.5px 1.5px 0 #09090b, 0 4px 14px rgba(0,0,0,0.8);
    }
    .stage-sub .hl { color: var(--gold); font-size: 1.1em; }
    .stage-sub.theme-neon .hl { color: var(--cyan); }
    .stage-sub.theme-minimal { background: rgba(9, 9, 11, 0.9); padding: 5px 9px; border-radius: 6px; text-shadow: none; }
    .stage-sub.theme-minimal .hl { color: var(--green); }

    .movie-controls { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .movie-controls select { flex:1; min-width:120px; width:auto; }
    .movie-controls [hidden], #movie-result[hidden] { display:none; }
    #movie-status { color:var(--muted); font-size:12px; margin:9px 0 0; line-height:1.5; }
    #movie-result video { display:block; margin:12px auto; max-height:45vh; width:100%; background:#000; border-radius:8px; }
    #movie-download { text-decoration:none; width:100%; justify-content:center; }
    .ctrl-bar { display: flex; align-items: center; gap: 7px; margin-top: 12px; }
    .scrubber { flex: 1; accent-color: var(--fg); cursor: pointer; }
    .tc { font-family: var(--mono); font-size: 11px; color: var(--muted); min-width: 74px; text-align: right; }

    /* Toast */
    .toast-float {
      position: fixed; right: 20px; bottom: 20px; z-index: 80;
      max-width: 380px; padding: 10px 14px; border-radius: 9px;
      background: #18181b; border: 1px solid var(--border-strong);
      box-shadow: 0 12px 30px rgba(0,0,0,0.55);
      font-size: 12px; color: var(--fg); font-family: var(--sans);
      opacity: 0; transform: translateY(8px); pointer-events: none;
      transition: opacity 0.16s ease, transform 0.16s ease;
      white-space: pre-wrap; word-break: break-word;
    }
    .toast-float.show { opacity: 1; transform: translateY(0); }
  </style>
</head>
<body>
  <div class="bg-stage"><div class="bg-dots"></div></div>

  <header class="topbar">
    <div class="brand">
      <div class="brand-mark">CF</div>
      <span class="brand-title">ClipForge Studio</span>
      <span class="brand-ver">v${VERSION}</span>
    </div>
    <div class="topbar-right">
      <span id="pill-engine" class="badge"><i class="dot"></i> 初始化中</span>
      <span id="pill-nle" class="badge">探测本地软件...</span>
      <span id="pill-quality" class="badge" style="cursor:pointer" title="点击查看时间轴质量体检报告">质检待运行</span>
      <button class="btn btn-sm" id="btn-export-bp" disabled>保存风格蓝图</button>
      <button class="btn btn-sm btn-primary" id="btn-export-top" disabled>导出全套工程</button>
    </div>
  </header>

  <main class="workspace">
    <!-- Left Column: Clean Mode Switcher & Configuration -->
    <section class="panel">
      <div class="panel-hd">
        <span>素材与脚本配置</span>
        <label for="file-upload" class="btn btn-sm" style="margin:0;cursor:pointer">导入文件</label>
        <input id="file-upload" type="file" accept=".md,.txt,.srt,.html" style="display:none" />
      </div>
      <div class="panel-bd">
        <div class="section-lbl" style="margin-top:0">
          <span>本地草稿</span>
          <button class="btn btn-sm" id="draft-save" disabled>另存草稿</button>
        </div>
        <div style="display:flex;gap:5px;align-items:center">
          <select id="draft-picker" aria-label="本地草稿" style="min-width:0;flex:1"></select>
          <button class="btn btn-sm" id="draft-open" disabled>打开</button>
          <button class="btn btn-sm" id="draft-delete" disabled>删除</button>
        </div>
        <div style="font-size:11px;color:var(--muted);margin:6px 0 14px;line-height:1.6">
          <span id="draft-status" role="status">保存后自动更新此草稿</span><br>
          仅此浏览器保存脚本、分镜与路径，不复制素材。
        </div>
        <div class="mode-switch">
          <button class="mode-btn active" data-mode="script">脚本 / 字幕创作</button>
          <button class="mode-btn" data-mode="folder">文件夹自动开剪</button>
        </div>

        <!-- Mode A: Script / SRT -->
        <div id="mode-script" class="mode-pane active">
          <div class="section-lbl">
            <span>快速体验模板</span>
            <span style="font-size:10.5px;color:var(--subtle)">支持拖拽 MD / TXT / SRT</span>
          </div>
          <button id="try-demo" class="btn btn-sm" style="width:100%;margin-bottom:8px">一键体验 · 无需素材或 API 密钥</button>
          <div id="sample-pills" class="pill-group"></div>

          <div id="drop-wrap" class="drop-wrap" style="margin-top:8px">
            <textarea id="source-text" placeholder="粘贴脚本、文章或播客 SRT 字幕，或直接拖拽文件到此区域... (Ctrl+Enter 开始剪辑)"></textarea>
          </div>

          <div class="section-lbl"><span>关联本地素材目录（可选）</span></div>
          <input id="assets-dir" placeholder="留空自动生成动态视觉卡片，或填写本地素材路径 ./footage" />
        </div>

        <!-- Mode B: Single-Folder Auto-Edit -->
        <div id="mode-folder" class="mode-pane">
          <div class="section-lbl"><span>混合素材文件夹路径</span></div>
          <input id="auto-folder-path" placeholder="例如 ./my-shoot-folder（自动识别人物、空镜、脚本与音效）" />
          <p style="font-size:11.5px;color:var(--muted);margin-top:7px;line-height:1.5">
            自动扫描目录内的脚本/SRT、人物口播、人物特写、产品录屏、空镜、BGM 与转场音效，按 A/B-Roll 电影感节奏一键成片。
          </p>
          <button class="btn btn-primary" id="btn-auto-folder" style="width:100%;margin-top:10px">
            自动识别并生成时间轴
          </button>
        </div>

        <div class="section-lbl">
          <span>爆款叙事模板</span>
          <span id="tpl-active-id" style="font-family:var(--mono);font-size:10px;color:var(--subtle)">hook-pain-solution</span>
        </div>
        <div id="cat-pills" class="pill-group"></div>
        <div id="tpl-grid" class="tpl-grid"></div>

        <div class="section-lbl"><span>画幅比例</span></div>
        <div id="aspect-grid" class="seg-grid-3">
          <button class="opt-card active" data-aspect="9:16"><div class="big">9:16</div><div class="sm">抖音 / Shorts</div></button>
          <button class="opt-card" data-aspect="16:9"><div class="big">16:9</div><div class="sm">B站 / YouTube</div></button>
          <button class="opt-card" data-aspect="1:1"><div class="big">1:1</div><div class="sm">小红书 / 方形</div></button>
        </div>

        <div class="section-lbl"><span>高亮字幕风格</span></div>
        <div id="theme-grid" class="seg-grid-3">
          <button class="opt-card active" data-theme="cyber-gold"><div class="big"><i class="swatch" style="background:#facc15"></i>黑金</div><div class="sm">Cyber Gold</div></button>
          <button class="opt-card" data-theme="neon-impact"><div class="big"><i class="swatch" style="background:#38bdf8"></i>霓虹</div><div class="sm">Neon Tech</div></button>
          <button class="opt-card" data-theme="minimal-clean"><div class="big"><i class="swatch" style="background:#4ade80"></i>极简</div><div class="sm">Clean Box</div></button>
        </div>

        <div class="section-lbl">
          <span>口播语速</span>
          <span id="speed-val" style="font-family:var(--mono);color:var(--fg-soft)">1.05x</span>
        </div>
        <input id="speech-rate" type="range" min="0.85" max="1.30" step="0.05" value="1.05" style="padding:0;accent-color:var(--fg)" />

        <div class="section-lbl">
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;color:var(--fg-soft)">
            <input id="beat-sync" type="checkbox" checked style="width:auto;accent-color:var(--fg)" />
            <span>BGM 节拍卡点吸附</span>
          </label>
          <select id="beat-bpm" style="width:94px;padding:3px 6px;font-size:11px">
            <option value="110">110 BPM</option>
            <option value="120" selected>120 BPM</option>
            <option value="128">128 BPM</option>
            <option value="140">140 BPM</option>
          </select>
        </div>

        <div style="display:flex;gap:8px;margin-top:14px">
          <button class="btn btn-primary" id="btn-plan" style="flex:1">
            开始智能剪辑 <span class="kbd">Ctrl+↵</span>
          </button>
        </div>
      </div>
    </section>

    <!-- Center Column: Overview, 5-Track Timeline & Tabs -->
    <section class="center-col">
      <div class="panel">
        <div class="panel-hd">
          <span>成片评估与 3 秒开场切换</span>
          <span id="mode-badge" class="badge">就绪</span>
        </div>
        <div class="panel-bd">
          <div class="kpi-grid">
            <div class="kpi">
              <div class="kpi-lbl"><span>爆款评分</span><span>/100</span></div>
              <div class="kpi-val" id="m-score" style="color:var(--gold)">--</div>
              <div class="mini-bar"><i id="bar-score" style="width:0%"></i></div>
            </div>
            <div class="kpi">
              <div class="kpi-lbl"><span>成片时长</span><span id="m-aspect-tag">9:16</span></div>
              <div class="kpi-val" id="m-dur">--</div>
              <div class="kpi-sub" id="m-avg">平均切镜 --</div>
            </div>
            <div class="kpi">
              <div class="kpi-lbl"><span>分镜 / 字幕</span><span>SYNC</span></div>
              <div class="kpi-val" id="m-scenes">--</div>
              <div class="kpi-sub" id="m-subs">动态关键词高亮</div>
            </div>
            <div class="kpi">
              <div class="kpi-lbl"><span>已匹配素材</span><span>A/B-ROLL</span></div>
              <div class="kpi-val" id="m-assets">--</div>
              <div class="kpi-sub" id="m-noise">智能提纯就绪</div>
            </div>
          </div>

          <div class="section-lbl" style="margin-top:12px">
            <span>3 秒黄金开场备选（点击一键替换第 1 镜）</span>
          </div>
          <div id="hooks-grid" class="hooks-grid">
            <div class="hook-card" style="grid-column:1/-1;cursor:default;color:var(--muted);font-size:12px">生成时间轴后，自动提供 3 种不同节奏的开场钩子。</div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-hd">
          <span>多轨时间轴</span>
          <span id="tl-summary" style="font-family:var(--mono);font-size:11px;color:var(--muted)">0.00s</span>
        </div>
        <div class="panel-bd">
          <div class="shot-tools">
            <span>拖动 VIDEO 镜头排序，或选中后按 Alt + ← / →</span>
            <button class="btn btn-sm" id="shot-undo" disabled title="撤销镜头排序、复制、新增或删除">↶ 撤销</button>
            <button class="btn btn-sm" id="shot-redo" disabled title="重做镜头操作">↷ 重做</button>
          </div>
          <div id="timeline-box" class="tl-wrap">
            <div style="color:var(--muted);font-size:12px">等待生成多轨时间轴...</div>
          </div>
          <form id="tl-edit" class="tl-edit" hidden>
            <strong id="tl-shot"></strong>
            <label for="tl-duration">目标时长（秒）</label>
            <input id="tl-duration" type="number" min="1.2" max="20" step="0.001" required />
            <button id="tl-apply" class="btn btn-sm" type="submit">应用时长</button>
            <button id="shot-copy" class="btn btn-sm" type="button">复制镜头</button>
            <output id="tl-range"></output>
          </form>
        </div>
      </div>

      <div class="panel">
        <div class="tab-bar">
          <button class="tab-btn active" data-tab="storyboard">分镜导演台 <span class="tab-cnt" id="cnt-scenes">0</span></button>
          <button class="tab-btn" data-tab="subjects">人物与素材 <span class="tab-cnt" id="cnt-assets">0</span></button>
          <button class="tab-btn" data-tab="nle">调用剪辑软件 <span class="tab-cnt" id="cnt-nles">0</span></button>
          <button class="tab-btn" data-tab="publish">发布文案包</button>
          <button class="tab-btn" data-tab="ingest">采集诊断 <span class="tab-cnt" id="cnt-segs">0</span></button>
          <button class="tab-btn" data-tab="code">工程源码</button>
          <div style="margin-left:auto;display:flex;align-items:center;gap:6px">
            <button class="btn btn-sm" id="btn-add-scene" disabled>+ 新增镜头</button>
            <button class="btn btn-sm btn-glow" id="btn-rebuild" disabled>应用修改</button>
          </div>
        </div>
        <div class="panel-bd">
          <div id="pane-storyboard" class="tab-pane active">
            <div id="scenes-list" class="scenes-list">
              <div style="color:var(--muted);font-size:12px">在左侧选择模板或混合素材文件夹后，点击「开始智能剪辑」即可生成交互式分镜。</div>
            </div>
          </div>

          <div id="pane-subjects" class="tab-pane">
            <div id="subject-summary" class="chip-wrap" style="margin-top:0;margin-bottom:10px"></div>
            <div id="subject-grid" class="asset-grid">
              <div style="color:var(--muted);font-size:12px">指定素材目录或使用「文件夹自动开剪」后，在此查看自动识别的人物特写、口播主镜、空镜、产品录屏、BGM 与转场音效。</div>
            </div>
          </div>

          <div id="pane-nle" class="tab-pane">
            <div class="section-lbl" style="margin-top:0">
              <span>本机可用剪辑软件与导出引擎</span>
              <button class="btn btn-sm" id="btn-refresh-nles">重新探测</button>
            </div>
            <div id="nle-grid" class="nle-grid"></div>
            <div class="section-lbl"><span>自定义外部剪辑软件 / CLI 钩子</span></div>
            <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:7px">
              <input id="custom-bin" placeholder="外部软件可执行文件路径" />
              <input id="custom-args" placeholder="参数模板（支持 {timeline},{fcpxml},{capcutDir}）" value="{timeline}" />
              <button class="btn btn-sm btn-glow" id="btn-run-custom">执行调用</button>
            </div>
          </div>

          <div id="pane-publish" class="tab-pane">
            <div id="publish-box" style="color:var(--muted);font-size:12px">生成时间轴后自动产出封面大字、各平台标题、推荐标签与置顶互动评论。</div>
          </div>

          <div id="pane-ingest" class="tab-pane">
            <div id="ingest-meta" class="chip-wrap" style="margin-top:0;margin-bottom:10px"></div>
            <div id="ingest-list" class="seg-list">
              <div style="color:var(--muted);font-size:12px">运行采集后查看句级钩子评分、信息密度与提纯明细。</div>
            </div>
          </div>

          <div id="pane-code" class="tab-pane">
            <div class="code-bar">
              <div class="pill-group">
                <button class="pill-btn active" data-code="ass">subtitles.ass</button>
                <button class="pill-btn" data-code="srt">subtitles.srt</button>
                <button class="pill-btn" data-code="fcpxml">timeline.fcpxml</button>
                <button class="pill-btn" data-code="premiereXml">premiere.xml</button>
                <button class="pill-btn" data-code="capcutJson">capcut.json</button>
                <button class="pill-btn" data-code="ffmpegPs1">render.ps1</button>
                <button class="pill-btn" data-code="ffmpegSh">render.sh</button>
              </div>
              <div style="display:flex;gap:6px">
                <button class="btn btn-sm" id="btn-copy-code">复制</button>
                <button class="btn btn-sm btn-glow" id="btn-dl-code">下载文件</button>
              </div>
            </div>
            <pre id="code-view" class="code-view">// 生成时间轴后在此预览并下载工程源码</pre>
          </div>
        </div>
      </div>
    </section>

    <!-- Right Column: Live Stage Monitor -->
    <aside class="stage-col">
      <div class="panel">
        <div class="panel-hd"><span>生成 MP4</span><span class="badge">本机渲染</span></div>
        <div class="panel-bd">
          <div class="movie-controls">
            <select id="movie-quality" aria-label="MP4 画质">
              <option value="preview">快速预览</option>
              <option value="full">原尺寸</option>
            </select>
            <button class="btn btn-sm btn-primary" id="movie-render" disabled>生成视频</button>
            <button class="btn btn-sm" id="movie-cancel" hidden>取消</button>
          </div>
          <p id="movie-status" role="status">生成时间轴后，即可在此试听、预览和下载。</p>
          <div id="movie-result" hidden>
            <video controls playsinline id="movie-player" aria-label="MP4 成片"></video>
            <a id="movie-download" class="btn btn-sm btn-primary" download>下载 MP4</a>
          </div>
        </div>
      </div>
      <div class="panel">
        <div class="panel-hd">
          <span>分镜预览</span>
          <div style="display:flex;gap:5px">
            <button class="btn btn-sm" id="btn-rate">1.0x</button>
            <button class="btn btn-sm" id="btn-guides">安全区</button>
          </div>
        </div>
        <div class="panel-bd">
          <div id="device-frame" class="device-frame">
            <div id="stage-viewport" class="stage-vp">
              <div id="stage-bg" class="stage-bg-layer"></div>
              <div class="notch"></div>
              <div id="stage-top" class="accent-bar top"></div>
              <div id="stage-bot" class="accent-bar bot"></div>
              <div class="safe-guide"></div>
              <div class="stage-hud">
                <span id="stage-scene-tag">CLIPFORGE</span>
                <span id="stage-res-tag">1080×1920</span>
              </div>
              <div id="stage-hook-banner" class="hook-banner"></div>
              <div class="stage-center">
                <div id="stage-motion" class="stage-motion-tag">READY</div>
                <div id="stage-beat" class="stage-headline">等待生成成片预览</div>
              </div>
              <div id="stage-subtitle" class="stage-sub">选择示例或导入素材目录，即可实时预览分镜与动态高亮字幕</div>
            </div>
          </div>

          <div class="ctrl-bar">
            <button class="btn btn-sm btn-primary" id="btn-play" disabled>▶ 播放</button>
            <input id="scrubber" class="scrubber" type="range" min="0" max="1000" value="0" disabled />
            <span id="timecode" class="tc">0.0s / 0.0s</span>
          </div>
          <div style="margin-top:8px;font-size:11px;color:var(--subtle);text-align:center">
            点击任意分镜卡或时间轴轨道即可精准跳转
          </div>
        </div>
      </div>
    </aside>
  </main>

  <div id="toast" class="toast-float"></div>

  <script>
    const state = {
      catalog: null,
      activeCategory: 'all',
      selectedTemplate: 'hook-pain-solution',
      selectedAspect: '9:16',
      selectedTheme: 'cyber-gold',
      brief: null,
      mediaIndex: null,
      nles: null,
      storyboard: null,
      timeline: null,
      quality: null,
      previews: { ass: '', srt: '', fcpxml: '', premiereXml: '', ffmpegPs1: '', ffmpegSh: '', capcutJson: '' },
      activeCodeKey: 'ass',
      playing: false,
      playRate: 1.0,
      playheadMs: 0,
      lastFrameTs: 0,
      rafId: null,
      toastTimer: null
    };

    const $ = (id) => document.getElementById(id);

    const installMovies = ${installMp4Controls.toString()};
    const movie = installMovies({ $, state, prepareExport, stopPlayback });
    const scenesUI = (${installSceneControls.toString()})({
      $, state, showToast, createEditor: ${createSceneEditor.toString()}, dropPosition: ${dropPosition.toString()},
      snapshot() {
        const board = structuredClone(state.storyboard);
        syncEditsFromDom(board);
        return board;
      },
      rebuild: (board) => rebuildFromState('镜头和字幕已同步', board),
      select(index) {
        const clip = state.timeline.tracks.video[index];
        selectShot(clip);
        renderStageAt(clip.startMs);
      }
    });
    let drafts;
    let editsPending = false;
    document.addEventListener('input', (event) => {
      if (event.target.matches('[data-idx],[data-dur],[data-motion],#beat-sync,#beat-bpm,#assets-dir')) {
        editsPending = true;
        movie.invalidate();
      }
    });

    async function prepareExport() {
      if (!editsPending) return;
      syncEditsFromDom();
      await rebuildFromState('已同步最新分镜');
    }
    function draftSnapshot() {
      const storyboard = structuredClone(state.storyboard);
      syncEditsFromDom(storyboard);
      return {
        title: String(state.brief.title || storyboard.title || '未命名项目').slice(0, 56),
        source: $('source-text').value, brief: state.brief, storyboard,
        assetsDir: $('assets-dir').value.trim(), template: state.selectedTemplate,
        aspect: state.selectedAspect, subtitleTheme: state.selectedTheme,
        speechRate: Number($('speech-rate').value), bpm: Number($('beat-bpm').value),
        beatSync: $('beat-sync').checked, playheadMs: state.playheadMs
      };
    }

    async function restoreDraft(draft) {
      const data = await apiFetch('/api/rebuild', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief: draft.brief, storyboard: draft.storyboard, assetsDir: draft.assetsDir,
          aspect: draft.aspect, subtitleTheme: draft.subtitleTheme, beatSync: draft.beatSync, bpm: draft.bpm
        })
      });
      stopPlayback();
      Object.assign(state, {
        brief: draft.brief, storyboard: data.storyboard, timeline: data.timeline,
        quality: data.quality, previews: data.previews, mediaIndex: data.mediaIndex,
        selectedTemplate: draft.template, selectedAspect: draft.aspect, selectedTheme: draft.subtitleTheme
      });
      $('source-text').value = draft.source;
      $('assets-dir').value = draft.assetsDir;
      $('beat-sync').checked = draft.beatSync;
      $('beat-bpm').value = draft.bpm;
      $('speech-rate').value = draft.speechRate;
      $('speed-val').textContent = Number(draft.speechRate).toFixed(2) + 'x';
      $('tpl-active-id').textContent = draft.template;
      document.querySelector('[data-mode="script"]').click();
      for (const button of document.querySelectorAll('[data-aspect],[data-theme]')) {
        button.classList.toggle('active', button.dataset.aspect === draft.aspect || button.dataset.theme === draft.subtitleTheme);
      }
      renderTemplateCatalog();
      renderWorkspace(data.renderId);
      renderStageAt(draft.playheadMs || 0);
      if (draft.assetsDir && !data.mediaIndex?.assets?.length) showToast('素材目录为空或不可用，请重新关联素材并重建时间轴');
    }

    function showToast(msg) {
      const el = $('toast');
      el.textContent = msg;
      el.classList.add('show');
      if (state.toastTimer) clearTimeout(state.toastTimer);
      state.toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
    }

    function escapeRegExp(str) {
      const specials = '.*+?^$()|[]{}' + String.fromCharCode(92);
      let out = '';
      for (let i = 0; i < str.length; i++) {
        out += specials.includes(str[i]) ? String.fromCharCode(92) + str[i] : str[i];
      }
      return out;
    }

    function escapeHtml(str) {
      return String(str || '').replace(/[&<>"']/g, (ch) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
    }

    async function apiFetch(url, opts) {
      const res = await fetch(url, opts);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      return data;
    }

    function renderTemplateCatalog() {
      if (!state.catalog) return;
      const cats = [{ id: 'all', labelZh: '全部' }, ...Object.values(state.catalog.categories)];
      const catWrap = $('cat-pills');
      catWrap.innerHTML = '';
      cats.forEach((cat) => {
        const b = document.createElement('button');
        b.className = 'pill-btn' + (state.activeCategory === cat.id ? ' active' : '');
        b.textContent = cat.labelZh;
        b.addEventListener('click', () => {
          state.activeCategory = cat.id;
          renderTemplateCatalog();
        });
        catWrap.appendChild(b);
      });

      const grid = $('tpl-grid');
      grid.innerHTML = '';
      const allTpls = Object.values(state.catalog.templates);
      const filtered = state.activeCategory === 'all' ? allTpls : allTpls.filter((t) => t.category === state.activeCategory);
      filtered.forEach((t) => {
        const card = document.createElement('button');
        card.className = 'tpl-card' + (state.selectedTemplate === t.id ? ' active' : '');
        card.innerHTML =
          '<div class="tpl-top"><span class="tpl-badge">' + escapeHtml(t.badge || t.category) + '</span><span class="tpl-dur">~' + t.targetDurationSec + 's</span></div>' +
          '<div class="tpl-name">' + escapeHtml(t.nameZh) + '</div>' +
          '<div class="tpl-desc">' + escapeHtml(t.descriptionZh || t.description) + '</div>';
        card.addEventListener('click', () => {
          state.selectedTemplate = t.id;
          $('tpl-active-id').textContent = t.id;
          renderTemplateCatalog();
        });
        grid.appendChild(card);
      });
    }

    function renderNlePanel() {
      const grid = $('nle-grid');
      if (!state.nles?.engines) return;
      const list = Object.values(state.nles.engines);
      const readyCount = list.filter((e) => e.available).length;
      $('cnt-nles').textContent = readyCount;
      const pillNle = $('pill-nle');
      pillNle.innerHTML = '<i class="dot"></i> 本机已就绪 ' + readyCount + ' 款软件';
      pillNle.className = 'badge ' + (readyCount > 0 ? 'ok' : '');

      grid.innerHTML = '';
      list.forEach((eng) => {
        const card = document.createElement('div');
        card.className = 'nle-card' + (eng.available ? ' ready' : '');
        const badge = eng.available ? '<span class="badge ok">已就绪</span>' : '<span class="badge">可导出</span>';
        const btnLabel = eng.id === 'ffmpeg' ? '直接渲染 MP4' : (eng.available ? '导出并调用软件' : '导出工程文件');
        card.innerHTML =
          '<div class="nle-hd"><span>' + escapeHtml(eng.nameZh) + '</span>' + badge + '</div>' +
          '<div class="nle-meta">' + escapeHtml(eng.exportFormat) + '</div>' +
          '<button class="btn btn-sm ' + (eng.available ? 'btn-primary' : 'btn-glow') + '" data-invoke-nle="' + escapeHtml(eng.id) + '">' + btnLabel + '</button>';
        grid.appendChild(card);
      });
      grid.querySelectorAll('[data-invoke-nle]').forEach((btn) => {
        btn.addEventListener('click', () => invokeNleFromUi(btn.getAttribute('data-invoke-nle'), true));
      });
    }

    function renderSubjectsPanel() {
      const mi = state.mediaIndex;
      const sumEl = $('subject-summary');
      const grid = $('subject-grid');
      if (!mi || !mi.assets || mi.assets.length === 0) {
        $('cnt-assets').textContent = '0';
        return;
      }
      const s = mi.subjectSummary || {};
      $('cnt-assets').textContent = mi.assets.length;
      sumEl.innerHTML =
        '<span class="chip gold">人物素材 ' + (s.personAssets || 0) + '</span>' +
        '<span class="chip blue">A-Roll 主镜 ' + (s.aRollCount || 0) + '</span>' +
        '<span class="chip green">B-Roll 空镜/录屏 ' + (s.bRollCount || 0) + '</span>' +
        '<span class="chip">BGM ' + (s.bgmCount || 0) + ' · SFX ' + (s.sfxCount || 0) + '</span>';
      grid.innerHTML = '';
      mi.assets.forEach((a) => {
        const sp = a.subjectProfile || {};
        const card = document.createElement('div');
        card.className = 'asset-card' + (sp.hasPerson ? ' person' : '');
        card.innerHTML =
          '<div style="display:flex;justify-content:space-between;gap:4px"><strong>' + escapeHtml(a.filename) + '</strong><span class="badge">' + escapeHtml(a.category || a.kind) + '</span></div>' +
          '<div style="font-family:var(--mono);font-size:10px;color:var(--muted)">' + escapeHtml((sp.hasPerson ? '人物 · ' : '') + (sp.shotSize || '') + ' · ' + (sp.cameraAngle || '') + ' · ' + (a.duration || 0) + 's') + '</div>' +
          '<div class="chip-wrap" style="margin-top:2px">' + (sp.recommendedRoles || []).map((r) => '<span class="chip blue">' + escapeHtml(r) + '</span>').join('') + '</div>';
        grid.appendChild(card);
      });
    }

    async function invokeNleFromUi(engine, launch) {
      if (!state.timeline || !state.storyboard) return showToast('请先生成时间轴再调用剪辑软件');
      showToast('正在导出工程并调度 ' + engine + ' ...');
      try {
        await prepareExport();
        const payload = { brief: state.brief, storyboard: state.storyboard, timeline: state.timeline, engine, launch };
        if (engine === 'custom') {
          payload.customExecutable = $('custom-bin').value.trim();
          payload.customArgs = $('custom-args').value.split(',').map((s) => s.trim()).filter(Boolean);
        }
        const data = await apiFetch('/api/invoke-nle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        showToast((data.nle?.message || '已完成') + '\\n输出目录: ' + data.outputDir);
      } catch (err) {
        showToast('调用失败: ' + err.message);
      }
    }

    async function runAutoFolder() {
      if (drafts && !drafts.flush()) return;
      const workspaceDir = $('auto-folder-path').value.trim();
      if (!workspaceDir) return showToast('请先输入一个包含脚本或素材的本地目录路径');
      stopPlayback();
      $('btn-auto-folder').disabled = true;
      try {
        const data = await apiFetch('/api/auto-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspaceDir,
            template: state.selectedTemplate,
            aspect: state.selectedAspect,
            subtitleTheme: state.selectedTheme,
            speechRate: Number($('speech-rate').value),
            beatSync: $('beat-sync').checked,
            bpm: Number($('beat-bpm').value)
          })
        });
        drafts?.detach();
        state.brief = data.brief;
        state.mediaIndex = data.mediaIndex;
        state.storyboard = data.storyboard;
        state.timeline = data.timeline;
        state.quality = data.quality || null;
        state.previews = data.previews || state.previews;
        $('assets-dir').value = data.workspaceDir;
        $('source-text').value = '# ' + data.brief.title + '\\n\\n' + data.brief.segments.map((s) => s.text).join('\\n');
        renderWorkspace(data.renderId);
        showToast('自动识别完成：发现 ' + (data.mediaIndex?.summary?.total || 0) + ' 个素材并完成 A/B-Roll 编排');
      } catch (err) {
        showToast('自动识别失败: ' + err.message);
      } finally {
        $('btn-auto-folder').disabled = false;
      }
    }

    async function initStudio() {
      try {
        const [status, catalog, nles] = await Promise.all([apiFetch('/api/status'), apiFetch('/api/catalog'), apiFetch('/api/engines')]);
        state.catalog = catalog;
        movie.available(status.ffmpeg.available);
        state.nles = nles;
        renderNlePanel();

        const engEl = $('pill-engine');
        engEl.innerHTML = '<i class="dot"></i> ' + (status.ai.enabled ? 'AI 增强模式' : '本地极速引擎');
        engEl.className = 'badge ok';

        const sWrap = $('sample-pills');
        sWrap.innerHTML = '';
        catalog.samples.forEach((s, idx) => {
          const b = document.createElement('button');
          b.className = 'pill-btn' + (idx === 0 ? ' active' : '');
          b.textContent = s.label;
          b.addEventListener('click', async () => {
            sWrap.querySelectorAll('.pill-btn').forEach((x) => x.classList.remove('active'));
            b.classList.add('active');
            const sample = await apiFetch('/api/sample?id=' + encodeURIComponent(s.id));
            $('source-text').value = sample.content || '';
            if (sample.recommendedTemplate) {
              state.selectedTemplate = sample.recommendedTemplate;
              $('tpl-active-id').textContent = sample.recommendedTemplate;
              renderTemplateCatalog();
            }
            showToast('已加载示例「' + s.label + '」');
          });
          sWrap.appendChild(b);
        });

        renderTemplateCatalog();
      } catch (err) {
        showToast('初始化失败: ' + err.message);
      }
    }

    function renderStageAt(ms) {
      const tl = state.timeline;
      if (!tl) return;
      const total = Math.max(1, tl.totalDurationMs);
      const clamped = Math.max(0, Math.min(total, ms));
      state.playheadMs = clamped;

      $('scrubber').value = String(Math.round((clamped / total) * 1000));
      $('timecode').textContent = (clamped / 1000).toFixed(1) + 's / ' + (total / 1000).toFixed(1) + 's';
      document.querySelectorAll('.playhead').forEach((ph) => { ph.style.left = ((clamped / total) * 100).toFixed(2) + '%'; });

      const clip = tl.tracks.video.find((v) => clamped >= v.startMs && clamped < v.endMs) || tl.tracks.video[tl.tracks.video.length - 1];
      const sub = tl.tracks.subtitles.find((s) => clamped >= s.startMs && clamped < s.endMs);
      const ov = tl.tracks.overlays.find((o) => clamped >= o.startMs && clamped < o.endMs);

      const frame = $('device-frame');
      const vp = $('stage-viewport');
      frame.classList.toggle('landscape', tl.aspect.id === '16:9');
      vp.classList.remove('aspect-16-9', 'aspect-1-1', 'motion-zoom-in', 'motion-zoom-out', 'motion-punch-in', 'motion-pan-left', 'motion-pan-right');
      if (tl.aspect.id === '16:9') vp.classList.add('aspect-16-9');
      else if (tl.aspect.id === '1:1') vp.classList.add('aspect-1-1');

      $('stage-res-tag').textContent = tl.aspect.width + '×' + tl.aspect.height;
      if (clip) {
        vp.classList.add('motion-' + (clip.motion || 'zoom-in'));
        $('stage-bg').style.background = 'radial-gradient(circle at 50% 28%, ' + (clip.palette?.secondary || '#3b82f6') + '35, ' + (clip.palette?.bg || '#09090b') + ' 72%)';
        $('stage-top').style.background = clip.palette?.accent || '#facc15';
        $('stage-bot').style.background = clip.palette?.accent || '#facc15';
        $('stage-scene-tag').textContent = clip.sceneId.toUpperCase() + ' · ' + (clip.category || clip.role).toUpperCase();
        $('stage-motion').textContent = (clip.motion || 'zoom-in').toUpperCase() + ' · ' + (clip.transition || 'cut').toUpperCase();
        $('stage-beat').textContent = clip.cardHeadline || clip.beatLabel;

        document.querySelectorAll('.sc-card').forEach((card) => {
          card.classList.toggle('active', card.getAttribute('data-scene-id') === clip.sceneId);
        });
      }

      const banner = $('stage-hook-banner');
      if (ov) {
        banner.style.display = 'block';
        banner.textContent = ov.text;
      } else {
        banner.style.display = 'none';
      }

      const subEl = $('stage-subtitle');
      subEl.className = 'stage-sub' + (tl.subtitleTheme === 'neon-impact' ? ' theme-neon' : tl.subtitleTheme === 'minimal-clean' ? ' theme-minimal' : '');
      if (sub) {
        let html = escapeHtml(sub.text);
        const kws = [...(sub.highlightWords || [])].sort((a, b) => b.length - a.length);
        for (const w of kws) {
          if (!w || w.length < 2) continue;
          html = html.replace(new RegExp(escapeRegExp(escapeHtml(w)), 'gi'), (m) => '<span class="hl">' + m + '</span>');
        }
        subEl.innerHTML = html;
      } else {
        subEl.textContent = '';
      }
    }

    function stopPlayback() {
      state.playing = false;
      $('stage-viewport').classList.remove('playing');
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = null;
      $('btn-play').textContent = '▶ 播放';
    }

    function togglePlayback() {
      if (!state.timeline) return;
      if (state.playing) return stopPlayback();
      state.playing = true;
      $('stage-viewport').classList.add('playing');
      if (state.playheadMs >= state.timeline.totalDurationMs - 50) state.playheadMs = 0;
      state.lastFrameTs = performance.now();
      $('btn-play').textContent = '⏸ 暂停';

      const tick = (now) => {
        if (!state.playing) return;
        const delta = (now - state.lastFrameTs) * state.playRate;
        state.lastFrameTs = now;
        const nextMs = state.playheadMs + delta;
        if (nextMs >= state.timeline.totalDurationMs) {
          renderStageAt(state.timeline.totalDurationMs);
          stopPlayback();
          return;
        }
        renderStageAt(nextMs);
        state.rafId = requestAnimationFrame(tick);
      };
      state.rafId = requestAnimationFrame(tick);
    }

    function renderCodeView() {
      $('code-view').textContent = state.previews[state.activeCodeKey] || '// 暂无内容';
      document.querySelectorAll('[data-code]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-code') === state.activeCodeKey);
      });
    }

    function syncEditsFromDom(target = state.storyboard) {
      if (!state.storyboard) return;
      document.querySelectorAll('[data-idx]').forEach((el) => {
        const i = Number(el.getAttribute('data-idx'));
        if (target.scenes[i]) target.scenes[i].narration = el.value.trim();
      });
      document.querySelectorAll('[data-dur]').forEach((el) => {
        const i = Number(el.getAttribute('data-dur'));
        if (target.scenes[i]) target.scenes[i].estimatedDurationSec = Math.max(1.2, Number(el.value) || 3);
      });
      document.querySelectorAll('[data-motion]').forEach((el) => {
        const i = Number(el.getAttribute('data-motion'));
        if (target.scenes[i]) target.scenes[i].motion = el.value;
      });
    }

    function renderPublishPack() {
      const pack = state.storyboard?.publishPack;
      if (!pack) return;
      const box = $('publish-box');
      const titlesHtml = Object.entries(pack.titles || {}).map(([k, v]) =>
        '<div class="pub-item"><div class="pub-item-hd"><span>' + escapeHtml(k) + '</span><button class="btn btn-icon" data-copy-txt="' + escapeHtml(v) + '">复制</button></div><div>' + escapeHtml(v) + '</div></div>'
      ).join('');
      const tagsStr = (pack.hashtags || []).join(' ');

      box.innerHTML =
        '<div class="pub-grid">' +
          '<div class="cover-mock">' +
            '<span class="cover-corner">' + escapeHtml(pack.cover?.cornerTag || '实测') + '</span>' +
            '<div><div class="cover-big">' + escapeHtml(pack.cover?.headline || '') + '</div><div class="cover-sub">' + escapeHtml(pack.cover?.subheadline || '') + '</div></div>' +
          '</div>' +
          '<div>' +
            titlesHtml +
            '<div class="pub-item"><div class="pub-item-hd"><span>推荐标签</span><button class="btn btn-icon" data-copy-txt="' + escapeHtml(tagsStr) + '">复制全部</button></div><div class="chip-wrap" style="margin-top:4px">' +
              (pack.hashtags || []).map((t) => '<span class="chip blue">' + escapeHtml(t) + '</span>').join('') +
            '</div></div>' +
            '<div class="pub-item"><div class="pub-item-hd"><span>置顶互动评论</span><button class="btn btn-icon" data-copy-txt="' + escapeHtml(pack.pinnedComment || '') + '">复制</button></div><div>' + escapeHtml(pack.pinnedComment || '') + '</div></div>' +
          '</div>' +
        '</div>';

      box.querySelectorAll('[data-copy-txt]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(btn.getAttribute('data-copy-txt'));
            showToast('已复制到剪贴板');
          } catch {
            showToast('复制失败，请手动复制');
          }
        });
      });
    }

    function renderWorkspace(renderId, newProject = true) {
      if (newProject) scenesUI.reset();
      movie.load(renderId);
      const { brief, storyboard, timeline } = state;
      if (!storyboard || !timeline) return;

      $('mode-badge').textContent = storyboard.templateName || storyboard.templateId;
      $('m-score').textContent = storyboard.viralScore.total;
      $('bar-score').style.width = storyboard.viralScore.total + '%';
      $('m-dur').textContent = timeline.totalDurationSec.toFixed(1) + 's';
      $('m-aspect-tag').textContent = timeline.aspect.id;
      $('m-avg').textContent = '平均 ' + storyboard.viralScore.avgShotDurationSec + 's/镜';
      $('m-scenes').textContent = storyboard.scenes.length + ' / ' + timeline.tracks.subtitles.length;
      $('cnt-scenes').textContent = storyboard.scenes.length;
      const beatTag = timeline.beatSync?.enabled ? (' · ' + timeline.beatSync.bpm + ' BPM 卡点 ' + timeline.beatSync.snappedCuts + ' 镜') : '';
      $('tl-summary').textContent = timeline.aspect.id + ' · rev ' + (timeline.revision || 1) + ' · ' + timeline.totalDurationSec.toFixed(2) + 's' + beatTag;
      $('btn-export-bp').disabled = false;
      if (state.quality) {
        const qp = $('pill-quality');
        qp.textContent = '质检 ' + state.quality.score + '分 (' + state.quality.grade + ')';
        qp.className = 'badge ' + (state.quality.passed ? 'ok' : 'warn');
      }

      const ms = timeline.matchSummary || {};
      $('m-assets').textContent = (ms.matchedMedia || 0) + '/' + (ms.totalScenes || 0);
      $('m-noise').textContent = ms.personShots ? ('含 ' + ms.personShots + ' 个人物镜') : '动态视觉卡片模式';

      if (brief) {
        $('cnt-segs').textContent = brief.segments.length;
        const mFrag = document.createDocumentFragment();
        (brief.factAnchors || []).forEach((f) => {
          const sp = document.createElement('span'); sp.className = 'chip blue'; sp.textContent = f; mFrag.appendChild(sp);
        });
        (brief.keywords || []).slice(0, 10).forEach((k) => {
          const sp = document.createElement('span'); sp.className = 'chip'; sp.textContent = '# ' + k; mFrag.appendChild(sp);
        });
        $('ingest-meta').innerHTML = '';
        $('ingest-meta').appendChild(mFrag);

        const sFrag = document.createDocumentFragment();
        brief.segments.forEach((seg) => {
          const row = document.createElement('div');
          row.className = 'seg-card';
          const ts = typeof seg.startSec === 'number' ? ' [' + seg.startSec.toFixed(1) + 's–' + seg.endSec.toFixed(1) + 's]' : '';
          row.innerHTML =
            '<div class="seg-top"><span>' + escapeHtml(seg.id + ' · ' + (seg.claimType || seg.roleHint).toUpperCase() + ts) + '</span>' +
            '<span>Hook ' + seg.hookScore + ' · Density ' + seg.densityScore + '</span></div>' +
            '<div>' + escapeHtml(seg.text) + '</div>';
          sFrag.appendChild(row);
        });
        $('ingest-list').innerHTML = '';
        $('ingest-list').appendChild(sFrag);
      }

      const hGrid = $('hooks-grid');
      hGrid.innerHTML = '';
      (storyboard.hookAlternatives || []).forEach((hk) => {
        const card = document.createElement('button');
        card.className = 'hook-card';
        card.innerHTML = '<div class="hk-style"><span>' + escapeHtml(hk.style) + '</span><span>应用</span></div><div class="hk-text">' + escapeHtml(hk.narration) + '</div>';
        card.addEventListener('click', () => {
          if (!state.storyboard?.scenes?.[0]) return;
          syncEditsFromDom();
          state.storyboard.scenes[0].narration = hk.narration;
          state.storyboard.scenes[0].overlayTitle = hk.overlayTitle;
          rebuildFromState('已应用「' + hk.style + '」到第 1 镜');
        });
        hGrid.appendChild(card);
      });

      // 5-Track Timeline (VIDEO / VOICE / SUBS / SFX / BGM)
      const totalMs = Math.max(1, timeline.totalDurationMs);
      const tlFrag = document.createDocumentFragment();
      const mkLane = (name, items, cls, textFn) => {
        const row = document.createElement('div'); row.className = 'tl-row';
        const lbl = document.createElement('div'); lbl.className = 'tl-lbl'; lbl.textContent = name;
        const lane = document.createElement('div'); lane.className = 'tl-lane';
        lane.addEventListener('click', (e) => {
          const rect = lane.getBoundingClientRect();
          renderStageAt(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * totalMs);
        });
        (items || []).forEach((it, index) => {
          const blk = document.createElement(cls === 'v' ? 'button' : 'div');
          if (cls === 'v') {
            blk.type = 'button';
            blk.dataset.shot = it.sceneId;
            scenesUI.attach(blk, index);
            blk.setAttribute('aria-pressed', 'false');
            blk.setAttribute('aria-label', '编辑镜头 ' + it.sceneId + ' 的时长');
            blk.addEventListener('click', (event) => {
              stopPlayback();
              selectShot(it);
              if (!event.detail) {
                event.stopPropagation();
                renderStageAt(it.startMs);
              }
            });
          }
          blk.className = 'tl-clip ' + cls;
          const endVal = it.endMs !== undefined ? it.endMs : (it.startMs + (it.durationMs || 800));
          blk.style.left = ((it.startMs / totalMs) * 100).toFixed(2) + '%';
          blk.style.width = Math.max(1.4, ((endVal - it.startMs) / totalMs) * 100).toFixed(2) + '%';
          blk.title = textFn(it) + (cls === 'v' ? ' · 拖动排序，点击编辑' : '');
          blk.textContent = textFn(it);
          lane.appendChild(blk);
        });
        const ph = document.createElement('div'); ph.className = 'playhead'; lane.appendChild(ph);
        row.appendChild(lbl); row.appendChild(lane);
        return row;
      };
      tlFrag.appendChild(mkLane('VIDEO', timeline.tracks.video, 'v', (x) => x.sceneId + ' · ' + (x.category || x.motion)));
      tlFrag.appendChild(mkLane('VOICE', timeline.tracks.voice, 'vo', (x) => x.text));
      tlFrag.appendChild(mkLane('SUBS', timeline.tracks.subtitles, 'sub', (x) => x.text));
      if (timeline.tracks.sfx && timeline.tracks.sfx.length > 0) {
        tlFrag.appendChild(mkLane('SFX', timeline.tracks.sfx, 'sfx', (x) => x.relativePath || x.trigger || 'SFX'));
      }
      tlFrag.appendChild(mkLane('BGM', timeline.tracks.bgm, 'bgm', (x) => x.relativePath || 'BGM Ducking'));
      $('tl-edit').hidden = true;
      $('timeline-box').innerHTML = '';
      $('timeline-box').appendChild(tlFrag);

      // Storyboard Editor
      const scFrag = document.createDocumentFragment();
      const motions = ['punch-in', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right'];
      storyboard.scenes.forEach((sc, idx) => {
        const card = document.createElement('div');
        card.className = 'sc-card';
        card.setAttribute('data-scene-id', sc.id);
        const rCls = ['hook', 'pain', 'cta'].includes(sc.role) ? sc.role : '';
        const motionOpts = motions.map((m) => '<option value="' + m + '"' + (sc.motion === m ? ' selected' : '') + '>' + m + '</option>').join('');
        card.innerHTML =
          '<div>' +
            '<div class="role-tag ' + rCls + '">#' + (idx + 1) + ' ' + escapeHtml(sc.role) + '</div>' +
            '<div class="sc-actions">' +
              '<button class="btn btn-icon" data-move-up="' + idx + '" title="上移">↑</button>' +
              '<button class="btn btn-icon" data-move-dn="' + idx + '" title="下移">↓</button>' +
              '<button class="btn btn-icon" data-del="' + idx + '" title="删除" style="color:var(--rose)">×</button>' +
            '</div>' +
          '</div>' +
          '<div><textarea class="sc-narration" data-idx="' + idx + '"></textarea><div class="chip-wrap"></div></div>' +
          '<div style="display:flex;flex-direction:column;gap:5px;font-size:11px;color:var(--muted)">' +
            '<div style="display:flex;justify-content:space-between"><span>时长(秒)</span><span style="font-family:var(--mono)">' + escapeHtml(sc.transition) + '</span></div>' +
            '<input type="number" step="0.2" min="1.2" max="20" data-dur="' + idx + '" value="' + sc.estimatedDurationSec + '" />' +
            '<select data-motion="' + idx + '" style="padding:4px 6px;font-size:11px">' + motionOpts + '</select>' +
          '</div>';
        card.querySelector('textarea').value = sc.narration;
        const cw = card.querySelector('.chip-wrap');
        (sc.highlightWords || []).forEach((w) => {
          const sp = document.createElement('span'); sp.className = 'chip gold'; sp.textContent = w; cw.appendChild(sp);
        });
        card.addEventListener('click', (e) => {
          if (e.target.tagName === 'BUTTON' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
          const vClip = timeline.tracks.video[idx];
          if (vClip) renderStageAt(vClip.startMs + 40);
        });
        scFrag.appendChild(card);
      });
      $('scenes-list').innerHTML = '';
      $('scenes-list').appendChild(scFrag);

      editsPending = false;
      $('draft-save').disabled = !drafts;
      $('btn-export-top').disabled = false;
      $('btn-rebuild').disabled = false;
      $('btn-add-scene').disabled = false;
      $('btn-play').disabled = false;
      $('scrubber').disabled = false;

      renderSubjectsPanel();
      renderPublishPack();
      renderCodeView();
      renderStageAt(0);
    }

    async function runPlan(sample = null) {
      if (drafts && !drafts.flush()) return;
      const content = sample ? sample.content : $('source-text').value.trim();
      if (!content) return showToast('请先粘贴脚本、拖入文件或点击上方快速模板');
      stopPlayback();
      $('btn-plan').disabled = true;
      try {
        const data = await apiFetch('/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content,
            forceOffline: Boolean(sample),
            template: sample?.recommendedTemplate || state.selectedTemplate,
            aspect: state.selectedAspect,
            subtitleTheme: state.selectedTheme,
            speechRate: Number($('speech-rate').value),
            beatSync: $('beat-sync').checked,
            bpm: Number($('beat-bpm').value),
            assetsDir: sample ? undefined : $('assets-dir').value.trim() || undefined
          })
        });
        drafts?.detach();
        if (sample) {
          $('source-text').value = content;
          $('assets-dir').value = '';
          state.selectedTemplate = sample.recommendedTemplate || state.selectedTemplate;
          $('tpl-active-id').textContent = state.selectedTemplate;
          renderTemplateCatalog();
        }
        state.brief = data.brief;
        state.mediaIndex = data.mediaIndex || null;
        state.storyboard = data.storyboard;
        state.timeline = data.timeline;
        state.quality = data.quality || null;
        state.previews = data.previews || state.previews;
        renderWorkspace(data.renderId);
        showToast('生成完成 · 爆款分 ' + data.storyboard.viralScore.total + '/100 · 时长 ' + data.timeline.totalDurationSec + 's');
      } catch (err) {
        showToast('编排失败: ' + err.message);
      } finally {
        $('btn-plan').disabled = false;
      }
    }

    function selectShot(clip) {
      const index = state.storyboard.scenes.findIndex((scene) => scene.id === clip.sceneId);
      if (index < 0) return;
      const form = $('tl-edit');
      form.hidden = false;
      form.dataset.index = String(index);
      $('tl-shot').textContent = '镜头 ' + (index + 1);
      $('tl-duration').value = document.querySelector('[data-dur="' + index + '"]').value;
      $('tl-range').textContent = (clip.startMs / 1000).toFixed(2) + '–' +
        (clip.endMs / 1000).toFixed(2) + 's' + (clip.beatSnapped ? ' · 已对齐节拍' : '');
      document.querySelectorAll('[data-shot]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.shot === String(clip.sceneId)));
      });
    }

    $('tl-edit').addEventListener('submit', async (event) => {
      event.preventDefault();
      if ($('tl-apply').disabled) return;
      const index = Number($('tl-edit').dataset.index);
      syncEditsFromDom();
      const scene = state.storyboard.scenes[index];
      const previous = scene.estimatedDurationSec;
      scene.estimatedDurationSec = $('tl-duration').valueAsNumber;
      $('tl-apply').disabled = true;
      try {
        await rebuildFromState('已调整镜头时长并同步字幕');
        const clip = state.timeline.tracks.video.find((item) => item.sceneId === scene.id);
        if (clip) {
          selectShot(clip);
          renderStageAt(clip.startMs);
        }
      } catch (error) {
        scene.estimatedDurationSec = previous;
        showToast('调整失败：' + error.message);
      } finally {
        $('tl-apply').disabled = false;
      }
    });

    async function rebuildFromState(msg, board = state.storyboard) {
      if (!state.storyboard) return;
      stopPlayback();
      const data = await apiFetch('/api/rebuild', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief: state.brief,
          storyboard: board,
          aspect: state.selectedAspect,
          subtitleTheme: state.selectedTheme,
          beatSync: $('beat-sync').checked,
          bpm: Number($('beat-bpm').value),
          assetsDir: $('assets-dir').value.trim() || undefined
        })
      });
      if (data.storyboard) state.storyboard = data.storyboard;
      state.timeline = data.timeline;
      state.quality = data.quality || null;
      state.previews = data.previews || state.previews;
      state.mediaIndex = data.mediaIndex;
      renderWorkspace(data.renderId, false);
      drafts?.changed();
      showToast(msg || '已更新多轨时间轴与字幕');
    }

    async function exportBundle() {
      if (!state.timeline) return;
      $('btn-export-top').disabled = true;
      try {
        await prepareExport();
        const data = await apiFetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ brief: state.brief, storyboard: state.storyboard, timeline: state.timeline })
        });
        showToast('全套工程导出成功\\n' + data.outputDir);
      } catch (err) {
        showToast('导出失败: ' + err.message);
      } finally {
        $('btn-export-top').disabled = false;
      }
    }

    async function downloadActiveCode() {
      try { await prepareExport(); } catch (err) { return showToast(err.message); }
      const content = state.previews[state.activeCodeKey];
      if (!content) return showToast('请先生成时间轴');
      const nameMap = { ass: 'subtitles.ass', srt: 'subtitles.srt', fcpxml: 'timeline.fcpxml', premiereXml: 'premiere-project.xml', ffmpegPs1: 'render.ps1', ffmpegSh: 'render.sh', capcutJson: 'draft_content.json' };
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nameMap[state.activeCodeKey] || 'clipforge-output.txt';
      a.click();
      URL.revokeObjectURL(url);
      showToast('已开始下载 ' + a.download);
    }

    // Mode Switcher
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.getAttribute('data-mode');
        document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        $('mode-script').classList.toggle('active', m === 'script');
        $('mode-folder').classList.toggle('active', m === 'folder');
      });
    });

    $('aspect-grid').querySelectorAll('[data-aspect]').forEach((b) => {
      b.addEventListener('click', () => {
        syncEditsFromDom();
        state.selectedAspect = b.getAttribute('data-aspect');
        $('aspect-grid').querySelectorAll('[data-aspect]').forEach((x) => x.classList.toggle('active', x === b));
        if (state.storyboard) rebuildFromState('已切换画幅为 ' + state.selectedAspect);
      });
    });
    $('theme-grid').querySelectorAll('[data-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        syncEditsFromDom();
        state.selectedTheme = b.getAttribute('data-theme');
        $('theme-grid').querySelectorAll('[data-theme]').forEach((x) => x.classList.toggle('active', x === b));
        if (state.storyboard) rebuildFromState('已切换字幕风格');
      });
    });
    $('speech-rate').addEventListener('input', (e) => {
      $('speed-val').textContent = Number(e.target.value).toFixed(2) + 'x';
    });

    function loadLocalFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        $('source-text').value = String(reader.result || '');
        showToast('已导入文件: ' + file.name);
      };
      reader.readAsText(file, 'utf-8');
    }
    $('file-upload').addEventListener('change', (e) => loadLocalFile(e.target.files?.[0]));
    const dropWrap = $('drop-wrap');
    dropWrap.addEventListener('dragover', (e) => { e.preventDefault(); dropWrap.classList.add('dragover'); });
    dropWrap.addEventListener('dragleave', () => dropWrap.classList.remove('dragover'));
    dropWrap.addEventListener('drop', (e) => {
      e.preventDefault();
      dropWrap.classList.remove('dragover');
      loadLocalFile(e.dataTransfer?.files?.[0]);
    });

    $('btn-plan').addEventListener('click', () => runPlan());
    $('try-demo').addEventListener('click', async () => {
      if ((state.storyboard || $('source-text').value.trim()) && !confirm('示例将替换当前工作区。继续吗？')) return;
      $('try-demo').disabled = true;
      try {
        const sample = await apiFetch('/api/sample?id=ai-tool');
        await runPlan(sample);
      } catch (err) {
        showToast('示例加载失败：' + err.message);
      } finally {
        $('try-demo').disabled = false;
      }
    });
    $('btn-auto-folder').addEventListener('click', runAutoFolder);
    $('btn-refresh-nles').addEventListener('click', async () => {
      state.nles = await apiFetch('/api/engines');
      movie.available(state.nles.engines.ffmpeg.available);
      renderNlePanel();
      showToast('已刷新本机剪辑软件列表');
    });
    $('btn-run-custom').addEventListener('click', () => invokeNleFromUi('custom', true));
    async function exportBlueprintFile() {
      if (!state.timeline) return;
      try {
        await prepareExport();
        const data = await apiFetch('/api/blueprint/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ timeline: state.timeline })
        });
        const bp = data.blueprint;
        const blob = new Blob([JSON.stringify(bp, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (bp.id || 'clipforge-style') + '.cfbp.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('已导出可复用风格蓝图: ' + a.download);
      } catch (err) {
        showToast('导出蓝图失败: ' + err.message);
      }
    }

    $('btn-export-bp').addEventListener('click', exportBlueprintFile);
    $('pill-quality').addEventListener('click', () => {
      if (!state.quality) return showToast('请先生成时间轴');
      const q = state.quality;
      const reading = q.metrics?.subtitleReadability;
      const speed = reading ? '字幕峰值 ' + reading.peakCps + ' 字/秒，' + reading.fastSubtitles.length + ' 条偏快。\\n' : '';
      const detail = q.issues.length ? q.issues.map((i) => '[' + i.severity.toUpperCase() + '] ' + i.message).join('\\n') : '所有节奏、字幕与音轨检测全部通过！';
      showToast('质量体检 ' + q.score + '/100 (Grade ' + q.grade + ')\\n' + speed + detail);
    });
    $('btn-export-top').addEventListener('click', exportBundle);
    $('btn-rebuild').addEventListener('click', () => { syncEditsFromDom(); rebuildFromState(); });
    $('btn-add-scene').addEventListener('click', () => {
      if (!state.storyboard) return;
      const idx = state.storyboard.scenes.length + 1;
      const scene = {
        id: 'scene-' + idx, index: idx, role: 'insight', beatLabel: 'Custom Shot',
        narration: '补充一个高价值细节或对比案例，进一步提升收藏率！',
        overlayTitle: '', highlightWords: ['高价值', '收藏率'], visualKeywords: ['custom'],
        visualPrompt: 'Clean highlight visual', motion: 'zoom-in', transition: 'cut', bgmMood: 'upbeat',
        estimatedDurationSec: 3.6, sourceRef: null
      };
      scenesUI.edit({ type: 'insert', index: idx - 1, scene });
    });
    $('btn-play').addEventListener('click', togglePlayback);
    $('btn-guides').addEventListener('click', () => $('stage-viewport').classList.toggle('show-guides'));
    $('btn-rate').addEventListener('click', () => {
      const rates = [1.0, 1.25, 1.5];
      const next = rates[(rates.indexOf(state.playRate) + 1) % rates.length];
      state.playRate = next;
      $('btn-rate').textContent = next.toFixed(2).replace(/0$/, '') + 'x';
    });
    $('scrubber').addEventListener('input', (e) => {
      stopPlayback();
      if (!state.timeline) return;
      renderStageAt((Number(e.target.value) / 1000) * state.timeline.totalDurationMs);
    });
    $('source-text').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runPlan(); }
    });
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        $('pane-' + btn.getAttribute('data-tab')).classList.add('active');
      });
    });
    document.querySelectorAll('[data-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeCodeKey = btn.getAttribute('data-code');
        renderCodeView();
      });
    });
    $('btn-copy-code').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(state.previews[state.activeCodeKey] || '');
        showToast('已复制 ' + state.activeCodeKey);
      } catch {
        showToast('复制失败，请手动复制');
      }
    });
    $('btn-dl-code').addEventListener('click', downloadActiveCode);

    try {
      const createStore = ${createDraftStore.toString()};
      const installControls = ${installDraftControls.toString()};
      drafts = installControls({
        store: createStore(window.localStorage), state, $, showToast,
        snapshot: draftSnapshot, restore: restoreDraft
      });
    } catch {
      $('draft-status').textContent = '浏览器存储不可用，仍可剪辑和导出';
    }
    initStudio();
  </script>
</body>
</html>`;
}
