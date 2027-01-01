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
    indexMs?: number;
    cacheHits?: number;
    cacheMisses?: number;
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
  options?: { detectSilence?: boolean; concurrency?: number; customTags?: Record<string, string[]> }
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

export function executeFfmpegRender(plan: ReturnType<typeof compileFfmpegPlan>, options?: { signal?: AbortSignal }): Promise<{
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

export interface BeatAnalysis {
  bpm: number;
  beatsMs: number[];
  energyPeakCount?: number;
  mode: 'pcm-onset' | 'grid';
  source?: string | null;
}

export function generateBeatGrid(durationSec: number, bpm?: number): BeatAnalysis;
export function detectBeatsFromPcm(
  pcmBuffer: Buffer,
  options?: { sampleRate?: number; frameMs?: number; minBeatGapMs?: number; sensitivity?: number }
): BeatAnalysis;
export function detectAudioBeats(
  audioPath: string | null,
  options?: { durationSec?: number; fallbackBpm?: number; maxDurationSec?: number }
): Promise<BeatAnalysis>;
export function snapMsToNearestBeat(
  targetMs: number,
  beatsMs: number[],
  maxShiftMs?: number
): { snappedMs: number; beatMatched: boolean; deltaMs: number };

export function detectWhisperEngines(): Promise<{
  local: { available: boolean; preferred: string | null };
  api: { available: boolean; baseUrl: string; model: string };
}>;
export function transcribeToSrt(
  mediaPath: string,
  options?: { outDir?: string; backend?: 'auto' | 'local' | 'api'; language?: string; model?: string }
): Promise<{ transcribed: boolean; backend: string; mediaPath: string; srtPath: string | null; srtContent: string; reason?: string }>;

export function processWorkspaceOnce(folderPath: string, options?: Record<string, unknown>): Promise<Record<string, unknown>>;
export function scanAndProcessWatchDir(watchDir: string, options?: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
export function startWorkspaceWatcher(
  watchDir: string,
  options?: Record<string, unknown>
): Promise<{ watchDir: string; statePath: string; runScanNow: () => Promise<Array<Record<string, unknown>>>; stop: () => void }>;

export interface TimelinePatchOp {
  op: 'trim' | 'split' | 'delete-clip' | 'reorder-clips' | 'swap-asset' | 'update-subtitle' | 'retime-subtitles' | 'set-bgm' | 'set-theme';
  [key: string]: unknown;
}

export interface TimelinePatchResult {
  ok: boolean;
  error?: string;
  code?: string;
  timeline?: TimelineIR & { revision: number };
  receipt: Record<string, unknown>;
  diff?: Record<string, unknown>;
}

export function applyTimelinePatch(
  timeline: TimelineIR,
  request: { expectedRevision?: number; actor?: string; reason?: string; ops: TimelinePatchOp[] }
): TimelinePatchResult;
export function diffTimelines(before: TimelineIR, after: TimelineIR): Record<string, unknown>;
export function resyncProjectExports(projectDir: string, timeline: TimelineIR): Promise<{ outputDir: string; updatedFiles: string[] }>;
export function applyProjectPatch(
  projectDir: string,
  request: { expectedRevision?: number; actor?: string; reason?: string; ops: TimelinePatchOp[] },
  options?: { dryRun?: boolean }
): Promise<TimelinePatchResult & { projectDir: string; dryRun?: boolean; snapshotFile?: string; syncedFiles?: string[] }>;
export function listProjectHistory(projectDir: string): Promise<{ projectDir: string; count: number; entries: Array<Record<string, unknown>> }>;
export function undoProjectPatch(
  projectDir: string,
  steps?: number,
  options?: { dryRun?: boolean }
): Promise<{ ok: boolean; projectDir: string; dryRun?: boolean; currentRevision?: number;
  targetRevision?: number; patchIds?: string[]; code?: string; rolledBackSteps?: number; restoredRevision?: number; timeline?: TimelineIR; syncedFiles?: string[]; error?: string }>;

export interface ClipForgeBlueprint {
  schema: 'clipforge.blueprint/1.0';
  id: string;
  name: string;
  nameZh?: string;
  description: string;
  templateId: string;
  aspect: '9:16' | '16:9' | '1:1';
  subtitleTheme: 'cyber-gold' | 'neon-impact' | 'minimal-clean';
  rhythm: {
    avgClipDurationMs: number;
    hookDurationMs: number;
    minClipDurationMs: number;
    maxClipDurationMs: number;
    beatSync: boolean;
    bpm: number;
  };
  composition: Record<string, unknown>;
  audio: { bgmVolumeDb: number; bgmDucking: boolean };
}

export const BLUEPRINT_SCHEMA_VERSION: 'clipforge.blueprint/1.0';
export const BUILTIN_BLUEPRINTS: Record<string, ClipForgeBlueprint>;
export function extractBlueprintFromTimeline(timeline: TimelineIR, meta?: Record<string, unknown>): ClipForgeBlueprint;
export function extractBlueprintFromVideo(videoPath: string, meta?: Record<string, unknown>): Promise<ClipForgeBlueprint>;
export function extractBlueprint(inputPath: string, meta?: Record<string, unknown>): Promise<ClipForgeBlueprint>;
export function validateBlueprint(bp: unknown): { valid: boolean; errors: string[] };
export function loadBlueprint(idOrPath: string): Promise<ClipForgeBlueprint>;
export function applyBlueprintToOptions(blueprint: ClipForgeBlueprint | null, explicitOptions?: Record<string, unknown>): Record<string, unknown>;
export function applyBlueprintPacingToStoryboard(storyboard: Storyboard, blueprint: ClipForgeBlueprint | null): Storyboard;

export interface QualityInspectionReport {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  passed: boolean;
  metrics: Record<string, unknown> & {
    subtitleReadability: {
      maxCps: number;
      peakCps: number;
      fastSubtitles: Array<{ id: string; startMs: number; cps: number }>;
      invalidSubtitleIds: string[];
    };
  };
  issues: Array<{ severity: 'error' | 'warn' | 'info'; code: string; message: string }>;
  suggestions: string[];
}

export function inspectTimelineQuality(timeline: TimelineIR): QualityInspectionReport;
export function generateContactSheet(
  videoPath: string,
  outputPath: string,
  options?: { columns?: number; rows?: number; tileWidth?: number; durationSec?: number }
): Promise<{ generated: boolean; outputPath?: string; bytes?: number; grid?: string; reason?: string }>;
export function inspectProjectDir(
  projectDir: string,
  options?: { contactSheet?: boolean; writeReport?: boolean }
): Promise<{ projectDir: string; inspectedAt: string; artifacts: Record<string, unknown>; quality: QualityInspectionReport; contactSheet: Record<string, unknown> }>;
