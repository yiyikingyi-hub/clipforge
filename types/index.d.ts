export interface SegmentScore {
  hookScore: number;
  densityScore: number;
  roleHint: 'hook' | 'pain' | 'solution' | 'proof' | 'insight';
  claimType: 'hook' | 'contrast' | 'pain' | 'step' | 'stat' | 'insight';
  metrics: string[];
  signals: {
    hookHits: number;
    painHits: number;
    actionHits: number;
    hasContrast: boolean;
    hasQuestion: boolean;
  };
}

export interface ContentSegment extends SegmentScore {
  id: string;
  text: string;
  section: string;
  startSec?: number;
  endSec?: number;
}

export interface ContentBrief {
  title: string;
  source: string;
  format: 'markdown' | 'text' | 'srt' | 'html';
  language: 'zh' | 'en';
  headings: string[];
  keywords: string[];
  factAnchors: string[];
  segments: ContentSegment[];
  topHooks: ContentSegment[];
  stats: {
    totalCharacters: number;
    segmentCount: number;
    avgHookScore: number;
    avgDensityScore: number;
    noiseFilteredCount: number;
    duplicatesRemoved: number;
    hasTimestamps: boolean;
    ingestMs: number;
  };
}

export interface MediaAsset {
  id: string;
  kind: 'video' | 'image' | 'audio';
  role: 'visual' | 'bgm' | 'voiceover';
  path: string;
  relativePath: string;
  filename: string;
  sizeBytes: number;
  duration: number;
  width: number | null;
  height: number | null;
  orientation: 'portrait' | 'landscape' | 'square' | 'unknown';
  fps: number | null;
  codec: string | null;
  hasAudio: boolean;
  probed: boolean;
  activeSegments: Array<{ startSec: number; endSec: number }>;
  tags: string[];
}

export interface MediaIndex {
  rootDir: string;
  ffprobeAvailable: boolean;
  assets: MediaAsset[];
  summary: {
    total: number;
    videos: number;
    images: number;
    audios: number;
  };
}

export interface StoryboardScene {
  id: string;
  index: number;
  role: string;
  beatLabel: string;
  narration: string;
  overlayTitle: string;
  highlightWords: string[];
  visualKeywords: string[];
  visualPrompt: string;
  motion: string;
  transition: string;
  bgmMood: string;
  estimatedDurationSec: number;
  audioPath?: string;
  sourceRef: {
    segmentId: string;
    section: string;
    startSec: number | null;
    endSec: number | null;
  } | null;
}

export interface Storyboard {
  mode: string;
  title: string;
  language: 'zh' | 'en';
  templateId: string;
  templateName: string;
  titles: Record<string, string>;
  totalDurationSec: number;
  viralScore: {
    total: number;
    breakdown: {
      hookDuration: number;
      hookStrength: number;
      pacing: number;
      visualAnchors: number;
    };
    avgShotDurationSec: number;
    suggestions: string[];
  };
  scenes: StoryboardScene[];
  aiFallbackReason?: string;
}

export interface TimelineIR {
  version: string;
  generator: string;
  projectTitle: string;
  language: 'zh' | 'en';
  templateId: string;
  aspect: {
    id: string;
    label: string;
    width: number;
    height: number;
    fps: number;
    subtitleMarginV: number;
    subtitleFontSize: number;
  };
  subtitleTheme: string;
  totalDurationMs: number;
  totalDurationSec: number;
  viralScore: Storyboard['viralScore'];
  titles: Record<string, string>;
  tracks: {
    video: Array<Record<string, unknown>>;
    voice: Array<Record<string, unknown>>;
    bgm: Array<Record<string, unknown>>;
    subtitles: Array<{
      id: string;
      sceneId: string;
      startMs: number;
      endMs: number;
      text: string;
      highlightWords: string[];
    }>;
    overlays: Array<Record<string, unknown>>;
  };
  matchSummary: {
    totalScenes: number;
    matchedMedia: number;
    kineticCards: number;
  };
}

export function ingestContent(
  rawContent: string,
  options?: { source?: string; format?: 'markdown' | 'text' | 'srt' | 'html'; title?: string }
): ContentBrief;

export function ingestFromSource(sourcePathOrUrl: string): Promise<ContentBrief>;

export function indexMediaDirectory(
  assetsDir: string,
  options?: { detectSilence?: boolean; customTags?: Record<string, string[]> }
): Promise<MediaIndex>;

export function directStoryboard(
  brief: ContentBrief,
  options?: { template?: string; ai?: Record<string, string>; forceOffline?: boolean; maxScenes?: number }
): Promise<Storyboard>;

export function directStoryboardOffline(
  brief: ContentBrief,
  options?: { template?: string; maxScenes?: number }
): Storyboard;

export function buildTimeline(
  storyboard: Storyboard,
  mediaIndex?: MediaIndex | null,
  options?: { aspect?: string; subtitleTheme?: string; bgmVolumeDb?: number }
): TimelineIR;

export function generateSrt(timeline: TimelineIR): string;
export function generateAss(timeline: TimelineIR, options?: { theme?: string }): string;

export function compileFfmpegPlan(
  timeline: TimelineIR,
  options: { outputPath: string; assPath?: string; crf?: number; preset?: string }
): {
  args: string[];
  filterComplex: string;
  outputPath: string;
  bashScript: string;
  powershellScript: string;
};

export function executeFfmpegRender(plan: ReturnType<typeof compileFfmpegPlan>): Promise<{
  rendered: boolean;
  outputPath: string;
  reason?: string;
  ffmpegBin?: string;
}>;

export function buildCapCutDraft(timeline: TimelineIR): {
  draftContent: Record<string, unknown>;
  draftMetaInfo: Record<string, unknown>;
};

export function writeCapCutDraft(
  timeline: TimelineIR,
  targetDir: string
): Promise<{ draftDir: string; contentPath: string; metaPath: string; draftId: string }>;

export function writeProjectBundle(params: {
  brief?: ContentBrief;
  storyboard: Storyboard;
  timeline: TimelineIR;
  outDir: string;
}): Promise<{
  outputDir: string;
  mp4Path: string;
  assPath: string;
  srtPath: string;
  capcutDir: string;
  files: string[];
}>;

export function createStudioServer(options?: {
  host?: string;
  port?: number;
  exportBaseDir?: string;
}): Promise<{
  host: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}>;

export interface SubjectProfile {
  hasPerson: boolean;
  shotSize: 'closeup' | 'medium' | 'wide' | 'screen' | 'audio';
  cameraAngle: 'front' | 'side' | 'over-shoulder' | 'top-down' | 'dynamic' | 'none';
  energyLevel: 'high' | 'medium' | 'calm';
  speechRatio: number;
  recommendedRoles: string[];
}

export function classifyAssetSubject(asset: MediaAsset): MediaAsset & { category: string; subjectProfile: SubjectProfile };

export function analyzeMediaSubjects(
  mediaIndex: MediaIndex,
  options?: { deepVideoProbe?: boolean }
): Promise<MediaIndex & { subjectSummary: Record<string, unknown> }>;

export function discoverWorkspace(
  workspaceDir: string,
  options?: { detectSilence?: boolean; deepVideoProbe?: boolean }
): Promise<{
  workspaceDir: string;
  scriptFiles: string[];
  brief: ContentBrief;
  mediaIndex: MediaIndex & { subjectSummary: Record<string, unknown> };
}>;

export function buildFcpxml(timeline: TimelineIR): string;
export function buildPremiereXml(timeline: TimelineIR): string;
export function writeNleProjectFiles(
  timeline: TimelineIR,
  outDir: string
): Promise<{ fcpxmlPath: string; premiereXmlPath: string }>;

export function detectInstalledNles(): Promise<{
  platform: string;
  engines: Record<string, {
    id: string;
    name: string;
    nameZh: string;
    available: boolean;
    executable: string | null;
    draftRoot?: string | null;
    exportFormat: string;
    canAutoExecute: boolean;
  }>;
}>;

export function syncDraftToLocalApp(
  sourceDraftDir: string,
  draftRoot: string,
  projectTitle?: string,
  options?: { dryRun?: boolean }
): Promise<{ synced: boolean; dryRun: boolean; targetDir: string }>;

export function invokeExternalNle(params: {
  engine: 'ffmpeg' | 'jianying' | 'capcut' | 'resolve' | 'premiere' | 'shotcut' | 'custom';
  bundle: Record<string, unknown>;
  projectTitle?: string;
  launch?: boolean;
  dryRun?: boolean;
  customExecutable?: string;
  customArgs?: string[];
}): Promise<Record<string, unknown>>;