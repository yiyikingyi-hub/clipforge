/**
 * Viral Short-Video Narrative Templates & Aspect Presets (v0.2 — 6 Categorized Templates).
 * Categorized by creator workflow: Growth & Knowledge, Storytelling, Product Launch, Podcast & Clips, Reviews.
 */

export const ASPECT_PRESETS = {
  '9:16': {
    id: '9:16',
    label: 'Vertical (Douyin / TikTok / Reels / Shorts)',
    labelZh: '9:16 竖屏',
    platforms: '抖音 · 视频号 · Reels · Shorts',
    width: 1080,
    height: 1920,
    fps: 30,
    safeArea: { top: 220, bottom: 380, left: 72, right: 140 },
    subtitleMarginV: 420,
    subtitleFontSize: 64
  },
  '16:9': {
    id: '16:9',
    label: 'Landscape (Bilibili / YouTube)',
    labelZh: '16:9 横屏',
    platforms: 'B站 · YouTube · 西瓜视频',
    width: 1920,
    height: 1080,
    fps: 30,
    safeArea: { top: 80, bottom: 130, left: 100, right: 100 },
    subtitleMarginV: 84,
    subtitleFontSize: 54
  },
  '1:1': {
    id: '1:1',
    label: 'Square (Feed / Xiaohongshu)',
    labelZh: '1:1 方形',
    platforms: '小红书 · 信息流卡片',
    width: 1080,
    height: 1080,
    fps: 30,
    safeArea: { top: 100, bottom: 160, left: 72, right: 72 },
    subtitleMarginV: 120,
    subtitleFontSize: 54
  }
};

export const TEMPLATE_CATEGORIES = {
  growth: { id: 'growth', label: 'Knowledge & Growth', labelZh: '干货增长', color: '#f5c542' },
  narrative: { id: 'narrative', label: 'Story & Commentary', labelZh: '叙事反转', color: '#bc8cff' },
  launch: { id: 'launch', label: 'Product & Open Source', labelZh: '产品宣发', color: '#58a6ff' },
  podcast: { id: 'podcast', label: 'Podcast & Clips', labelZh: '播客切片', color: '#3fb950' }
};

export const VIRAL_TEMPLATES = {
  'hook-pain-solution': {
    id: 'hook-pain-solution',
    category: 'growth',
    badge: '高完播',
    name: 'Hook → Pain → Solution → CTA',
    nameZh: '黄金3秒钩子 → 痛点 → 解法 → CTA',
    description: 'High-retention structure ideal for tech tutorials, AI tools, and knowledge sharing.',
    descriptionZh: '知识科普、AI工具教程、效率方法论首选的高完播黄金结构。',
    targetDurationSec: 45,
    pacing: 'fast',
    beats: [
      { role: 'hook', label: '3s Golden Hook', maxDurationSec: 4.0, motion: 'punch-in', transition: 'flash', bgmMood: 'impact', guidance: 'Open with a sharp contrast, surprising stat, or bold promise within 3 seconds.' },
      { role: 'pain', label: 'Pain Point Amplification', maxDurationSec: 6.5, motion: 'pan-left', transition: 'cut', bgmMood: 'tension', guidance: 'Expose the exact frustration or wasted time the audience feels right now.' },
      { role: 'solution', label: 'Core Breakthrough #1', maxDurationSec: 8.5, motion: 'zoom-in', transition: 'slide-left', bgmMood: 'rising', guidance: 'Introduce the core method/tool clearly with concrete visual cues.' },
      { role: 'proof', label: 'Proof / Breakdown #2', maxDurationSec: 9.0, motion: 'pan-right', transition: 'cut', bgmMood: 'upbeat', guidance: 'Show measurable results, architecture, or step-by-step demonstration.' },
      { role: 'insight', label: 'Bonus Tip / Payoff', maxDurationSec: 8.0, motion: 'zoom-out', transition: 'fade', bgmMood: 'upbeat', guidance: 'Deliver an unexpected bonus insight that triggers saves and shares.' },
      { role: 'cta', label: 'High-Conversion CTA', maxDurationSec: 4.5, motion: 'punch-in', transition: 'fade', bgmMood: 'resolve', guidance: 'Close with a direct call-to-action.' }
    ]
  },
  'listicle-fast': {
    id: 'listicle-fast',
    category: 'growth',
    badge: '快节奏',
    name: 'Fast-Cut Top N Listicle',
    nameZh: '高密度快节奏 Top N 干货盘点',
    description: 'Ultra-fast visual-cut format (2.5-5s per beat) for tool roundups and cheat sheets.',
    descriptionZh: '每 3 秒一个视觉锚点，适合神器盘点、清单推荐、避坑指南。',
    targetDurationSec: 38,
    pacing: 'rapid',
    beats: [
      { role: 'hook', label: 'Bold List Promise', maxDurationSec: 3.5, motion: 'punch-in', transition: 'flash', bgmMood: 'impact', guidance: 'Announce the exact number of high-value takeaways immediately.' },
      { role: 'solution', label: 'Item #1 (Immediate Value)', maxDurationSec: 6.5, motion: 'zoom-in', transition: 'cut', bgmMood: 'upbeat', guidance: 'Lead with a strong first item to lock retention.' },
      { role: 'solution', label: 'Item #2 (Speed Contrast)', maxDurationSec: 6.5, motion: 'pan-left', transition: 'slide-left', bgmMood: 'upbeat', guidance: 'Highlight measurable time/cost savings.' },
      { role: 'proof', label: 'Item #3 (Killer Feature)', maxDurationSec: 7.0, motion: 'punch-in', transition: 'cut', bgmMood: 'rising', guidance: 'Save the most impressive item near the end for completion.' },
      { role: 'insight', label: 'Summary Anchor', maxDurationSec: 5.0, motion: 'zoom-out', transition: 'fade', bgmMood: 'upbeat', guidance: 'Recap the full workflow in one crisp sentence.' },
      { role: 'cta', label: 'Save & Share CTA', maxDurationSec: 3.5, motion: 'zoom-in', transition: 'fade', bgmMood: 'resolve', guidance: 'Prompt viewers to bookmark before they forget.' }
    ]
  },
  'story-twist': {
    id: 'story-twist',
    category: 'narrative',
    badge: '强反转',
    name: 'Suspense → Conflict → Twist → Takeaway',
    nameZh: '悬念开场 → 冲突升级 → 反转高潮 → 金句',
    description: 'Narrative-driven structure built for case studies, commentary, and founder stories.',
    descriptionZh: '适合商业复盘、科技热点评论、人物故事与反常识案例拆解。',
    targetDurationSec: 50,
    pacing: 'dynamic',
    beats: [
      { role: 'hook', label: 'Suspense Hook', maxDurationSec: 4.0, motion: 'zoom-in', transition: 'cut', bgmMood: 'mystery', guidance: 'Start in medias res with an intriguing outcome or anomaly.' },
      { role: 'pain', label: 'Escalating Conflict', maxDurationSec: 8.5, motion: 'pan-left', transition: 'cut', bgmMood: 'tension', guidance: 'Describe what went wrong or why conventional wisdom failed.' },
      { role: 'proof', label: 'Turning Point / Twist', maxDurationSec: 9.0, motion: 'punch-in', transition: 'flash', bgmMood: 'impact', guidance: 'Reveal the unexpected turning point backed by concrete facts.' },
      { role: 'solution', label: 'Underlying Principle', maxDurationSec: 9.5, motion: 'pan-right', transition: 'slide-left', bgmMood: 'rising', guidance: 'Explain the transferable framework viewers can apply.' },
      { role: 'insight', label: 'Memorable Takeaway', maxDurationSec: 6.5, motion: 'zoom-out', transition: 'fade', bgmMood: 'resolve', guidance: 'Distill the lesson into one quotable punchline.' },
      { role: 'cta', label: 'Discussion Prompt', maxDurationSec: 4.0, motion: 'zoom-in', transition: 'fade', bgmMood: 'resolve', guidance: 'Ask a relatable question to spark comments.' }
    ]
  },
  'product-launch': {
    id: 'product-launch',
    category: 'launch',
    badge: '发版神器',
    name: 'Open Source / Product Launch Teaser',
    nameZh: '开源项目 / 新品发布 60 秒炸场宣发',
    description: 'Designed for GitHub repos, Indie SaaS launches, and Product Hunt demo reels.',
    descriptionZh: '专为开源项目推广、独立开发新品冷启动与 Demo 演示打造。',
    targetDurationSec: 44,
    pacing: 'fast',
    beats: [
      { role: 'hook', label: 'Hero Result First', maxDurationSec: 3.5, motion: 'punch-in', transition: 'flash', bgmMood: 'impact', guidance: 'Show the jaw-dropping end result immediately.' },
      { role: 'pain', label: 'Old Way vs New Way', maxDurationSec: 6.5, motion: 'pan-left', transition: 'cut', bgmMood: 'tension', guidance: 'Contrast legacy slow workflows with the new paradigm.' },
      { role: 'solution', label: 'Feature Spotlight #1', maxDurationSec: 7.5, motion: 'zoom-in', transition: 'slide-left', bgmMood: 'rising', guidance: 'Highlight the #1 killer workflow feature.' },
      { role: 'proof', label: 'Feature Spotlight #2 + Benchmark', maxDurationSec: 8.5, motion: 'pan-right', transition: 'cut', bgmMood: 'upbeat', guidance: 'Back it up with concrete speed/cost numbers.' },
      { role: 'insight', label: 'Zero-Friction Adoption', maxDurationSec: 6.0, motion: 'zoom-out', transition: 'fade', bgmMood: 'upbeat', guidance: 'Emphasize free, open-source, or one-command installation.' },
      { role: 'cta', label: 'GitHub Star CTA', maxDurationSec: 4.0, motion: 'punch-in', transition: 'fade', bgmMood: 'resolve', guidance: 'Invite viewers to try it and star on GitHub.' }
    ]
  },
  'podcast-clip': {
    id: 'podcast-clip',
    category: 'podcast',
    badge: '切片专用',
    name: 'Podcast / Interview Viral Clip',
    nameZh: '播客 / 访谈 / 演讲高能切片',
    description: 'Extracts the sharpest soundbite first, then unfolds context from SRT transcripts.',
    descriptionZh: '配合 SRT 字幕精准提取最具传播力的金句与观点切片。',
    targetDurationSec: 42,
    pacing: 'dynamic',
    beats: [
      { role: 'hook', label: 'Peak Soundbite Cold-Open', maxDurationSec: 4.0, motion: 'punch-in', transition: 'cut', bgmMood: 'impact', guidance: 'Lead with the single sharpest quote from the transcript.' },
      { role: 'insight', label: 'Context Setup', maxDurationSec: 7.5, motion: 'zoom-in', transition: 'cut', bgmMood: 'mystery', guidance: 'Give just enough context so cold viewers follow effortlessly.' },
      { role: 'proof', label: 'Core Argument & Evidence', maxDurationSec: 9.5, motion: 'pan-left', transition: 'cut', bgmMood: 'rising', guidance: 'Deliver the substantive argument with keyword highlights.' },
      { role: 'solution', label: 'Actionable Shift', maxDurationSec: 8.0, motion: 'zoom-out', transition: 'fade', bgmMood: 'upbeat', guidance: 'Highlight the practical mental model shift.' },
      { role: 'cta', label: 'Comment Debate Hook', maxDurationSec: 4.0, motion: 'zoom-in', transition: 'fade', bgmMood: 'resolve', guidance: 'Ask viewers whether they agree or disagree.' }
    ]
  },
  'versus-breakdown': {
    id: 'versus-breakdown',
    category: 'launch',
    badge: '测评对比',
    name: 'A vs B Head-to-Head Breakdown',
    nameZh: 'A vs B 硬核实测对比测评',
    description: 'High-comment debate format comparing two tools, approaches, or workflows.',
    descriptionZh: '天然自带评论区讨论度，适合工具横评、路线对比与实测打假。',
    targetDurationSec: 46,
    pacing: 'fast',
    beats: [
      { role: 'hook', label: 'Showdown Hook', maxDurationSec: 3.5, motion: 'punch-in', transition: 'flash', bgmMood: 'impact', guidance: 'Frame a clear head-to-head comparison right away.' },
      { role: 'pain', label: 'Traditional Baseline', maxDurationSec: 7.5, motion: 'pan-left', transition: 'cut', bgmMood: 'tension', guidance: 'Show where the traditional approach bottlenecks.' },
      { role: 'solution', label: 'Challenger Advantage', maxDurationSec: 8.5, motion: 'zoom-in', transition: 'slide-left', bgmMood: 'rising', guidance: 'Demonstrate where the new method wins decisively.' },
      { role: 'proof', label: 'Head-to-Head Metrics', maxDurationSec: 8.5, motion: 'pan-right', transition: 'cut', bgmMood: 'upbeat', guidance: 'Compare speed, cost, and editability side-by-side.' },
      { role: 'insight', label: 'Final Verdict', maxDurationSec: 6.0, motion: 'zoom-out', transition: 'fade', bgmMood: 'resolve', guidance: 'Give a crisp recommendation on who should pick what.' },
      { role: 'cta', label: 'Vote in Comments CTA', maxDurationSec: 3.5, motion: 'punch-in', transition: 'fade', bgmMood: 'resolve', guidance: 'Invite viewers to vote for their pick in comments.' }
    ]
  }
};

/**
 * Resolve a template by id with fallback.
 * @param {string} [id]
 */
export function getTemplate(id = 'hook-pain-solution') {
  return VIRAL_TEMPLATES[id] || VIRAL_TEMPLATES['hook-pain-solution'];
}

/**
 * Resolve an aspect preset by id with fallback.
 * @param {string} [aspect]
 */
export function getAspectPreset(aspect = '9:16') {
  return ASPECT_PRESETS[aspect] || ASPECT_PRESETS['9:16'];
}
