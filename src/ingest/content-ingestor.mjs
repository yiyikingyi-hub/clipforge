/**
 * Precision Content Ingestor (v2 High-Precision Engine)
 * - Readability-style HTML extraction (prioritizes <article>/<main>, strips nav/footer/aside/ads, decodes entities)
 * - Bilingual (ZH/EN) semantic phrase extraction with boundary splitting & positional weighting
 * - SRT semantic cue coalescing (merges fragmented subtitle lines into natural spoken units with exact timestamps)
 * - Near-duplicate & low-information noise filtering (Jaccard bigram similarity)
 * - Multi-dimensional viral hook scoring, claim classification & fact/metric anchor extraction
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const HOOK_SIGNALS_ZH = [
  '别再', '千万不要', '真相', '竟然', '原来', '90%', '99%', '为什么', '揭秘', '彻底',
  '血亏', '避坑', '逆袭', '核心', '颠覆', '秘诀', '底层逻辑', '暴涨', '翻倍', '零成本',
  '神器', '偷懒', '绝了', '太狠了', '效率', '差距', '淘汰', '免费', '开源', '惊人', '爆款', '秒杀'
];

const HOOK_SIGNALS_EN = [
  'stop doing', 'never', 'truth', 'secret', 'mistake', 'why most', 'actually',
  'nobody talks about', 'game changer', 'insane', 'free', 'open source',
  '10x', '100%', '90%', 'warning', 'wrong', 'hack', 'breakthrough', 'instantly', 'viral'
];

const PAIN_SIGNALS = [
  '痛点', '耗时', '麻烦', '崩溃', '踩坑', '卡壳', '浪费', '枯燥', '重复', '低效', '很难', '焦虑', '劝退', '崩盘', '呆板',
  'pain', 'slow', 'boring', 'manual', 'waste', 'struggle', 'broken', 'hard', 'hours', 'tedious', 'frustrating', 'flaws'
];

const ACTION_SIGNALS = [
  '只需要', '只需', '一键', '自动', '第一步', '第二步', '第三步', '直接', '开源', '免费', '实测', '方案', '技巧', '支持', '导出',
  'step', 'automate', 'one-click', 'simply', 'solution', 'workflow', 'build', 'replace', 'template', 'export', 'engine'
];

const NOISE_LINE_PATTERNS = [
  /^(copyright|©|all rights reserved|隐私政策|用户协议|免责声明|点击关注|扫码关注|阅读原文|上一篇|下一篇|返回顶部|目录|table of contents)/i,
  /^https?:\/\/\S+$/i,
  /^[\d\s\-–—|/\\·•]+$/
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'your', 'about', 'into', 'just',
  'you', 'are', 'was', 'were', 'will', 'can', 'not', 'but', 'all', 'out', 'use', 'using', 'how',
  'what', 'when', 'where', 'which', 'their', 'they', 'them', 'then', 'than', 'more', 'most', 'very',
  'also', 'only', 'such', 'each', 'make', 'made', 'does', 'done', 'been', 'being', 'over', 'under',
  '我们', '你们', '他们', '这个', '那个', '一个', '一些', '可以', '就是', '不是', '因为', '所以',
  '如果', '但是', '而且', '或者', '已经', '通过', '进行', '使用', '需要', '非常', '其实', '真的',
  '这里', '那里', '这样', '那样', '时候', '东西', '问题', '方式', '方法', '里面', '上面', '下面', '很多', '所有',
  '什么', '怎么', '如何', '为什么', '到底', '哪里', '哪儿', '哪些', '多少', '今天', '现在', '立刻', '直接', '非常'
]);

/**
 * Decode common named and numeric HTML entities.
 * @param {string} str
 */
function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

/**
 * Parse SRT timestamp "HH:MM:SS,mmm" to seconds.
 * @param {string} ts
 * @returns {number}
 */
export function parseSrtTimestamp(ts) {
  const m = ts.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!m) return 0;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const s = Number(m[3]);
  const ms = Number(m[4].padEnd(3, '0'));
  return Number((h * 3600 + min * 60 + s + ms / 1000).toFixed(3));
}

/**
 * Detect whether a string is predominantly Chinese/CJK.
 * @param {string} text
 * @returns {'zh' | 'en'}
 */
export function detectLanguage(text) {
  const cjkCount = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const latinCount = (text.match(/[A-Za-z]/g) || []).length;
  return cjkCount * 2 >= latinCount ? 'zh' : 'en';
}

/**
 * Readability-style HTML extraction: isolates <article>/<main>, strips boilerplate
 * navigation/ads/footer blocks, preserves heading structure as Markdown-like lines.
 * @param {string} html
 * @returns {{ title: string, description: string, text: string }}
 */
export function extractTextFromHtml(html) {
  const raw = String(html || '');
  const ogTitle = raw.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
  const titleTag = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const metaDesc = raw.match(/<meta[^>]+(?:name=["']description["']|property=["']og:description["'])[^>]+content=["']([^"']+)["']/i)?.[1] || '';
  const title = decodeHtmlEntities((ogTitle || titleTag || '').replace(/\s+/g, ' ').trim());
  const description = decodeHtmlEntities(metaDesc.replace(/\s+/g, ' ').trim());

  // Prefer semantic main content container if substantial
  const articleMatch = raw.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  let body = (articleMatch && articleMatch[1].length > 200)
    ? articleMatch[1]
    : (mainMatch && mainMatch[1].length > 200 ? mainMatch[1] : raw);

  // Strip non-content boilerplate blocks
  body = body
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|canvas|iframe|nav|footer|aside|form|button|select|menu)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, (m) => (/<h1\b/i.test(m) ? m : ' '))
    .replace(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, lvl, inner) => `\n${'#'.repeat(Number(lvl))} ${inner.replace(/<[^>]+>/g, ' ').trim()}\n`)
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => `\n> ${inner.replace(/<[^>]+>/g, ' ').trim()}\n`)
    .replace(/<(p|li|tr|div|section|br)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const cleaned = decodeHtmlEntities(body)
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && !NOISE_LINE_PATTERNS.some((re) => re.test(l)))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, description, text: cleaned };
}

/**
 * Parse raw SRT content into timestamped cues.
 * @param {string} srtContent
 */
export function parseSrtContent(srtContent) {
  const normalized = srtContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const blocks = normalized.split(/\n{2,}/);
  const cues = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim());
    const text = lines.slice(timeLineIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!text) continue;

    const startSec = parseSrtTimestamp(startRaw);
    const endSec = parseSrtTimestamp(endRaw);
    cues.push({
      id: cues.length + 1,
      startSec,
      endSec: Math.max(endSec, startSec + 0.4),
      text
    });
  }

  return cues;
}

/**
 * Coalesce fragmented SRT cues into coherent spoken sentences while preserving exact timestamps.
 * Merges consecutive cues separated by < 0.75s unless sentence-ending punctuation or max duration reached.
 * @param {Array<{ startSec: number, endSec: number, text: string }>} cues
 * @param {'zh' | 'en'} lang
 */
export function coalesceSrtCues(cues, lang = 'zh') {
  if (!cues || cues.length === 0) return [];
  const merged = [];
  let current = { ...cues[0] };

  for (let i = 1; i < cues.length; i++) {
    const next = cues[i];
    const gap = next.startSec - current.endSec;
    const combinedDur = next.endSec - current.startSec;
    const endsSentence = /[。！？.!?]$/.test(current.text.trim());
    const combinedLen = current.text.length + next.text.length;

    if (!endsSentence && gap <= 0.75 && combinedDur <= 7.5 && combinedLen <= (lang === 'zh' ? 72 : 170)) {
      const joiner = lang === 'en' ? ' ' : '';
      current.text = `${current.text}${joiner}${next.text}`.trim();
      current.endSec = next.endSec;
    } else {
      merged.push(current);
      current = { ...next };
    }
  }
  merged.push(current);
  return merged;
}

/**
 * Compute character bigram Jaccard similarity (0..1) for fast near-duplicate detection.
 * @param {string} a
 * @param {string} b
 */
function bigramSimilarity(a, b) {
  const normA = a.toLowerCase().replace(/[\s\p{P}]+/gu, '');
  const normB = b.toLowerCase().replace(/[\s\p{P}]+/gu, '');
  if (normA.length < 4 || normB.length < 4) return normA === normB ? 1 : 0;

  const setA = new Set();
  for (let i = 0; i < normA.length - 1; i++) setA.add(normA.slice(i, i + 2));

  let intersect = 0;
  const setB = new Set();
  for (let i = 0; i < normB.length - 1; i++) {
    const bg = normB.slice(i, i + 2);
    if (!setB.has(bg)) {
      setB.add(bg);
      if (setA.has(bg)) intersect++;
    }
  }
  const union = setA.size + setB.size - intersect;
  return union === 0 ? 0 : intersect / union;
}

/**
 * Score a text unit for viral hook potential, information density, and claim type.
 * @param {string} text
 * @param {{ isHeading?: boolean, hasBold?: boolean, isQuote?: boolean, positionRatio?: number }} [meta]
 */
export function scoreSegment(text, meta = {}) {
  const lower = text.toLowerCase();
  const numericMatches = text.match(/\d+(?:\.\d+)?\s*(?:[%xX倍万亿]|小时|分钟|毫秒|个月|秒|天|年|个|条|步|k|K|m|M|\+|:\d+)/g) || [];
  const hasQuestion = /[？?]/.test(text);
  const hasExclaim = /[！!]/.test(text);
  const hasContrast = /(但是|然而|其实|反而|结果|没想到|对比|拒绝|打破|instead|however|but actually|turns out|unlike)/i.test(text);

  let hookHits = 0;
  for (const sig of HOOK_SIGNALS_ZH) {
    if (text.includes(sig)) hookHits++;
  }
  for (const sig of HOOK_SIGNALS_EN) {
    if (lower.includes(sig)) hookHits++;
  }

  let painHits = 0;
  for (const sig of PAIN_SIGNALS) {
    if (lower.includes(sig)) painHits++;
  }

  let actionHits = 0;
  for (const sig of ACTION_SIGNALS) {
    if (lower.includes(sig)) actionHits++;
  }

  // Optimal punchy length bonus (short & dense sentences perform best as hooks)
  const effectiveLen = text.replace(/\s+/g, '').length;
  const lengthFit = effectiveLen >= 12 && effectiveLen <= 85 ? 16 : effectiveLen <= 135 ? 9 : 2;
  // Opening position slight boost
  const posBonus = typeof meta.positionRatio === 'number' && meta.positionRatio < 0.25 ? 6 : 0;

  const hookScore = Math.min(
    100,
    Math.round(
      24 +
      hookHits * 14 +
      Math.min(numericMatches.length, 3) * 11 +
      (hasQuestion ? 11 : 0) +
      (hasExclaim ? 6 : 0) +
      (hasContrast ? 12 : 0) +
      (meta.hasBold ? 8 : 0) +
      (meta.isQuote ? 12 : 0) +
      lengthFit +
      posBonus
    )
  );

  const densityScore = Math.min(
    100,
    Math.round(
      28 +
      Math.min(numericMatches.length, 4) * 13 +
      actionHits * 10 +
      painHits * 8 +
      (meta.hasBold ? 11 : 0) +
      (meta.isHeading ? 8 : 0) +
      Math.min(Math.floor(effectiveLen / 18) * 4, 20)
    )
  );

  let roleHint = 'insight';
  let claimType = 'insight';
  if (hookScore >= 66 && (hasQuestion || hookHits > 0 || hasContrast || meta.isQuote)) {
    roleHint = 'hook';
    claimType = hasContrast ? 'contrast' : 'hook';
  } else if (painHits > actionHits && painHits > 0) {
    roleHint = 'pain';
    claimType = 'pain';
  } else if (actionHits > 0) {
    roleHint = 'solution';
    claimType = 'step';
  } else if (numericMatches.length >= 1) {
    roleHint = 'proof';
    claimType = 'stat';
  }

  return {
    hookScore,
    densityScore,
    roleHint,
    claimType,
    metrics: numericMatches.slice(0, 5),
    signals: { hookHits, painHits, actionHits, hasContrast, hasQuestion }
  };
}

/**
 * Extract high-signal bilingual keywords using boundary-aware Chinese phrase segmentation
 * + Markdown emphasis & technical identifier boosting.
 * @param {string} text
 * @param {number} [limit]
 * @returns {string[]}
 */
export function extractKeywords(text, limit = 14) {
  const scores = new Map();
  const add = (term, weight) => {
    const clean = term.trim();
    if (clean.length < 2 || STOPWORDS.has(clean.toLowerCase()) || STOPWORDS.has(clean)) return;
    scores.set(clean, (scores.get(clean) || 0) + weight);
  };

  // 1. Explicit Markdown bold / code / heading highlights (highest precision)
  const emphasized = text.match(/\*\*([^*]{2,26})\*\*|`([^`]{2,26})`|「([^」]{2,18})」|【([^】]{2,18})】/g) || [];
  for (const raw of emphasized) {
    const clean = raw.replace(/[*`「」【】]/g, '').trim();
    add(clean, 5);
  }

  // 2. Technical English terms, acronyms, product names
  const enWords = text.match(/[A-Za-z][A-Za-z0-9.+#-]{1,24}/g) || [];
  for (const w of enWords) {
    if (w.length === 2 && !/^(AI|UI|UX|CI|CD|IR|3D|4K|HD)$/i.test(w)) continue;
    const weight = /^[A-Z]/.test(w) ? 2.2 : 1.2;
    add(w, weight);
  }

  // 3. Boundary-aware Chinese semantic phrases (split on structural particles/function words)
  const zhSpans = text.match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const span of zhSpans) {
    const parts = span
      .split(/[的了在是和与把被将对让从到给用并及但也都很最更只就把这那你我他它每各为]/g)
      .filter((p) => p.length >= 2);
    for (const part of parts) {
      if (part.length <= 6) {
        add(part, part.length >= 3 ? 2.0 : 1.3);
      } else {
        // Extract leading & trailing 4-char semantic compounds
        add(part.slice(0, 4), 1.5);
        add(part.slice(-4), 1.5);
      }
    }
  }

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

/**
 * Clean markdown formatting markers while retaining readable text.
 * @param {string} line
 * @returns {string}
 */
function stripMarkdown(line) {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/^>\s*/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

/**
 * Ingest raw text/markdown/SRT/HTML content into a high-precision ContentBrief.
 * @param {string} rawContent
 * @param {{ source?: string, format?: 'markdown' | 'text' | 'srt' | 'html', title?: string }} [options]
 */
export function ingestContent(rawContent, options = {}) {
  const t0 = performance.now();
  let content = String(rawContent || '').trim();
  const format = options.format || (content.includes('-->') && /^\d+\s*\n\d{2}:\d{2}:/m.test(content) ? 'srt' : 'markdown');
  let title = options.title || '';

  if (format === 'html') {
    const extracted = extractTextFromHtml(content);
    if (!title && extracted.title) title = extracted.title;
    content = extracted.text;
  }

  const language = detectLanguage(content);
  const rawSegments = [];
  const headings = [];
  let noiseFilteredCount = 0;

  if (format === 'srt') {
    const cues = parseSrtContent(content);
    const mergedCues = coalesceSrtCues(cues, language);
    for (let i = 0; i < mergedCues.length; i++) {
      const cue = mergedCues[i];
      if (NOISE_LINE_PATTERNS.some((re) => re.test(cue.text))) {
        noiseFilteredCount++;
        continue;
      }
      const scored = scoreSegment(cue.text, { positionRatio: i / Math.max(1, mergedCues.length) });
      rawSegments.push({
        text: cue.text,
        section: title || 'Transcript',
        startSec: cue.startSec,
        endSec: cue.endSec,
        ...scored
      });
    }
  } else {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    let currentSection = 'Opening';
    let inCodeFence = false;

    for (let li = 0; li < lines.length; li++) {
      const trimmed = lines[li].trim();
      if (/^```/.test(trimmed)) {
        inCodeFence = !inCodeFence;
        continue;
      }
      if (inCodeFence || !trimmed || /^---+$/.test(trimmed)) continue;

      if (/^#\s+/.test(trimmed) && !title) {
        title = stripMarkdown(trimmed);
        continue;
      }

      if (/^#{1,6}\s+/.test(trimmed)) {
        const headingText = stripMarkdown(trimmed);
        currentSection = headingText;
        headings.push(headingText);
        continue;
      }

      if (NOISE_LINE_PATTERNS.some((re) => re.test(trimmed))) {
        noiseFilteredCount++;
        continue;
      }

      const hasBold = /\*\*[^*]+\*\*/.test(trimmed);
      const isQuote = trimmed.startsWith('>');
      const clean = stripMarkdown(trimmed);
      if (clean.length < 4) {
        noiseFilteredCount++;
        continue;
      }

      const parts = clean.length > 115
        ? clean.split(/(?<=[。！？.!?])\s*/).map((s) => s.trim()).filter((s) => s.length >= 4)
        : [clean];

      for (const part of parts) {
        const scored = scoreSegment(part, {
          hasBold,
          isQuote,
          positionRatio: li / Math.max(1, lines.length)
        });
        rawSegments.push({
          text: part,
          section: currentSection,
          ...scored
        });
      }
    }
  }

  // Deduplicate near-identical segments while keeping the higher-scoring version
  const segments = [];
  let duplicatesRemoved = 0;
  for (const cand of rawSegments) {
    const dupIdx = segments.findIndex((existing) => bigramSimilarity(existing.text, cand.text) >= 0.78);
    if (dupIdx !== -1) {
      duplicatesRemoved++;
      if (cand.hookScore + cand.densityScore > segments[dupIdx].hookScore + segments[dupIdx].densityScore) {
        segments[dupIdx] = { ...cand, id: segments[dupIdx].id };
      }
    } else {
      segments.push({ id: `seg-${segments.length + 1}`, ...cand });
    }
  }

  if (!title) {
    title = headings[0] || segments[0]?.text.slice(0, 36) || 'Untitled ClipForge Project';
  }

  const keywords = extractKeywords(`${title}\n${content}`, 16);
  const topHooks = [...segments]
    .sort((a, b) => b.hookScore - a.hookScore)
    .slice(0, 3);

  const factAnchors = [...new Set(segments.flatMap((s) => s.metrics || []))].slice(0, 10);

  const avgHookScore = topHooks.length
    ? Math.round(topHooks.reduce((acc, s) => acc + s.hookScore, 0) / topHooks.length)
    : 0;

  const avgDensityScore = segments.length
    ? Math.round(segments.reduce((acc, s) => acc + s.densityScore, 0) / segments.length)
    : 0;

  const ingestMs = Number((performance.now() - t0).toFixed(2));

  return {
    title,
    source: options.source || 'inline',
    format,
    language,
    headings,
    keywords,
    factAnchors,
    segments,
    topHooks,
    stats: {
      totalCharacters: content.length,
      segmentCount: segments.length,
      avgHookScore,
      avgDensityScore,
      noiseFilteredCount,
      duplicatesRemoved,
      hasTimestamps: format === 'srt',
      ingestMs
    }
  };
}

/**
 * Ingest content from a local file path or HTTP(S) URL.
 * @param {string} sourcePathOrUrl
 */
export async function ingestFromSource(sourcePathOrUrl) {
  if (/^https?:\/\//i.test(sourcePathOrUrl)) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(sourcePathOrUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'ClipForge/0.1.0 (+https://github.com/yiyikingyi-hub/clipforge)' }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} while fetching ${sourcePathOrUrl}`);
      }
      const html = await res.text();
      return ingestContent(html, { source: sourcePathOrUrl, format: 'html' });
    } finally {
      clearTimeout(timeout);
    }
  }

  const absPath = path.resolve(sourcePathOrUrl);
  const ext = path.extname(absPath).toLowerCase();
  const raw = await fs.readFile(absPath, 'utf8');
  const format = ext === '.srt' ? 'srt' : ext === '.html' || ext === '.htm' ? 'html' : ext === '.txt' ? 'text' : 'markdown';
  return ingestContent(raw, { source: absPath, format });
}
