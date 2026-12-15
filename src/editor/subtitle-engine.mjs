/**
 * Viral Dynamic Subtitle Engine (SRT & ASS)
 * Generates standard .srt files and stylized .ass files with:
 * - Platform safe-area margins (Douyin/TikTok/Reels/Shorts/YouTube)
 * - Automatic keyword color & scale emphasis ({\c&H...&\fscx112\fscy112})
 * - Top Hook Banner styling for the critical first 3 seconds
 */

export const SUBTITLE_THEMES = {
  'cyber-gold': {
    name: 'Cyber Gold (Viral High-Contrast)',
    fontName: 'Microsoft YaHei',
    primaryColor: '&H00FFFFFF',
    highlightColor: '&H0000D4FF', // ASS uses BBGGRR -> #FFD400 golden yellow
    outlineColor: '&H00101018',
    backColor: '&H90000000',
    outline: 4,
    shadow: 2,
    borderStyle: 1
  },
  'neon-impact': {
    name: 'Neon Impact (Tech & AI)',
    fontName: 'Microsoft YaHei',
    primaryColor: '&H00F8FAFC',
    highlightColor: '&H00F8BD38', // #38BDF8 cyan-blue in BBGGRR
    outlineColor: '&H001E1028',
    backColor: '&H9609090B',
    outline: 4,
    shadow: 3,
    borderStyle: 1
  },
  'minimal-clean': {
    name: 'Minimal Clean Box',
    fontName: 'Microsoft YaHei',
    primaryColor: '&H00FFFFFF',
    highlightColor: '&H005EE622', // #22E65E vivid green in BBGGRR
    outlineColor: '&H0018181B',
    backColor: '&HB409090B',
    outline: 2,
    shadow: 0,
    borderStyle: 3
  }
};

/**
 * Format milliseconds to SRT timestamp "HH:MM:SS,mmm".
 * @param {number} ms
 */
export function formatSrtTime(ms) {
  const safe = Math.max(0, Math.round(ms));
  const h = Math.floor(safe / 3600000);
  const m = Math.floor((safe % 3600000) / 60000);
  const s = Math.floor((safe % 60000) / 1000);
  const rem = safe % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
}

/**
 * Format milliseconds to ASS timestamp "H:MM:SS.cc" (centiseconds).
 * @param {number} ms
 */
export function formatAssTime(ms) {
  const safe = Math.max(0, Math.round(ms));
  const h = Math.floor(safe / 3600000);
  const m = Math.floor((safe % 3600000) / 60000);
  const s = Math.floor((safe % 60000) / 1000);
  const cs = Math.floor((safe % 1000) / 10);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

/**
 * Escape special ASS characters.
 * @param {string} text
 */
function escapeAssText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

/**
 * Inject ASS keyword color & subtle pop-scale overrides into a subtitle line.
 * @param {string} text
 * @param {string[]} highlightWords
 * @param {string} highlightColor
 */
export function stylizeAssLine(text, highlightWords, highlightColor) {
  let result = escapeAssText(text);
  if (!Array.isArray(highlightWords) || highlightWords.length === 0) {
    return result;
  }

  // Sort longer phrases first to avoid partial nested replacements
  const sorted = [...new Set(highlightWords)]
    .map((w) => String(w || '').trim())
    .filter((w) => w.length >= 2)
    .sort((a, b) => b.length - a.length);

  for (const word of sorted) {
    const escapedWord = escapeAssText(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedWord, 'gi');
    result = result.replace(regex, (match) => `{\\c${highlightColor}\\b1\\fscx110\\fscy110}${match}{\\r}`);
  }

  return result;
}

/**
 * Generate standard SRT subtitle content from a Timeline IR.
 * @param {object} timeline
 * @returns {string}
 */
export function generateSrt(timeline) {
  const cues = timeline.tracks?.subtitles || [];
  return cues
    .map((cue, idx) => `${idx + 1}\n${formatSrtTime(cue.startMs)} --> ${formatSrtTime(cue.endMs)}\n${cue.text}\n`)
    .join('\n');
}

/**
 * Generate stylized ASS subtitle content with keyword emphasis & hook title banner.
 * @param {object} timeline
 * @param {{ theme?: string }} [options]
 * @returns {string}
 */
export function generateAss(timeline, options = {}) {
  const themeKey = options.theme || timeline.subtitleTheme || 'cyber-gold';
  const theme = SUBTITLE_THEMES[themeKey] || SUBTITLE_THEMES['cyber-gold'];
  const aspect = timeline.aspect || { width: 1080, height: 1920, subtitleFontSize: 64, subtitleMarginV: 420 };

  const bannerFontSize = Math.round(aspect.subtitleFontSize * 1.15);
  const bannerMarginV = aspect.safeArea?.top || 200;

  const header = [
    '[Script Info]',
    `Title: ${timeline.projectTitle || 'ClipForge Project'}`,
    'ScriptType: v4.00+',
    `PlayResX: ${aspect.width}`,
    `PlayResY: ${aspect.height}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${theme.fontName},${aspect.subtitleFontSize},${theme.primaryColor},${theme.highlightColor},${theme.outlineColor},${theme.backColor},-1,0,0,0,100,100,1,0,${theme.borderStyle},${theme.outline},${theme.shadow},2,64,64,${aspect.subtitleMarginV},1`,
    `Style: HookBanner,${theme.fontName},${bannerFontSize},${theme.highlightColor},${theme.primaryColor},${theme.outlineColor},&HB0090910,-1,0,0,0,100,100,2,0,3,5,2,8,72,72,${bannerMarginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
  ];

  const events = [];

  for (const ov of timeline.tracks?.overlays || []) {
    const start = formatAssTime(ov.startMs);
    const end = formatAssTime(ov.endMs);
    const text = `{\\fad(120,180)}${escapeAssText(ov.text)}`;
    events.push(`Dialogue: 2,${start},${end},HookBanner,,0,0,0,,${text}`);
  }

  for (const cue of timeline.tracks?.subtitles || []) {
    const start = formatAssTime(cue.startMs);
    const end = formatAssTime(cue.endMs);
    const stylized = stylizeAssLine(cue.text, cue.highlightWords, theme.highlightColor);
    events.push(`Dialogue: 1,${start},${end},Default,,0,0,0,,{\\fad(60,60)}${stylized}`);
  }

  return `${header.join('\n')}\n${events.join('\n')}\n`;
}
