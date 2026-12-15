/**
 * ClipForge Web Studio UI (v0.2 — GitHub Universe / Linear Aurora DevTool Aesthetic)
 * - Multi-layered animated aurora glow + 40px technical micro-grid + frosted glass panels
 * - Category-filtered visual template cards, drag-and-drop file ingest, 4 creator sample presets
 * - 3-style Viral Hook Switcher, scene reorder/add/delete, Publish Pack (Cover + Hashtags + Pinned CTA)
 * - Live interactive device previewer (9:16 / 16:9 / 1:1) with motion simulation, 1x/1.5x speed & safe guides
 * - One-click copy & direct browser download for ASS / SRT / FFmpeg / CapCut draft JSON
 */

export function renderStudioHtml() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ClipForge Studio v0.3 · AI 人物全方位识别与多软件自动剪辑引擎</title>
  <style>
    :root {
      --bg: #070a10;
      --surface: rgba(18, 23, 33, 0.78);
      --surface-solid: #121721;
      --surface-2: rgba(11, 15, 23, 0.84);
      --hover: rgba(48, 54, 61, 0.55);
      --border: rgba(139, 148, 158, 0.22);
      --border-strong: rgba(139, 148, 158, 0.36);
      --fg: #eef3f9;
      --muted: #919cb0;
      --subtle: #667085;
      --blue: #58a6ff;
      --blue-glow: rgba(47, 129, 247, 0.32);
      --purple: #a371f7;
      --green: #3fb950;
      --green-btn: #238636;
      --green-btn-hover: #2ea043;
      --gold: #f5c542;
      --coral: #f85149;
      --cyan: #38bdf8;
      --radius: 12px;
      --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
      --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, "PingFang SC", "Microsoft YaHei", sans-serif;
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

    /* Multi-Layer Aurora + Precision Technical Grid Background */
    .bg-stage {
      position: fixed;
      inset: 0;
      z-index: -1;
      overflow: hidden;
      pointer-events: none;
      background: radial-gradient(circle at 50% 0%, #10192d 0%, #070a10 62%);
    }
    .bg-grid {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px);
      background-size: 40px 40px;
      mask-image: radial-gradient(ellipse 85% 75% at 50% 18%, #000 35%, transparent 100%);
      -webkit-mask-image: radial-gradient(ellipse 85% 75% at 50% 18%, #000 35%, transparent 100%);
    }
    .bg-aurora {
      position: absolute;
      border-radius: 999px;
      filter: blur(90px);
      opacity: 0.42;
      will-change: transform;
    }
    .aurora-a {
      width: 680px; height: 420px;
      top: -170px; left: 10%;
      background: radial-gradient(circle, rgba(47, 129, 247, 0.65), rgba(56, 189, 248, 0.12) 65%, transparent);
      animation: driftA 18s ease-in-out infinite alternate;
    }
    .aurora-b {
      width: 580px; height: 380px;
      top: -130px; right: 8%;
      background: radial-gradient(circle, rgba(163, 113, 247, 0.58), rgba(245, 197, 66, 0.14) 65%, transparent);
      animation: driftB 22s ease-in-out infinite alternate;
    }
    .aurora-c {
      width: 520px; height: 320px;
      bottom: -180px; left: 40%;
      background: radial-gradient(circle, rgba(63, 185, 80, 0.22), transparent 70%);
    }
    @keyframes driftA {
      from { transform: translate3d(0, 0, 0) scale(1); }
      to { transform: translate3d(55px, 28px, 0) scale(1.08); }
    }
    @keyframes driftB {
      from { transform: translate3d(0, 0, 0) scale(1); }
      to { transform: translate3d(-48px, 34px, 0) scale(1.06); }
    }

    /* Glass Top Header */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 11px 24px;
      background: rgba(7, 10, 16, 0.72);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 40;
    }
    .brand { display: flex; align-items: center; gap: 11px; }
    .brand-mark {
      width: 32px; height: 32px; border-radius: 9px;
      background: linear-gradient(135deg, #2f81f7 0%, #a371f7 52%, #f5c542 100%);
      display: grid; place-items: center;
      font-weight: 900; font-size: 13px; color: #070a10;
      box-shadow: 0 0 0 1px rgba(255,255,255,0.18), 0 6px 22px rgba(47, 129, 247, 0.35);
    }
    .crumb { display: flex; align-items: center; gap: 6px; font-size: 14px; flex-wrap: wrap; }
    .crumb .owner { color: var(--muted); }
    .crumb .sep { color: var(--subtle); }
    .crumb .repo { font-weight: 700; color: var(--fg); }
    .badge {
      font-size: 11px; font-family: var(--mono);
      padding: 2px 8px; border-radius: 999px;
      border: 1px solid var(--border); background: rgba(18, 23, 33, 0.85); color: var(--muted);
      display: inline-flex; align-items: center; gap: 5px;
    }
    .badge.ok { border-color: rgba(63, 185, 80, 0.45); color: var(--green); background: rgba(63, 185, 80, 0.09); }
    .badge.warn { border-color: rgba(245, 197, 66, 0.45); color: var(--gold); background: rgba(245, 197, 66, 0.09); }
    .badge.speed { border-color: rgba(88, 166, 255, 0.45); color: var(--blue); background: rgba(88, 166, 255, 0.1); }
    .dot { width: 6px; height: 6px; border-radius: 999px; background: currentColor; }

    .topbar-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

    /* Workspace Layout */
    .workspace {
      display: grid;
      grid-template-columns: 392px minmax(0, 1fr) 316px;
      gap: 16px;
      padding: 16px 24px 36px;
      max-width: 1760px;
      margin: 0 auto;
      align-items: start;
    }
    @media (max-width: 1360px) {
      .workspace { grid-template-columns: 360px minmax(0, 1fr); }
      .stage-col { grid-column: 1 / -1; }
    }
    @media (max-width: 920px) {
      .workspace { grid-template-columns: 1fr; padding: 12px; }
    }

    /* Glass Panel */
    .panel {
      background: var(--surface);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05) inset, 0 12px 36px rgba(0, 0, 0, 0.34);
      overflow: hidden;
    }
    .panel-hd {
      padding: 11px 14px;
      border-bottom: 1px solid var(--border);
      background: rgba(11, 15, 23, 0.55);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      font-size: 12px; font-weight: 600; color: var(--fg);
    }
    .panel-bd { padding: 14px; }

    .section-lbl {
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.7px;
      color: var(--muted); margin: 14px 0 8px; display: flex; align-items: center; justify-content: space-between;
    }
    .section-lbl:first-child { margin-top: 0; }

    /* Sample & Category Pills */
    .pill-group { display: flex; gap: 6px; flex-wrap: wrap; }
    .pill-btn {
      font-size: 11px; font-weight: 600; padding: 4px 9px; border-radius: 999px;
      border: 1px solid var(--border); background: var(--surface-2); color: var(--muted);
      cursor: pointer; transition: all 0.14s ease;
    }
    .pill-btn:hover { color: var(--fg); border-color: var(--border-strong); background: var(--hover); }
    .pill-btn.active {
      color: #ffffff; border-color: rgba(88, 166, 255, 0.65);
      background: linear-gradient(135deg, rgba(31, 111, 235, 0.35), rgba(163, 113, 247, 0.25));
      box-shadow: 0 0 12px rgba(47, 129, 247, 0.2);
    }

    /* Dropzone Textarea */
    .drop-wrap { position: relative; }
    .drop-wrap.dragover textarea {
      border-color: var(--cyan);
      box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.22);
    }
    textarea, input, select {
      width: 100%;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--fg);
      border-radius: 8px;
      padding: 9px 11px;
      font-size: 13px;
      font-family: inherit;
      outline: none;
      transition: border-color 0.14s, box-shadow 0.14s;
    }
    textarea:focus, input:focus, select:focus {
      border-color: var(--blue);
      box-shadow: 0 0 0 3px rgba(88, 166, 255, 0.18);
    }
    textarea#source-text { min-height: 168px; resize: vertical; line-height: 1.55; }

    /* Visual Template Cards Grid */
    .tpl-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
      margin-top: 8px; max-height: 236px; overflow-y: auto; padding-right: 2px;
    }
    .tpl-card {
      text-align: left; cursor: pointer;
      background: var(--surface-2); border: 1px solid var(--border);
      border-radius: 9px; padding: 9px 10px; color: var(--fg);
      transition: all 0.15s ease; display: flex; flex-direction: column; gap: 4px;
    }
    .tpl-card:hover { border-color: var(--border-strong); transform: translateY(-1px); background: rgba(24, 31, 44, 0.92); }
    .tpl-card.active {
      border-color: var(--blue);
      background: linear-gradient(155deg, rgba(31, 111, 235, 0.18), rgba(18, 23, 33, 0.95));
      box-shadow: 0 0 0 1px rgba(88, 166, 255, 0.3), 0 6px 18px rgba(31, 111, 235, 0.18);
    }
    .tpl-top { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
    .tpl-badge {
      font-size: 10px; font-family: var(--mono); padding: 1px 6px; border-radius: 4px;
      background: rgba(245, 197, 66, 0.14); color: var(--gold);
    }
    .tpl-dur { font-size: 10px; font-family: var(--mono); color: var(--muted); }
    .tpl-name { font-size: 12px; font-weight: 700; line-height: 1.3; }
    .tpl-desc { font-size: 10.5px; color: var(--muted); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

    /* Aspect & Theme Segmented Cards */
    .seg-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
    .opt-card {
      background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px;
      padding: 7px 6px; text-align: center; cursor: pointer; color: var(--fg);
      transition: all 0.14s ease;
    }
    .opt-card:hover { border-color: var(--border-strong); }
    .opt-card.active { border-color: var(--blue); background: rgba(31, 111, 235, 0.18); }
    .opt-card .big { font-family: var(--mono); font-size: 12px; font-weight: 700; }
    .opt-card .sm { font-size: 10px; color: var(--muted); margin-top: 2px; }
    .swatch { display: inline-block; width: 10px; height: 10px; border-radius: 3px; vertical-align: -1px; margin-right: 4px; }

    /* Buttons */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      border-radius: 8px; padding: 8px 13px;
      font-size: 13px; font-weight: 600; cursor: pointer;
      border: 1px solid var(--border); background: rgba(33, 38, 45, 0.85); color: var(--fg);
      transition: all 0.14s ease; user-select: none;
    }
    .btn:hover:not(:disabled) { background: rgba(48, 54, 61, 0.95); border-color: var(--border-strong); }
    .btn:active:not(:disabled) { transform: translateY(1px); }
    .btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .btn-primary {
      background: linear-gradient(135deg, #238636, #2ea043);
      border-color: rgba(255,255,255,0.16); color: #fff;
      box-shadow: 0 4px 16px rgba(46, 160, 67, 0.25);
    }
    .btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
    .btn-glow {
      background: linear-gradient(135deg, rgba(31, 111, 235, 0.28), rgba(163, 113, 247, 0.24));
      border-color: rgba(88, 166, 255, 0.5); color: #dbeafe;
    }
    .btn-glow:hover:not(:disabled) { border-color: var(--blue); filter: brightness(1.12); }
    .btn-sm { padding: 4px 9px; font-size: 11px; border-radius: 6px; }
    .btn-icon { padding: 3px 6px; font-size: 11px; border-radius: 5px; }
    .kbd {
      font-family: var(--mono); font-size: 10px; padding: 1px 5px; border-radius: 4px;
      background: rgba(0,0,0,0.28); border: 1px solid rgba(255,255,255,0.18);
    }

    /* Center Column */
    .center-col { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    @media (max-width: 760px) { .kpi-grid { grid-template-columns: repeat(2, 1fr); } }
    .kpi {
      background: var(--surface-2); border: 1px solid var(--border);
      border-radius: 10px; padding: 11px 13px; position: relative; overflow: hidden;
    }
    .kpi::before {
      content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px;
      background: linear-gradient(90deg, var(--blue), var(--purple)); opacity: 0.7;
    }
    .kpi.k-gold::before { background: linear-gradient(90deg, var(--gold), #fb923c); }
    .kpi.k-green::before { background: linear-gradient(90deg, var(--green), var(--cyan)); }
    .kpi-lbl { font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; }
    .kpi-val { font-size: 22px; font-weight: 800; font-family: var(--mono); margin-top: 4px; }
    .kpi-sub { font-size: 11px; color: var(--subtle); margin-top: 2px; }
    .mini-bar { height: 4px; border-radius: 99px; background: rgba(255,255,255,0.07); margin-top: 7px; overflow: hidden; }
    .mini-bar > i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--gold), var(--green)); transition: width 0.35s ease; }

    /* 3-Style Hook Switcher Strip */
    .hooks-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; }
    @media (max-width: 780px) { .hooks-grid { grid-template-columns: 1fr; } }
    .hook-card {
      background: var(--surface-2); border: 1px solid var(--border);
      border-radius: 8px; padding: 9px 10px; cursor: pointer; text-align: left; color: var(--fg);
      transition: all 0.14s ease;
    }
    .hook-card:hover { border-color: var(--gold); background: rgba(245, 197, 66, 0.06); }
    .hook-card .hk-style { font-size: 10.5px; font-family: var(--mono); color: var(--gold); font-weight: 700; display: flex; justify-content: space-between; margin-bottom: 4px; }
    .hook-card .hk-text { font-size: 12px; color: #dbe4f0; line-height: 1.4; }

    /* Multi-track Timeline */
    .tl-wrap { display: flex; flex-direction: column; gap: 7px; }
    .tl-row { display: grid; grid-template-columns: 60px 1fr; gap: 8px; align-items: center; }
    .tl-lbl { font-family: var(--mono); font-size: 10px; color: var(--muted); }
    .tl-lane {
      position: relative; height: 30px; background: var(--surface-2);
      border: 1px solid var(--border); border-radius: 7px; overflow: hidden; cursor: pointer;
    }
    .tl-clip {
      position: absolute; top: 3px; bottom: 3px; border-radius: 5px;
      padding: 0 6px; font-size: 10px; font-family: var(--mono);
      display: flex; align-items: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      border: 1px solid rgba(255,255,255,0.14); transition: filter 0.12s;
    }
    .tl-clip:hover { filter: brightness(1.25); }
    .tl-clip.v { background: linear-gradient(90deg, rgba(47,129,247,0.38), rgba(163,113,247,0.3)); color: #dbeafe; }
    .tl-clip.vo { background: rgba(163, 113, 247, 0.28); color: #ede9fe; }
    .tl-clip.sub { background: rgba(245, 197, 66, 0.24); color: #fef08a; }
    .tl-clip.bgm { background: rgba(63, 185, 80, 0.24); color: #bbf7d0; }
    .playhead {
      position: absolute; top: 0; bottom: 0; width: 2px; background: var(--coral);
      box-shadow: 0 0 10px rgba(248, 81, 73, 0.9); pointer-events: none; z-index: 6;
    }

    /* Tabs */
    .tab-bar {
      display: flex; gap: 2px; padding: 0 12px; border-bottom: 1px solid var(--border);
      background: rgba(11, 15, 23, 0.6); overflow-x: auto;
    }
    .tab-btn {
      background: transparent; border: none; border-bottom: 2px solid transparent;
      color: var(--muted); font-size: 12px; font-weight: 600; padding: 10px 12px;
      cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;
      transition: color 0.12s;
    }
    .tab-btn:hover { color: var(--fg); }
    .tab-btn.active { color: var(--fg); border-bottom-color: #f78166; }
    .tab-cnt { font-family: var(--mono); font-size: 10px; padding: 1px 6px; border-radius: 999px; background: rgba(139,148,158,0.18); color: var(--muted); }
    .tab-pane { display: none; }
    .tab-pane.active { display: block; }

    /* Storyboard Cards */
    .scenes-list { display: flex; flex-direction: column; gap: 9px; max-height: 430px; overflow-y: auto; padding-right: 4px; }
    .sc-card {
      background: var(--surface-2); border: 1px solid var(--border); border-radius: 9px;
      padding: 11px; display: grid; grid-template-columns: 98px 1fr 142px; gap: 10px; align-items: start;
      transition: border-color 0.14s, box-shadow 0.14s;
    }
    .sc-card.active { border-color: var(--blue); box-shadow: 0 0 0 1px rgba(88, 166, 255, 0.3); }
    @media (max-width: 760px) { .sc-card { grid-template-columns: 1fr; } }
    .role-tag {
      font-family: var(--mono); font-size: 10px; font-weight: 700; text-align: center;
      padding: 4px 6px; border-radius: 6px; text-transform: uppercase;
      background: rgba(88,166,255,0.13); color: var(--blue); border: 1px solid rgba(88,166,255,0.35);
    }
    .role-tag.hook { background: rgba(245,197,66,0.15); color: var(--gold); border-color: rgba(245,197,66,0.42); }
    .role-tag.pain { background: rgba(248,81,73,0.15); color: #ffa198; border-color: rgba(248,81,73,0.42); }
    .role-tag.cta { background: rgba(63,185,80,0.15); color: var(--green); border-color: rgba(63,185,80,0.42); }
    .sc-actions { display: flex; gap: 4px; justify-content: center; margin-top: 7px; }
    .sc-narration { min-height: 54px; font-size: 13px; background: rgba(7, 10, 16, 0.85); }
    .chip-wrap { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 6px; }
    .chip {
      font-size: 11px; padding: 1px 7px; border-radius: 999px;
      background: rgba(245,197,66,0.12); color: var(--gold); border: 1px solid rgba(245,197,66,0.28);
    }
    .chip.blue { background: rgba(88,166,255,0.12); color: var(--blue); border-color: rgba(88,166,255,0.3); }
    .chip.green { background: rgba(63,185,80,0.12); color: var(--green); border-color: rgba(63,185,80,0.3); }

    /* Ingest Diagnostics */
    .seg-list { display: flex; flex-direction: column; gap: 8px; max-height: 365px; overflow-y: auto; }
    .seg-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; font-size: 12px; }
    .seg-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-family: var(--mono); font-size: 11px; color: var(--muted); margin-bottom: 5px; }
    .bars-inline { display: flex; gap: 10px; align-items: center; }

    /* Publish Pack */
    .pub-grid { display: grid; grid-template-columns: 220px 1fr; gap: 12px; }
    @media (max-width: 720px) { .pub-grid { grid-template-columns: 1fr; } }
    .cover-mock {
      border-radius: 10px; padding: 16px 14px;
      background: linear-gradient(150deg, #16223b 0%, #0b1020 55%, #1d1233 100%);
      border: 1px solid rgba(245, 197, 66, 0.45);
      display: flex; flex-direction: column; justify-content: space-between; min-height: 170px;
      box-shadow: 0 10px 26px rgba(0,0,0,0.45);
    }
    .cover-corner { align-self: flex-start; font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 4px; background: var(--gold); color: #070a10; }
    .cover-big { font-size: 20px; font-weight: 900; line-height: 1.25; color: #fff; margin: 10px 0 6px; }
    .cover-sub { font-size: 11px; color: #b8c7e0; }
    .pub-item {
      background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px;
      padding: 9px 11px; margin-bottom: 8px; font-size: 12px;
    }
    .pub-item-hd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-family: var(--mono); font-size: 10.5px; color: var(--blue); text-transform: uppercase; }

    /* Code Preview */
    .code-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 9px; }
    pre.code-view {
      background: #070a10; border: 1px solid var(--border); border-radius: 8px;
      padding: 12px; font-family: var(--mono); font-size: 11.5px; color: #c9d1d9;
      max-height: 365px; overflow: auto; white-space: pre; line-height: 1.5;
    }

    /* Right Column: Immersive Device Previewer */
    .stage-col { display: flex; flex-direction: column; gap: 14px; }
    .device-frame {
      width: 100%; max-width: 276px; margin: 0 auto;
      padding: 8px; border-radius: 24px;
      background: linear-gradient(145deg, #252c3b, #0e131d);
      border: 1px solid rgba(255,255,255,0.14);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
      transition: max-width 0.2s ease, border-radius 0.2s ease;
    }
    .device-frame.landscape { max-width: 100%; border-radius: 14px; padding: 6px; }
    .stage-vp {
      width: 100%; aspect-ratio: 9 / 16;
      border-radius: 17px; background: #0b1020; position: relative; overflow: hidden;
      transition: aspect-ratio 0.2s ease;
    }
    .stage-vp.aspect-16-9 { aspect-ratio: 16 / 9; border-radius: 9px; }
    .stage-vp.aspect-1-1 { aspect-ratio: 1 / 1; border-radius: 14px; }
    .stage-bg-layer {
      position: absolute; inset: -6%;
      background: radial-gradient(circle at 50% 30%, rgba(47,129,247,0.35), #0b1020 72%);
      transition: transform 0.35s ease, background 0.3s ease;
    }
    .stage-vp.playing.motion-zoom-in .stage-bg-layer { transform: scale(1.09); }
    .stage-vp.playing.motion-punch-in .stage-bg-layer { transform: scale(1.13); }
    .stage-vp.playing.motion-zoom-out .stage-bg-layer { transform: scale(0.96); }
    .stage-vp.playing.motion-pan-left .stage-bg-layer { transform: translateX(-4%) scale(1.06); }
    .stage-vp.playing.motion-pan-right .stage-bg-layer { transform: translateX(4%) scale(1.06); }

    .notch {
      position: absolute; top: 7px; left: 50%; transform: translateX(-50%);
      width: 68px; height: 14px; border-radius: 999px; background: #05070b; z-index: 4;
    }
    .stage-vp.aspect-16-9 .notch, .stage-vp.aspect-1-1 .notch { display: none; }
    .accent-bar { position: absolute; left: 0; right: 0; height: 4px; background: var(--gold); z-index: 3; transition: background 0.25s; }
    .accent-bar.top { top: 0; }
    .accent-bar.bot { bottom: 0; opacity: 0.65; }
    .safe-guide {
      position: absolute; inset: 12% 13% 20% 7%;
      border: 1px dashed rgba(88, 166, 255, 0.45); border-radius: 8px;
      pointer-events: none; display: none; z-index: 4;
    }
    .stage-vp.show-guides .safe-guide { display: block; }
    .stage-hud {
      position: absolute; top: 26px; left: 12px; right: 12px; z-index: 3;
      display: flex; justify-content: space-between; font-family: var(--mono); font-size: 9.5px; color: rgba(255,255,255,0.68);
    }
    .stage-vp.aspect-16-9 .stage-hud { top: 10px; }
    .hook-banner {
      position: absolute; top: 14%; left: 9%; right: 9%; z-index: 4;
      background: rgba(7, 10, 16, 0.84); border: 1px solid rgba(245, 197, 66, 0.7);
      color: var(--gold); font-weight: 800; font-size: 13px; text-align: center;
      padding: 6px 10px; border-radius: 8px; display: none;
      box-shadow: 0 6px 20px rgba(0,0,0,0.5);
    }
    .stage-center {
      position: absolute; top: 37%; left: 10%; right: 10%; text-align: center; z-index: 3; pointer-events: none;
    }
    .stage-motion-tag {
      display: inline-block; font-family: var(--mono); font-size: 9.5px; padding: 2px 8px;
      border-radius: 999px; background: rgba(255,255,255,0.12); color: #eef3f9; margin-bottom: 8px;
    }
    .stage-headline { font-size: 15px; font-weight: 800; text-shadow: 0 2px 12px rgba(0,0,0,0.65); }
    .stage-sub {
      position: absolute; bottom: 19%; left: 8%; right: 8%; z-index: 4;
      text-align: center; font-size: 15px; font-weight: 800; line-height: 1.38; color: #fff;
      text-shadow: -1.5px -1.5px 0 #070a10, 1.5px -1.5px 0 #070a10, -1.5px 1.5px 0 #070a10, 1.5px 1.5px 0 #070a10, 0 4px 16px rgba(0,0,0,0.8);
    }
    .stage-sub .hl { color: var(--gold); font-size: 1.12em; }
    .stage-sub.theme-neon .hl { color: var(--cyan); }
    .stage-sub.theme-minimal { background: rgba(7, 10, 16, 0.88); padding: 6px 10px; border-radius: 7px; text-shadow: none; }
    .stage-sub.theme-minimal .hl { color: var(--green); }

    .ctrl-bar { display: flex; align-items: center; gap: 7px; margin-top: 12px; }
    .scrubber { flex: 1; accent-color: var(--blue); cursor: pointer; }
    .tc { font-family: var(--mono); font-size: 11px; color: var(--muted); min-width: 76px; text-align: right; }

    /* Subject Asset Cards & NLE Software Grid (v0.3) */
    .nle-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 9px; }
    .nle-card {
      background: var(--surface-2); border: 1px solid var(--border); border-radius: 9px;
      padding: 11px; display: flex; flex-direction: column; gap: 6px;
    }
    .nle-card.ready { border-color: rgba(63, 185, 80, 0.45); }
    .nle-hd { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; }
    .nle-meta { font-size: 10.5px; color: var(--muted); font-family: var(--mono); word-break: break-all; }
    .asset-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; max-height: 360px; overflow-y: auto; }
    .asset-card {
      background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px;
      padding: 9px 10px; font-size: 11.5px; display: flex; flex-direction: column; gap: 5px;
    }
    .asset-card.person { border-color: rgba(245, 197, 66, 0.42); }
    .auto-box {
      background: linear-gradient(145deg, rgba(31,111,235,0.12), rgba(163,113,247,0.08));
      border: 1px solid rgba(88, 166, 255, 0.32); border-radius: 9px; padding: 10px; margin-bottom: 12px;
    }

    /* Floating Toast */
    .toast-float {
      position: fixed; right: 22px; bottom: 22px; z-index: 80;
      max-width: 390px; padding: 10px 14px; border-radius: 10px;
      background: rgba(18, 23, 33, 0.96); border: 1px solid rgba(88, 166, 255, 0.5);
      box-shadow: 0 12px 32px rgba(0,0,0,0.55);
      font-size: 12px; color: #e6edf3; font-family: var(--mono);
      opacity: 0; transform: translateY(10px); pointer-events: none;
      transition: opacity 0.18s ease, transform 0.18s ease;
      white-space: pre-wrap; word-break: break-word;
    }
    .toast-float.show { opacity: 1; transform: translateY(0); }
  </style>
</head>
<body>
  <div class="bg-stage">
    <div class="bg-aurora aurora-a"></div>
    <div class="bg-aurora aurora-b"></div>
    <div class="bg-aurora aurora-c"></div>
    <div class="bg-grid"></div>
  </div>

  <header class="topbar">
    <div class="brand">
      <div class="brand-mark">CF</div>
      <div class="crumb">
        <span class="owner">yiyikingyi-hub</span>
        <span class="sep">/</span>
        <span class="repo">clipforge</span>
        <span class="badge">v0.3.0</span>
        <span class="badge">Zero-Deps · Multi-NLE</span>
      </div>
    </div>
    <div class="topbar-right">
      <span id="pill-latency" class="badge speed"><i class="dot"></i> ready</span>
      <span id="pill-ai" class="badge">AI: probing...</span>
      <span id="pill-ffmpeg" class="badge">FFmpeg: probing...</span>
    </div>
  </header>

  <main class="workspace">
    <!-- Left Column: Categorized Ingest & Visual Template Selector -->
    <section class="panel">
      <div class="panel-hd">
        <span>1. 高精度资料采集与分类配置</span>
        <label for="file-upload" class="btn btn-sm" style="margin:0;cursor:pointer">📂 导入文件</label>
        <input id="file-upload" type="file" accept=".md,.txt,.srt,.html" style="display:none" />
      </div>
      <div class="panel-bd">
        <div class="auto-box">
          <div class="section-lbl" style="margin:0 0 6px">
            <span style="color:var(--blue)">🤖 单目录全自动识别并开剪</span>
            <span style="font-family:var(--mono);font-size:10px;color:var(--muted)">人物+脚本+空镜+音效</span>
          </div>
          <div style="display:flex;gap:6px">
            <input id="auto-folder-path" placeholder="输入混合素材与脚本目录路径（如 E:\\shoot-01）" style="font-size:12px;padding:6px 9px" />
            <button class="btn btn-sm btn-glow" id="btn-auto-folder" style="white-space:nowrap">⚡ 自动开剪</button>
          </div>
        </div>

        <div class="section-lbl">
          <span>一键体验赛道示例</span>
          <span style="font-family:var(--mono);font-size:10px;color:var(--subtle)">支持拖拽 MD / TXT / SRT</span>
        </div>
        <div id="sample-pills" class="pill-group"></div>

        <div id="drop-wrap" class="drop-wrap" style="margin-top:9px">
          <textarea id="source-text" placeholder="粘贴文章、产品资料、脚本要点或播客 SRT 字幕，或直接把文件拖到这里... (Ctrl+Enter 极速拆解)"></textarea>
        </div>

        <div class="section-lbl">
          <span>爆款结构模板分类（6 大赛道）</span>
          <span id="tpl-active-id" style="font-family:var(--mono);font-size:10px;color:var(--blue)">hook-pain-solution</span>
        </div>
        <div id="cat-pills" class="pill-group"></div>
        <div id="tpl-grid" class="tpl-grid"></div>

        <div class="section-lbl"><span>画幅安全区预设</span></div>
        <div id="aspect-grid" class="seg-grid-3">
          <button class="opt-card active" data-aspect="9:16"><div class="big">9:16</div><div class="sm">抖音 / Shorts</div></button>
          <button class="opt-card" data-aspect="16:9"><div class="big">16:9</div><div class="sm">B站 / YouTube</div></button>
          <button class="opt-card" data-aspect="1:1"><div class="big">1:1</div><div class="sm">小红书 / 方形</div></button>
        </div>

        <div class="section-lbl"><span>动态高亮 ASS 字幕皮肤</span></div>
        <div id="theme-grid" class="seg-grid-3">
          <button class="opt-card active" data-theme="cyber-gold"><div class="big"><i class="swatch" style="background:#f5c542"></i>黑金</div><div class="sm">Cyber Gold</div></button>
          <button class="opt-card" data-theme="neon-impact"><div class="big"><i class="swatch" style="background:#38bdf8"></i>霓虹</div><div class="sm">Neon Tech</div></button>
          <button class="opt-card" data-theme="minimal-clean"><div class="big"><i class="swatch" style="background:#3fb950"></i>极简</div><div class="sm">Clean Box</div></button>
        </div>

        <div class="section-lbl">
          <span>口播语速节奏</span>
          <span id="speed-val" style="font-family:var(--mono);color:var(--gold)">1.05x</span>
        </div>
        <input id="speech-rate" type="range" min="0.85" max="1.30" step="0.05" value="1.05" style="padding:0;accent-color:var(--gold)" />

        <div class="section-lbl"><span>本地素材目录（可选，留空自动生成动态卡片）</span></div>
        <input id="assets-dir" placeholder="例如 E:\\footage\\demo（支持视频/图片/BGM自动索引）" />

        <div style="display:flex;gap:8px;margin-top:14px">
          <button class="btn btn-primary" id="btn-plan" style="flex:1">
            ⚡ 采集 & 智能剪辑 <span class="kbd">Ctrl+↵</span>
          </button>
        </div>
        <div style="display:flex;gap:8px;margin-top:8px">
          <button class="btn btn-glow" id="btn-export" disabled style="flex:1">
            📦 一键导出全套工程包（ASS + FFmpeg + 剪映草稿）
          </button>
        </div>
      </div>
    </section>

    <!-- Center Column: KPIs, Hook Switcher, Multi-Track Timeline & 4 Tabs -->
    <section class="center-col">
      <div class="panel">
        <div class="panel-hd">
          <span>2. 爆款潜力评估 & 3 秒钩子切换器</span>
          <span id="mode-badge" class="badge">READY</span>
        </div>
        <div class="panel-bd">
          <div class="kpi-grid">
            <div class="kpi k-gold">
              <div class="kpi-lbl"><span>爆款评分</span><span>/100</span></div>
              <div class="kpi-val" id="m-score" style="color:var(--gold)">--</div>
              <div class="mini-bar"><i id="bar-score" style="width:0%"></i></div>
            </div>
            <div class="kpi">
              <div class="kpi-lbl"><span>总时长</span><span id="m-aspect-tag">9:16</span></div>
              <div class="kpi-val" id="m-dur" style="color:var(--blue)">--</div>
              <div class="kpi-sub" id="m-avg">平均切镜 --</div>
            </div>
            <div class="kpi">
              <div class="kpi-lbl"><span>分镜 / 字幕</span><span>SYNC</span></div>
              <div class="kpi-val" id="m-scenes">--</div>
              <div class="kpi-sub" id="m-subs">高亮字幕 -- 条</div>
            </div>
            <div class="kpi k-green">
              <div class="kpi-lbl"><span>采集提纯</span><span>SPEED</span></div>
              <div class="kpi-val" id="m-ingest-ms" style="color:var(--green)">--</div>
              <div class="kpi-sub" id="m-noise">去噪/去重 --</div>
            </div>
          </div>

          <div class="section-lbl" style="margin-top:12px">
            <span>一键替换前 3 秒黄金开场钩子（点击即应用到第 1 镜）</span>
          </div>
          <div id="hooks-grid" class="hooks-grid">
            <div class="hook-card" style="grid-column:1/-1;cursor:default;color:var(--muted);font-size:12px">运行一次采集编排后，将自动生成 3 种不同风格的 3 秒爆款开场供一键切换。</div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-hd">
          <span>3. 毫秒级四轨时间轴（点击任意位置精准定位预览）</span>
          <span id="tl-summary" style="font-family:var(--mono);color:var(--muted)">0.00s</span>
        </div>
        <div class="panel-bd">
          <div id="timeline-box" class="tl-wrap">
            <div style="color:var(--muted);font-size:12px">等待生成多轨时间轴...</div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="tab-bar">
          <button class="tab-btn active" data-tab="storyboard">🎬 分镜导演台 <span class="tab-cnt" id="cnt-scenes">0</span></button>
          <button class="tab-btn" data-tab="subjects">🎭 人物与素材库 <span class="tab-cnt" id="cnt-assets">0</span></button>
          <button class="tab-btn" data-tab="ingest">🔬 采集诊断 <span class="tab-cnt" id="cnt-segs">0</span></button>
          <button class="tab-btn" data-tab="publish">🚀 发布包</button>
          <button class="tab-btn" data-tab="nle">🎛️ 调用软件剪辑 <span class="tab-cnt" id="cnt-nles">0</span></button>
          <button class="tab-btn" data-tab="code">💻 源码下载</button>
          <div style="margin-left:auto;display:flex;align-items:center;gap:6px">
            <button class="btn btn-sm" id="btn-add-scene" disabled>+ 加一镜</button>
            <button class="btn btn-sm btn-glow" id="btn-rebuild" disabled>↻ 应用修改</button>
          </div>
        </div>
        <div class="panel-bd">
          <div id="pane-storyboard" class="tab-pane active">
            <div id="scenes-list" class="scenes-list">
              <div style="color:var(--muted);font-size:12px">点击左侧“采集 & 智能剪辑”或“单目录自动开剪”生成交互式分镜表。</div>
            </div>
          </div>

          <div id="pane-subjects" class="tab-pane">
            <div id="subject-summary" class="chip-wrap" style="margin-top:0;margin-bottom:10px"></div>
            <div id="subject-grid" class="asset-grid">
              <div style="color:var(--muted);font-size:12px">指定本地素材目录或使用“单目录自动开剪”后，在此查看自动识别的人物特写、口播主镜、空镜、产品录屏、BGM 与转场音效。</div>
            </div>
          </div>

          <div id="pane-ingest" class="tab-pane">
            <div id="ingest-meta" class="chip-wrap" style="margin-top:0;margin-bottom:10px"></div>
            <div id="ingest-list" class="seg-list">
              <div style="color:var(--muted);font-size:12px">运行采集后查看句级钩子评分、信息密度与提纯明细。</div>
            </div>
          </div>

          <div id="pane-publish" class="tab-pane">
            <div id="publish-box" style="color:var(--muted);font-size:12px">生成时间轴后自动产出封面大字、各平台标题、推荐标签与置顶互动评论。</div>
          </div>

          <div id="pane-nle" class="tab-pane">
            <div class="section-lbl" style="margin-top:0">
              <span>已探测本机剪辑软件与导出引擎（一键调用或同步草稿）</span>
              <button class="btn btn-sm" id="btn-refresh-nles">↻ 重新探测</button>
            </div>
            <div id="nle-grid" class="nle-grid"></div>
            <div class="section-lbl"><span>自定义外部剪辑软件 / CLI 钩子</span></div>
            <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:7px">
              <input id="custom-bin" placeholder="外部软件可执行文件路径（如 shotcut / melt / 自定义脚本）" />
              <input id="custom-args" placeholder="参数模板（支持 {timeline},{fcpxml},{capcutDir}）" value="{timeline}" />
              <button class="btn btn-sm btn-glow" id="btn-run-custom">▶ 执行调用</button>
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
                <button class="btn btn-sm" id="btn-copy-code">📋 复制</button>
                <button class="btn btn-sm btn-glow" id="btn-dl-code">⬇ 下载此文件</button>
              </div>
            </div>
            <pre id="code-view" class="code-view">// 生成时间轴后在此预览并下载 ASS / SRT / FCPXML / Premiere XML / 剪映草稿 / FFmpeg 源码</pre>
          </div>
        </div>
      </div>
    </section>

    <!-- Right Column: Immersive Device Previewer -->
    <aside class="stage-col">
      <div class="panel">
        <div class="panel-hd">
          <span>4. 实时动态成片监视器</span>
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
                <div id="stage-motion" class="stage-motion-tag">READY TO DIRECT</div>
                <div id="stage-beat" class="stage-headline">高精度采集 · 自动剪辑</div>
              </div>
              <div id="stage-subtitle" class="stage-sub">选择一个赛道示例，3 秒体验全自动爆款时间轴与高亮字幕预览</div>
            </div>
          </div>

          <div class="ctrl-bar">
            <button class="btn btn-sm btn-primary" id="btn-play" disabled>▶ 播放</button>
            <input id="scrubber" class="scrubber" type="range" min="0" max="1000" value="0" disabled />
            <span id="timecode" class="tc">0.0s / 0.0s</span>
          </div>
          <div style="margin-top:8px;font-size:11px;color:var(--muted);text-align:center">
            点击任意分镜卡或时间轴轨道即可即时跳转预览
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
      const t0 = performance.now();
      const res = await fetch(url, opts);
      const data = await res.json();
      const rtt = (performance.now() - t0).toFixed(1);
      const srv = res.headers.get('X-Response-Time');
      $('pill-latency').innerHTML = '<i class="dot"></i> ' + (srv ? 'srv ' + srv : rtt + 'ms');
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      return data;
    }

    function renderTemplateCatalog() {
      if (!state.catalog) return;
      const cats = [{ id: 'all', labelZh: '全部模板' }, ...Object.values(state.catalog.categories)];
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
          '<div class="tpl-top"><span class="tpl-badge">' + escapeHtml(t.badge || t.category) + '</span><span class="tpl-dur">~' + t.targetDurationSec + 's · ' + t.beats.length + '镜</span></div>' +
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
      $('cnt-nles').textContent = list.filter((e) => e.available).length;
      grid.innerHTML = '';
      list.forEach((eng) => {
        const card = document.createElement('div');
        card.className = 'nle-card' + (eng.available ? ' ready' : '');
        const badge = eng.available ? '<span class="badge ok">已就绪</span>' : '<span class="badge warn">仅导出</span>';
        const btnLabel = eng.id === 'ffmpeg' ? '🎬 直接渲染 MP4' : (eng.available ? '🚀 导出并拉起软件' : '📦 导出对应工程');
        card.innerHTML =
          '<div class="nle-hd"><span>' + escapeHtml(eng.nameZh) + '</span>' + badge + '</div>' +
          '<div class="nle-meta">' + escapeHtml(eng.exportFormat) + '</div>' +
          '<div class="nle-meta" style="color:var(--subtle)">' + escapeHtml(eng.executable || eng.draftRoot || '未在默认路径检测到本机安装') + '</div>' +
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
        '<span class="chip">🎭 人物素材 ' + (s.personAssets || 0) + '</span>' +
        '<span class="chip blue">🎥 A-Roll 主镜 ' + (s.aRollCount || 0) + '</span>' +
        '<span class="chip green">🖼 B-Roll 空镜/录屏 ' + (s.bRollCount || 0) + '</span>' +
        '<span class="chip">🎵 BGM ' + (s.bgmCount || 0) + ' · SFX ' + (s.sfxCount || 0) + '</span>';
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
      showToast('🎛️ 正在导出工程并调度 ' + engine + ' ...');
      try {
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
        showToast('✅ ' + (data.nle?.message || '已完成') + '\\n输出目录: ' + data.outputDir);
      } catch (err) {
        showToast('调用失败: ' + err.message);
      }
    }

    async function runAutoFolder() {
      const workspaceDir = $('auto-folder-path').value.trim();
      if (!workspaceDir) return showToast('请先输入一个包含脚本/素材的本地目录路径');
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
            speechRate: Number($('speech-rate').value)
          })
        });
        state.brief = data.brief;
        state.mediaIndex = data.mediaIndex;
        state.storyboard = data.storyboard;
        state.timeline = data.timeline;
        state.previews = data.previews || state.previews;
        $('assets-dir').value = data.workspaceDir;
        $('source-text').value = '# ' + data.brief.title + '\\n\\n' + data.brief.segments.map((s) => s.text).join('\\n');
        renderWorkspace();
        showToast('🤖 自动识别完成（' + data.computeMs + 'ms）· 发现 ' + (data.mediaIndex?.summary?.total || 0) + ' 个素材，已完成 A/B-Roll 编排！');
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
        state.nles = nles;
        renderNlePanel();

        const aiEl = $('pill-ai');
        aiEl.innerHTML = '<i class="dot"></i> ' + (status.ai.enabled ? 'AI: ' + status.ai.model : 'AI: Offline Heuristic');
        aiEl.className = 'badge ' + (status.ai.enabled ? 'ok' : 'warn');

        const ffEl = $('pill-ffmpeg');
        ffEl.innerHTML = '<i class="dot"></i> ' + (status.ffmpeg.available ? 'FFmpeg Ready' : 'FFmpeg Script Mode');
        ffEl.className = 'badge ' + (status.ffmpeg.available ? 'ok' : 'warn');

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
            showToast('已加载示例「' + s.label + '」，并自动匹配推荐模板 ' + (sample.recommendedTemplate || ''));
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
        $('stage-bg').style.background = 'radial-gradient(circle at 50% 28%, ' + (clip.palette?.secondary || '#2f81f7') + '40, ' + (clip.palette?.bg || '#0b1020') + ' 72%)';
        $('stage-top').style.background = clip.palette?.accent || '#f5c542';
        $('stage-bot').style.background = clip.palette?.accent || '#f5c542';
        $('stage-scene-tag').textContent = clip.sceneId.toUpperCase() + ' · ' + clip.role.toUpperCase();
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

    function syncEditsFromDom() {
      if (!state.storyboard) return;
      document.querySelectorAll('[data-idx]').forEach((el) => {
        const i = Number(el.getAttribute('data-idx'));
        if (state.storyboard.scenes[i]) state.storyboard.scenes[i].narration = el.value.trim();
      });
      document.querySelectorAll('[data-dur]').forEach((el) => {
        const i = Number(el.getAttribute('data-dur'));
        if (state.storyboard.scenes[i]) state.storyboard.scenes[i].estimatedDurationSec = Math.max(1.2, Number(el.value) || 3);
      });
      document.querySelectorAll('[data-motion]').forEach((el) => {
        const i = Number(el.getAttribute('data-motion'));
        if (state.storyboard.scenes[i]) state.storyboard.scenes[i].motion = el.value;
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
            '<div class="pub-item"><div class="pub-item-hd"><span>推荐标签 HASHTAGS</span><button class="btn btn-icon" data-copy-txt="' + escapeHtml(tagsStr) + '">复制全部</button></div><div class="chip-wrap" style="margin-top:4px">' +
              (pack.hashtags || []).map((t) => '<span class="chip blue">' + escapeHtml(t) + '</span>').join('') +
            '</div></div>' +
            '<div class="pub-item"><div class="pub-item-hd"><span>置顶互动评论话术</span><button class="btn btn-icon" data-copy-txt="' + escapeHtml(pack.pinnedComment || '') + '">复制</button></div><div>' + escapeHtml(pack.pinnedComment || '') + '</div></div>' +
          '</div>' +
        '</div>';

      box.querySelectorAll('[data-copy-txt]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(btn.getAttribute('data-copy-txt'));
            showToast('📋 已复制到剪贴板');
          } catch {
            showToast('复制失败，请手动复制');
          }
        });
      });
    }

    function renderWorkspace() {
      const { brief, storyboard, timeline } = state;
      if (!storyboard || !timeline) return;

      $('mode-badge').textContent = storyboard.mode.toUpperCase();
      $('m-score').textContent = storyboard.viralScore.total;
      $('bar-score').style.width = storyboard.viralScore.total + '%';
      $('m-dur').textContent = timeline.totalDurationSec.toFixed(1) + 's';
      $('m-aspect-tag').textContent = timeline.aspect.id;
      $('m-avg').textContent = '平均 ' + storyboard.viralScore.avgShotDurationSec + 's/镜';
      $('m-scenes').textContent = storyboard.scenes.length + ' / ' + timeline.tracks.subtitles.length;
      $('m-subs').textContent = '关键词动态高亮';
      $('cnt-scenes').textContent = storyboard.scenes.length;
      $('tl-summary').textContent = timeline.aspect.id + ' · ' + timeline.totalDurationSec.toFixed(2) + 's · ' + timeline.tracks.subtitles.length + ' cues';

      if (brief) {
        $('m-ingest-ms').textContent = (brief.stats.ingestMs ?? 0) + 'ms';
        $('m-noise').textContent = '去噪 ' + (brief.stats.noiseFilteredCount || 0) + ' · 去重 ' + (brief.stats.duplicatesRemoved || 0);
        $('cnt-segs').textContent = brief.segments.length;

        const mFrag = document.createDocumentFragment();
        (brief.factAnchors || []).forEach((f) => {
          const sp = document.createElement('span'); sp.className = 'chip blue'; sp.textContent = '📊 ' + f; mFrag.appendChild(sp);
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
            '<span class="bars-inline"><span style="color:var(--gold)">Hook ' + seg.hookScore + '</span><span style="color:var(--blue)">Density ' + seg.densityScore + '</span></span></div>' +
            '<div>' + escapeHtml(seg.text) + '</div>';
          sFrag.appendChild(row);
        });
        $('ingest-list').innerHTML = '';
        $('ingest-list').appendChild(sFrag);
      }

      // 3-Style Hook Alternatives
      const hGrid = $('hooks-grid');
      hGrid.innerHTML = '';
      (storyboard.hookAlternatives || []).forEach((hk) => {
        const card = document.createElement('button');
        card.className = 'hook-card';
        card.innerHTML = '<div class="hk-style"><span>✦ ' + escapeHtml(hk.style) + '</span><span>点击应用</span></div><div class="hk-text">' + escapeHtml(hk.narration) + '</div>';
        card.addEventListener('click', () => {
          if (!state.storyboard?.scenes?.[0]) return;
          state.storyboard.scenes[0].narration = hk.narration;
          state.storyboard.scenes[0].overlayTitle = hk.overlayTitle;
          rebuildFromState('已应用「' + hk.style + '」到第 1 镜并重算时间轴');
        });
        hGrid.appendChild(card);
      });

      // Timeline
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
        items.forEach((it) => {
          const blk = document.createElement('div');
          blk.className = 'tl-clip ' + cls;
          blk.style.left = ((it.startMs / totalMs) * 100).toFixed(2) + '%';
          blk.style.width = Math.max(1.2, ((it.endMs - it.startMs) / totalMs) * 100).toFixed(2) + '%';
          blk.title = textFn(it);
          blk.textContent = textFn(it);
          lane.appendChild(blk);
        });
        const ph = document.createElement('div'); ph.className = 'playhead'; lane.appendChild(ph);
        row.appendChild(lbl); row.appendChild(lane);
        return row;
      };
      tlFrag.appendChild(mkLane('VIDEO', timeline.tracks.video, 'v', (x) => x.sceneId + ' · ' + x.motion));
      tlFrag.appendChild(mkLane('VOICE', timeline.tracks.voice, 'vo', (x) => x.text));
      tlFrag.appendChild(mkLane('SUBS', timeline.tracks.subtitles, 'sub', (x) => x.text));
      tlFrag.appendChild(mkLane('BGM', timeline.tracks.bgm, 'bgm', (x) => x.relativePath || 'BGM Ducking'));
      $('timeline-box').innerHTML = '';
      $('timeline-box').appendChild(tlFrag);

      // Storyboard Editor with Reorder / Delete / Motion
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
              '<button class="btn btn-icon" data-del="' + idx + '" title="删除" style="color:var(--coral)">×</button>' +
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
          const sp = document.createElement('span'); sp.className = 'chip'; sp.textContent = w; cw.appendChild(sp);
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

      // Reorder & Delete handlers
      $('scenes-list').querySelectorAll('[data-move-up]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncEditsFromDom();
          const i = Number(btn.getAttribute('data-move-up'));
          if (i <= 0) return;
          const arr = state.storyboard.scenes;
          [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
          arr.forEach((s, k) => { s.index = k + 1; s.id = 'scene-' + (k + 1); });
          rebuildFromState('已调整分镜顺序并刷新时间轴');
        });
      });
      $('scenes-list').querySelectorAll('[data-move-dn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncEditsFromDom();
          const i = Number(btn.getAttribute('data-move-dn'));
          const arr = state.storyboard.scenes;
          if (i >= arr.length - 1) return;
          [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
          arr.forEach((s, k) => { s.index = k + 1; s.id = 'scene-' + (k + 1); });
          rebuildFromState('已调整分镜顺序并刷新时间轴');
        });
      });
      $('scenes-list').querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncEditsFromDom();
          const arr = state.storyboard.scenes;
          if (arr.length <= 1) return showToast('至少保留 1 个镜头');
          arr.splice(Number(btn.getAttribute('data-del')), 1);
          arr.forEach((s, k) => { s.index = k + 1; s.id = 'scene-' + (k + 1); });
          rebuildFromState('已删除镜头并重算时间轴');
        });
      });

      $('btn-export').disabled = false;
      $('btn-rebuild').disabled = false;
      $('btn-add-scene').disabled = false;
      $('btn-play').disabled = false;
      $('scrubber').disabled = false;

      renderSubjectsPanel();
      renderPublishPack();
      renderCodeView();
      renderStageAt(0);
    }

    async function runPlan() {
      const content = $('source-text').value.trim();
      if (!content) return showToast('请先粘贴资料、拖入文件或点击上方赛道示例。');
      stopPlayback();
      $('btn-plan').disabled = true;
      try {
        const data = await apiFetch('/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content,
            template: state.selectedTemplate,
            aspect: state.selectedAspect,
            subtitleTheme: state.selectedTheme,
            speechRate: Number($('speech-rate').value),
            assetsDir: $('assets-dir').value.trim() || undefined
          })
        });
        state.brief = data.brief;
        state.mediaIndex = data.mediaIndex || null;
        state.storyboard = data.storyboard;
        state.timeline = data.timeline;
        state.previews = data.previews || state.previews;
        renderWorkspace();
        showToast('⚡ 完成（' + data.computeMs + 'ms）· 爆款分 ' + data.storyboard.viralScore.total + '/100 · ' + data.timeline.totalDurationSec + 's');
      } catch (err) {
        showToast('编排失败: ' + err.message);
      } finally {
        $('btn-plan').disabled = false;
      }
    }

    async function rebuildFromState(msg) {
      if (!state.storyboard) return;
      stopPlayback();
      const data = await apiFetch('/api/rebuild', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief: state.brief,
          storyboard: state.storyboard,
          aspect: state.selectedAspect,
          subtitleTheme: state.selectedTheme,
          assetsDir: $('assets-dir').value.trim() || undefined
        })
      });
      if (data.storyboard) state.storyboard = data.storyboard;
      state.timeline = data.timeline;
      state.previews = data.previews || state.previews;
      renderWorkspace();
      showToast((msg || '↻ 已刷新时间轴与 ASS 字幕') + '（' + data.computeMs + 'ms）');
    }

    async function exportBundle() {
      if (!state.timeline) return;
      $('btn-export').disabled = true;
      try {
        const data = await apiFetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ brief: state.brief, storyboard: state.storyboard, timeline: state.timeline })
        });
        showToast('📦 工程包导出成功（' + data.computeMs + 'ms）\\n' + data.outputDir);
      } catch (err) {
        showToast('导出失败: ' + err.message);
      } finally {
        $('btn-export').disabled = false;
      }
    }

    function downloadActiveCode() {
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
      showToast('⬇ 已开始下载 ' + a.download);
    }

    // Bind interactive controls
    $('aspect-grid').querySelectorAll('[data-aspect]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedAspect = b.getAttribute('data-aspect');
        $('aspect-grid').querySelectorAll('[data-aspect]').forEach((x) => x.classList.toggle('active', x === b));
        if (state.storyboard) rebuildFromState('已切换画幅为 ' + state.selectedAspect);
      });
    });
    $('theme-grid').querySelectorAll('[data-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedTheme = b.getAttribute('data-theme');
        $('theme-grid').querySelectorAll('[data-theme]').forEach((x) => x.classList.toggle('active', x === b));
        if (state.storyboard) rebuildFromState('已切换字幕皮肤为 ' + state.selectedTheme);
      });
    });
    $('speech-rate').addEventListener('input', (e) => {
      $('speed-val').textContent = Number(e.target.value).toFixed(2) + 'x';
    });

    // File import & drag-drop
    function loadLocalFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        $('source-text').value = String(reader.result || '');
        showToast('📂 已导入文件: ' + file.name + '（' + file.size + ' bytes）');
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

    $('btn-plan').addEventListener('click', runPlan);
    $('btn-auto-folder').addEventListener('click', runAutoFolder);
    $('btn-refresh-nles').addEventListener('click', async () => {
      state.nles = await apiFetch('/api/engines');
      renderNlePanel();
      showToast('↻ 已刷新本机剪辑软件探测列表');
    });
    $('btn-run-custom').addEventListener('click', () => invokeNleFromUi('custom', true));
    $('btn-export').addEventListener('click', exportBundle);
    $('btn-rebuild').addEventListener('click', () => { syncEditsFromDom(); rebuildFromState(); });
    $('btn-add-scene').addEventListener('click', () => {
      if (!state.storyboard) return;
      syncEditsFromDom();
      const idx = state.storyboard.scenes.length + 1;
      state.storyboard.scenes.push({
        id: 'scene-' + idx, index: idx, role: 'insight', beatLabel: 'Custom Shot',
        narration: '补充一个高价值细节或对比案例，进一步提升收藏率！',
        overlayTitle: '', highlightWords: ['高价值', '收藏率'], visualKeywords: ['custom'],
        visualPrompt: 'Clean highlight visual', motion: 'zoom-in', transition: 'cut', bgmMood: 'upbeat',
        estimatedDurationSec: 3.6, sourceRef: null
      });
      rebuildFromState('已新增第 ' + idx + ' 镜');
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
        showToast('📋 已复制 ' + state.activeCodeKey);
      } catch {
        showToast('复制失败，请手动复制');
      }
    });
    $('btn-dl-code').addEventListener('click', downloadActiveCode);

    initStudio();
  </script>
</body>
</html>`;
}