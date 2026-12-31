import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { generateAss } from '../editor/subtitle-engine.mjs';
import { compileFfmpegPlan, executeFfmpegRender } from '../exporter/ffmpeg-compiler.mjs';

export function createMp4Renderer() {
  // Keep only recent server-built timelines. The client never chooses an output path.
  const timelines = new Map();
  let busy = false;

  function remember(timeline) {
    const id = randomUUID();
    timelines.set(id, timeline);
    if (timelines.size > 12) timelines.delete(timelines.keys().next().value);
    return id;
  }

  async function serve({ renderId, quality = 'preview' }, res) {
    const timeline = timelines.get(renderId);
    if (!timeline) return { status: 410, error: '时间轴已过期，请重建时间轴后重试。' };
    if (!['preview', 'full'].includes(quality) || !timeline.tracks.video.length) {
      return { status: 400, error: '请检查画质选项和视频轨道。' };
    }
    const inputs = Object.values(timeline.tracks).flatMap((track) =>
      track.flatMap((clip) => [clip.assetPath, clip.audioPath].filter(Boolean))
    );
    if (inputs.some((file) => typeof file !== 'string' || !path.isAbsolute(file) || /^[\\/]{2}/.test(file))) {
      return { status: 400, error: '请使用本机素材目录中的文件。' };
    }
    if (busy) return { status: 409, error: '正在生成另一条视频，请稍后重试。' };
    busy = true;
    const controller = new AbortController();
    const abort = () => controller.abort();
    res.once('close', abort);
    let dir;
    try {
      dir = await fs.mkdtemp(path.join(tmpdir(), 'clipforge-mp4-'));
      const assPath = path.join(dir, 'captions.ass');
      const outputPath = path.join(dir, 'output.mp4');
      // Preserve the original ASS coordinate space, including margins and font sizes.
      await fs.writeFile(assPath, generateAss(timeline), 'utf8');
      const preview = quality === 'preview';
      const { width, height } = timeline.aspect;
      const aspect = preview ? { ...timeline.aspect, width: width / 2, height: height / 2 } : timeline.aspect;
      const plan = compileFfmpegPlan({ ...timeline, aspect }, {
        outputPath, assPath, preset: preview ? 'ultrafast' : 'veryfast', crf: preview ? 28 : 20
      });
      const result = await executeFfmpegRender(plan, { signal: controller.signal });
      if (!result.rendered) return { status: 503, error: '未找到 FFmpeg，请安装后重启 Studio，或导出工程。' };
      const { size } = await fs.stat(outputPath);
      res.writeHead(200, {
        'Content-Type': 'video/mp4', 'Content-Length': size, 'Cache-Control': 'no-store',
        'Content-Disposition': 'inline; filename="clipforge-' + quality + '.mp4"'
      });
      await pipeline(createReadStream(outputPath), res);
    } catch (err) {
      if (controller.signal.aborted || res.headersSent) return;
      if (err.code === 'ENOSPC') return { status: 507, error: '磁盘空间不足，请清理临时文件后重试。' };
      if (err.killed) return { status: 504, error: '渲染超过 5 分钟，请使用快速预览或导出工程。' };
      return { status: 500, error: '渲染失败，请检查素材路径和 FFmpeg 的 libass、libx264 支持。' };
    } finally {
      res.off('close', abort);
      busy = false;
      if (dir) await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
    }
  }
  return { remember, serve };
}
