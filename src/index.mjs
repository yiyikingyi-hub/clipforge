/**
 * ClipForge — Open-source AI viral short-video engine (v0.5.0).
 * Public programmatic API entry point.
 */

export {
  ingestContent,
  ingestFromSource,
  parseSrtContent,
  coalesceSrtCues,
  parseSrtTimestamp,
  extractTextFromHtml,
  scoreSegment,
  extractKeywords,
  detectLanguage
} from './ingest/content-ingestor.mjs';

export {
  indexMediaDirectory,
  probeBinary,
  readImageDimensions,
  detectSilenceSegments,
  computeActiveSegments,
  extractTagsFromPath
} from './ingest/media-indexer.mjs';

export {
  classifyAssetSubject,
  analyzeMediaSubjects,
  analyzeVideoVisualEvents,
  discoverWorkspace
} from './ingest/subject-analyzer.mjs';

export {
  generateBeatGrid,
  detectBeatsFromPcm,
  detectAudioBeats,
  snapMsToNearestBeat
} from './ingest/beat-detector.mjs';

export {
  detectWhisperEngines,
  buildLocalWhisperArgs,
  transcribeViaApi,
  transcribeToSrt
} from './ingest/whisper-adapter.mjs';

export {
  computeFolderSignature,
  processWorkspaceOnce,
  scanAndProcessWatchDir,
  startWorkspaceWatcher
} from './cli/watcher.mjs';

export {
  VIRAL_TEMPLATES,
  TEMPLATE_CATEGORIES,
  ASPECT_PRESETS,
  getTemplate,
  getAspectPreset
} from './director/templates.mjs';

export {
  resolveAiConfig,
  requestStructuredJson,
  synthesizeVoiceover,
  parseJsonFromModel
} from './director/llm-client.mjs';

export {
  directStoryboard,
  directStoryboardOffline,
  estimateSpokenDuration,
  pickHighlightWords,
  evaluateViralScore,
  generateHookAlternatives,
  buildPublishPack
} from './director/script-director.mjs';

export { matchAssetsToStoryboard } from './editor/matcher.mjs';
export { buildTimeline, chunkNarrationForSubtitles } from './editor/timeline.mjs';
export {
  SUBTITLE_THEMES,
  generateSrt,
  generateAss,
  formatSrtTime,
  formatAssTime,
  stylizeAssLine
} from './editor/subtitle-engine.mjs';

export {
  compileFfmpegPlan,
  executeFfmpegRender,
  escapeFfmpegFilterPath
} from './exporter/ffmpeg-compiler.mjs';

export { buildCapCutDraft, writeCapCutDraft } from './exporter/capcut-exporter.mjs';
export { buildFcpxml, buildPremiereXml, writeNleProjectFiles } from './exporter/fcpxml-exporter.mjs';
export {
  detectInstalledNles,
  syncDraftToLocalApp,
  resolveCustomArgs,
  invokeExternalNle
} from './exporter/nle-bridge.mjs';

export {
  applyTimelinePatch,
  diffTimelines,
  resyncProjectExports,
  applyProjectPatch,
  listProjectHistory,
  undoProjectPatch
} from './editor/patcher.mjs';

export {
  BLUEPRINT_SCHEMA_VERSION,
  BUILTIN_BLUEPRINTS,
  extractBlueprintFromTimeline,
  extractBlueprintFromVideo,
  extractBlueprint,
  validateBlueprint,
  loadBlueprint,
  applyBlueprintToOptions,
  applyBlueprintPacingToStoryboard
} from './blueprint/blueprint.mjs';

export {
  inspectTimelineQuality,
  generateContactSheet,
  inspectProjectDir
} from './inspect/inspector.mjs';

export { createStudioServer, writeProjectBundle } from './studio/server.mjs';
