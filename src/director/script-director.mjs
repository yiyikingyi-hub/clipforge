/**
 * Viral Script Director Engine (v0.2)
 * Transforms an ingested ContentBrief into a high-retention storyboard with:
 * - 6 categorized viral templates + speech-rate pacing control
 * - Multi-platform Publish Pack (cover headline, titles, hashtags, pinned comment CTA)
 * - 3-style Viral Hook Rewriter (Data Shock / Contrarian Twist / Direct Pain)
 * - Dual-mode execution: OpenAI-compatible LLM + high-precision offline heuristic director
 */

import { getTemplate } from './templates.mjs';
import { requestStructuredJson, resolveAiConfig } from './llm-client.mjs';
import { extractKeywords } from '../ingest/content-ingestor.mjs';

/**
 * Estimate spoken duration in seconds for Chinese or English narration.
 * @param {string} text
 * @param {'zh' | 'en'} lang
 * @param {number} [speedMultiplier]
 * @returns {number}
 */
export function estimateSpokenDuration(text, lang = 'zh', speedMultiplier = 1.0) {
  const clean = String(text || '').trim();
  const safeSpeed = Math.max(0.7, Math.min(1.6, Number(speedMultiplier) || 1.0));
  if (!clean) return 2.0;

  if (lang === 'zh') {
    const charCount = clean.replace(/[\s，。！？、；：“”‘’（）().,!?-]/g, '').length;
    const raw = charCount / (4.6 * safeSpeed) + 0.45;
    return Number(Math.max(1.6, Math.min(14, raw)).toFixed(2));
  }

  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  const raw = wordCount / (2.7 * safeSpeed) + 0.45;
  return Number(Math.max(1.6, Math.min(14, raw)).toFixed(2));
}

/**
 * Select highlight words (1-3 punchy keywords/numbers) inside a narration line for ASS color emphasis.
 * @param {string} narration
 * @param {string[]} globalKeywords
 * @returns {string[]}
 */
export function pickHighlightWords(narration, globalKeywords = []) {
  const highlights = new Set();

  const numbers = narration.match(/\d+(?:\.\d+)?\s*(?:[%xX倍万亿]|小时|分钟|秒|天|个|条|步|:\d+)/g) || [];
  for (const n of numbers.slice(0, 2)) {
    highlights.add(n.trim());
  }

  for (const kw of globalKeywords) {
    if (highlights.size >= 3) break;
    if (kw.length >= 2 && narration.toLowerCase().includes(kw.toLowerCase())) {
      highlights.add(kw);
    }
  }

  if (highlights.size === 0) {
    for (const kw of extractKeywords(narration, 2)) {
      highlights.add(kw);
    }
  }

  return [...highlights].slice(0, 3);
}

/**
 * Condense a raw segment into punchy spoken copy fitting a beat's max duration.
 * @param {string} text
 * @param {'zh' | 'en'} lang
 * @param {number} maxSec
 */
function tightenCopy(text, lang, maxSec) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const maxChars = lang === 'zh' ? Math.round(maxSec * 4.9) : Math.round(maxSec * 16.5);
  if (clean.length <= maxChars) return clean;

  const sentences = clean.split(/(?<=[。！？.!?])\s*/).filter(Boolean);
  let acc = '';
  for (const s of sentences) {
    if ((acc + s).length <= maxChars + 8) {
      acc += (acc && lang === 'en' ? ' ' : '') + s;
    } else {
      break;
    }
  }
  if (acc.length >= 10) return acc.trim();

  return `${clean.slice(0, Math.max(12, maxChars - 1)).replace(/[，,、；;：:\s]+$/, '')}…`;
}

/**
 * Build default high-converting CTA line in the content's language.
 * @param {string} title
 * @param {'zh' | 'en'} lang
 */
function buildDefaultCta(title, lang) {
  if (lang === 'zh') {
    return '想直接套用这套自动化流程？点赞收藏这条视频，评论区留言或直接去仓库拿完整源码！';
  }
  return `Bookmark this workflow before you forget, and star the repo if you want the full setup for ${title}.`;
}

/**
 * Generate 3 distinct viral 3-second hook alternatives from an ingested brief.
 * @param {object} brief
 */
export function generateHookAlternatives(brief) {
  const lang = brief.language || 'zh';
  const anchor = brief.factAnchors?.[0] || (lang === 'zh' ? '10 倍' : '10x');
  const mainKw = brief.keywords?.[0] || brief.title.slice(0, 14);
  const topSeg = brief.topHooks?.[0]?.text || brief.title;

  if (lang === 'zh') {
    return [
      {
        id: 'data-shock',
        style: '数据震撼型',
        narration: `别再硬扛了！用 ${mainKw} 这套方法，直接把原本 ${anchor} 的低效流程压缩到几十秒！`,
        overlayTitle: `${anchor} 效率暴涨实测`
      },
      {
        id: 'contrarian',
        style: '反常识冲突型',
        narration: `90% 的人都在第一步就做错了——真正拉满完播率的秘密，其实是 ${mainKw}！`,
        overlayTitle: `90%的人都做错了`
      },
      {
        id: 'direct-quote',
        style: '原文金句直出',
        narration: tightenCopy(topSeg, 'zh', 3.8),
        overlayTitle: brief.title.slice(0, 18)
      }
    ];
  }

  return [
    {
      id: 'data-shock',
      style: 'Data Shock',
      narration: `Stop wasting hours — ${mainKw} compresses that entire workflow by ${anchor} in seconds!`,
      overlayTitle: `${anchor} Faster Workflow`
    },
    {
      id: 'contrarian',
      style: 'Contrarian Twist',
      narration: `90% of creators get step one backwards — here is how ${mainKw} flips the whole game.`,
      overlayTitle: '90% Get This Wrong'
    },
    {
      id: 'direct-quote',
      style: 'Original Punchline',
      narration: tightenCopy(topSeg, 'en', 3.8),
      overlayTitle: brief.title.slice(0, 26)
    }
  ];
}

/**
 * Generate multi-platform viral titles, cover headlines, hashtags, and pinned comment copy.
 * @param {object} brief
 * @param {string} hookLine
 */
export function buildPublishPack(brief, hookLine) {
  const shortTitle = brief.title.slice(0, 28);
  const topMetric = brief.factAnchors?.[0] || '';
  const topKws = (brief.keywords || []).slice(0, 5);

  if (brief.language === 'zh') {
    const hashtags = [
      '#AI自动剪辑',
      '#开源神器',
      '#效率工具',
      ...topKws.map((k) => `#${k.replace(/[\s/]+/g, '')}`).filter((t) => t.length <= 16)
    ];
    return {
      titles: {
        douyin: `${topMetric ? `${topMetric}实测：` : ''}${shortTitle}，一条命令全自动搞定！`,
        xiaohongshu: `开源神器实测｜${shortTitle}，效率直接翻倍`,
        bilibili: `【硬核开源】${shortTitle}：高精度采集到爆款剪辑的完整自动化方案`,
        hookBanner: hookLine.slice(0, 20)
      },
      cover: {
        headline: topMetric ? `${topMetric} 自动化提效` : shortTitle.slice(0, 12),
        subheadline: `开源免费 · 零依赖 · 支持剪映草稿二次精修`,
        cornerTag: '实测可复现'
      },
      hashtags: [...new Set(hashtags)].slice(0, 8),
      pinnedComment: `完整开源代码与演示模板都在仓库里了！你平时剪一条短视频最耗时的是「找素材」「打字幕」还是「卡节奏」？评论区聊聊，下期优先做对应的自动化插件！`
    };
  }

  const hashtags = [
    '#AIVideo',
    '#OpenSource',
    '#VideoAutomation',
    ...topKws.map((k) => `#${k.replace(/[^A-Za-z0-9]/g, '')}`).filter((t) => t.length > 2 && t.length <= 20)
  ];

  return {
    titles: {
      tiktok: `${topMetric ? `${topMetric} faster: ` : ''}${shortTitle} (Automated Workflow)`,
      shorts: `Stop Editing Manually — ${shortTitle}`,
      youtube: `How ${shortTitle} Automates Your Entire Short-Video Pipeline (Open Source)`,
      hookBanner: hookLine.slice(0, 36)
    },
    cover: {
      headline: topMetric ? `${topMetric} FASTER` : shortTitle.slice(0, 22),
      subheadline: 'Open Source · Zero Deps · FFmpeg + CapCut Draft',
      cornerTag: 'OPEN SOURCE'
    },
    hashtags: [...new Set(hashtags)].slice(0, 8),
    pinnedComment: `Full open-source repo & templates are live! Which part of short-video editing slows you down most — footage matching, captions, or pacing? Let me know below!`
  };
}

/**
 * Compute an explainable Viral Readiness Score for the directed storyboard.
 * @param {Array<object>} scenes
 * @param {object} brief
 */
export function evaluateViralScore(scenes, brief) {
  const firstScene = scenes[0];
  const hookDurationOk = firstScene && firstScene.estimatedDurationSec <= 4.5 ? 25 : 15;
  const hookStrength = Math.min(30, Math.round((brief.stats?.avgHookScore || 50) * 0.3));

  const avgShotLen = scenes.length
    ? scenes.reduce((acc, s) => acc + s.estimatedDurationSec, 0) / scenes.length
    : 10;
  const pacingScore = avgShotLen <= 6.5 ? 25 : avgShotLen <= 8.5 ? 18 : 12;

  const highlightCoverage = scenes.length
    ? Math.round((scenes.filter((s) => (s.highlightWords || []).length > 0).length / scenes.length) * 20)
    : 0;

  const total = Math.min(100, hookDurationOk + hookStrength + pacingScore + highlightCoverage);

  const suggestions = [];
  if (firstScene && firstScene.estimatedDurationSec > 4.2) {
    suggestions.push(
      brief.language === 'zh'
        ? '建议将第 1 镜开场压缩至 3.5 秒以内，提升前 3 秒完播留存率。'
        : 'Trim Scene 1 under 3.5 seconds to maximize 3-second retention.'
    );
  }
  if (avgShotLen > 7.5) {
    suggestions.push(
      brief.language === 'zh'
        ? '平均单镜时长偏长，建议提高语速至 1.15x 或切换快节奏模板 listicle-fast。'
        : 'Average shot length is high; bump speech speed to 1.15x or switch to listicle-fast.'
    );
  }
  if (!brief.factAnchors || brief.factAnchors.length === 0) {
    suggestions.push(
      brief.language === 'zh'
        ? '在原资料中补充 1-2 个量化数字（如节省耗时、提升比例），可显著增强说服力。'
        : 'Add 1-2 concrete numbers (time saved, % gain) to boost authority.'
    );
  }

  return {
    total,
    breakdown: {
      hookDuration: hookDurationOk,
      hookStrength,
      pacing: pacingScore,
      visualAnchors: highlightCoverage
    },
    avgShotDurationSec: Number(avgShotLen.toFixed(2)),
    suggestions
  };
}

/**
 * Deterministic, high-precision offline script director (works with zero API keys).
 * @param {object} brief
 * @param {{ template?: string, targetDurationSec?: number, maxScenes?: number, speechRate?: number }} [options]
 */
export function directStoryboardOffline(brief, options = {}) {
  const template = getTemplate(options.template);
  const lang = brief.language || 'zh';
  const speechRate = Number(options.speechRate) || (template.pacing === 'rapid' ? 1.1 : 1.0);
  const available = [...(brief.segments || [])];
  const usedIds = new Set();

  const pickBestSegment = (preferredRole) => {
    const unused = available.filter((s) => !usedIds.has(s.id));
    if (unused.length === 0) return null;

    if (preferredRole === 'hook') {
      const sorted = [...unused].sort((a, b) => b.hookScore - a.hookScore);
      usedIds.add(sorted[0].id);
      return sorted[0];
    }

    const exact = unused.filter((s) => s.roleHint === preferredRole);
    if (exact.length > 0) {
      const best = exact.sort((a, b) => b.densityScore - a.densityScore)[0];
      usedIds.add(best.id);
      return best;
    }

    const byDensity = [...unused].sort((a, b) => b.densityScore - a.densityScore);
    usedIds.add(byDensity[0].id);
    return byDensity[0];
  };

  const scenes = [];
  const maxScenes = options.maxScenes || template.beats.length;
  const beatsToUse = template.beats.slice(0, maxScenes);

  for (let i = 0; i < beatsToUse.length; i++) {
    const beat = beatsToUse[i];
    let narration = '';
    let sourceSegment = null;

    if (beat.role === 'cta') {
      const leftover = available.find((s) => !usedIds.has(s.id) && /(收藏|关注|评论|star|subscribe|bookmark|try)/i.test(s.text));
      if (leftover) {
        usedIds.add(leftover.id);
        sourceSegment = leftover;
        narration = tightenCopy(leftover.text, lang, beat.maxDurationSec);
      } else {
        narration = buildDefaultCta(brief.title, lang);
      }
    } else {
      sourceSegment = pickBestSegment(beat.role);
      if (!sourceSegment) continue;
      narration = tightenCopy(sourceSegment.text, lang, beat.maxDurationSec);
    }

    const highlightWords = pickHighlightWords(narration, brief.keywords);
    const sceneKeywords = [...new Set([...highlightWords, ...extractKeywords(narration, 4), ...brief.keywords.slice(0, 2)])].slice(0, 6);
    const estimatedDurationSec = estimateSpokenDuration(narration, lang, speechRate);

    scenes.push({
      id: `scene-${scenes.length + 1}`,
      index: scenes.length + 1,
      role: beat.role,
      beatLabel: beat.label,
      narration,
      overlayTitle: i === 0 ? brief.title.slice(0, 20) : '',
      highlightWords,
      visualKeywords: sceneKeywords,
      visualPrompt: `Dynamic ${beat.bgmMood} visual illustrating: ${sceneKeywords.slice(0, 3).join(', ')}`,
      motion: beat.motion,
      transition: beat.transition,
      bgmMood: beat.bgmMood,
      estimatedDurationSec,
      sourceRef: sourceSegment
        ? {
            segmentId: sourceSegment.id,
            section: sourceSegment.section,
            startSec: sourceSegment.startSec ?? null,
            endSec: sourceSegment.endSec ?? null
          }
        : null
    });
  }

  if (scenes.length === 0) {
    const fallbackText = brief.title || 'ClipForge Automated Short Video';
    scenes.push({
      id: 'scene-1',
      index: 1,
      role: 'hook',
      beatLabel: 'Opening',
      narration: fallbackText,
      overlayTitle: fallbackText.slice(0, 22),
      highlightWords: extractKeywords(fallbackText, 2),
      visualKeywords: extractKeywords(fallbackText, 4),
      visualPrompt: `Clean modern visual for ${fallbackText}`,
      motion: 'zoom-in',
      transition: 'fade',
      bgmMood: 'upbeat',
      estimatedDurationSec: estimateSpokenDuration(fallbackText, lang, speechRate),
      sourceRef: null
    });
  }

  const totalDurationSec = Number(scenes.reduce((acc, s) => acc + s.estimatedDurationSec, 0).toFixed(2));
  const publishPack = buildPublishPack(brief, scenes[0].narration);
  const hookAlternatives = generateHookAlternatives(brief);
  const viralScore = evaluateViralScore(scenes, brief);

  return {
    mode: 'offline-heuristic',
    title: brief.title,
    language: lang,
    templateId: template.id,
    templateCategory: template.category,
    templateName: lang === 'zh' ? template.nameZh : template.name,
    speechRate,
    titles: publishPack.titles,
    publishPack,
    hookAlternatives,
    totalDurationSec,
    viralScore,
    scenes
  };
}

/**
 * Direct a viral storyboard using an OpenAI-compatible LLM if configured,
 * with automatic fallback to the offline heuristic director.
 * @param {object} brief
 * @param {{ template?: string, ai?: object, forceOffline?: boolean, maxScenes?: number, speechRate?: number }} [options]
 */
export async function directStoryboard(brief, options = {}) {
  const aiCfg = resolveAiConfig(options.ai);
  if (options.forceOffline || !aiCfg.enabled) {
    return directStoryboardOffline(brief, options);
  }

  const template = getTemplate(options.template);
  const lang = brief.language || 'zh';
  const speechRate = Number(options.speechRate) || 1.0;

  const systemPrompt = [
    'You are an elite viral short-video director and retention editor.',
    'Given structured source material, produce a tight, punchy storyboard JSON matching the exact schema.',
    'Rules:',
    '1. First scene MUST hook viewers within 3.5 seconds using contrast, concrete metrics, or strong curiosity.',
    '2. Keep each scene spoken narration crisp and natural for short-form voiceover.',
    '3. Output strictly valid JSON with keys: titles (object), scenes (array of { role, beatLabel, narration, overlayTitle, highlightWords, visualKeywords, visualPrompt, motion, transition, bgmMood }).',
    `4. Write narration and titles in ${lang === 'zh' ? 'Simplified Chinese (简体中文)' : 'English'}.`
  ].join('\n');

  const userPrompt = JSON.stringify({
    title: brief.title,
    template: {
      id: template.id,
      pacing: template.pacing,
      beats: template.beats.map((b) => ({
        role: b.role,
        label: b.label,
        maxDurationSec: b.maxDurationSec,
        guidance: b.guidance
      }))
    },
    keywords: brief.keywords,
    factAnchors: brief.factAnchors,
    topSegments: brief.segments.slice(0, 14).map((s) => ({
      id: s.id,
      roleHint: s.roleHint,
      hookScore: s.hookScore,
      text: s.text
    }))
  });

  try {
    const aiResult = await requestStructuredJson({
      systemPrompt,
      userPrompt,
      config: aiCfg
    });

    if (!Array.isArray(aiResult.scenes) || aiResult.scenes.length === 0) {
      throw new Error('AI returned empty scenes array.');
    }

    const scenes = aiResult.scenes.map((s, idx) => {
      const narration = String(s.narration || '').trim();
      const highlightWords = Array.isArray(s.highlightWords) && s.highlightWords.length > 0
        ? s.highlightWords.slice(0, 3).map(String)
        : pickHighlightWords(narration, brief.keywords);
      const visualKeywords = Array.isArray(s.visualKeywords) && s.visualKeywords.length > 0
        ? s.visualKeywords.slice(0, 6).map(String)
        : extractKeywords(narration, 4);

      return {
        id: `scene-${idx + 1}`,
        index: idx + 1,
        role: String(s.role || 'insight'),
        beatLabel: String(s.beatLabel || `Beat ${idx + 1}`),
        narration,
        overlayTitle: String(s.overlayTitle || ''),
        highlightWords,
        visualKeywords,
        visualPrompt: String(s.visualPrompt || visualKeywords.join(', ')),
        motion: String(s.motion || 'zoom-in'),
        transition: String(s.transition || 'cut'),
        bgmMood: String(s.bgmMood || 'upbeat'),
        estimatedDurationSec: estimateSpokenDuration(narration, lang, speechRate),
        sourceRef: null
      };
    });

    const totalDurationSec = Number(scenes.reduce((acc, s) => acc + s.estimatedDurationSec, 0).toFixed(2));
    const publishPack = buildPublishPack(brief, scenes[0].narration);
    if (aiResult.titles) publishPack.titles = { ...publishPack.titles, ...aiResult.titles };

    return {
      mode: `ai:${aiCfg.model}`,
      title: brief.title,
      language: lang,
      templateId: template.id,
      templateCategory: template.category,
      templateName: lang === 'zh' ? template.nameZh : template.name,
      speechRate,
      titles: publishPack.titles,
      publishPack,
      hookAlternatives: generateHookAlternatives(brief),
      totalDurationSec,
      viralScore: evaluateViralScore(scenes, brief),
      scenes
    };
  } catch (err) {
    const fallback = directStoryboardOffline(brief, options);
    fallback.aiFallbackReason = err.message;
    return fallback;
  }
}
