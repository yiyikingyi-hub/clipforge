// Runs in the Studio page. Never reuse a movie after its source timeline changes.
export function installMp4Controls({ $, state, prepareExport, stopPlayback }) {
  const render = $('movie-render'), cancel = $('movie-cancel'), quality = $('movie-quality');
  const status = $('movie-status'), result = $('movie-result');
  const player = $('movie-player'), link = $('movie-download');
  let enabled = true, renderId, request, objectUrl;

  function update() {
    render.disabled = !enabled || !renderId || !!request;
    quality.disabled = !!request;
    cancel.hidden = !request;
    render.hidden = !!request;
    if (!enabled) status.textContent = '未找到 FFmpeg，请安装后重启 Studio。仍可导出工程和字幕。';
  }

  function invalidate() {
    request?.abort();
    request = null;
    if (objectUrl) {
      player.pause();
      player.removeAttribute('src');
      player.load();
      link.removeAttribute('href');
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
      result.hidden = true;
    }
    status.textContent = '修改后请重新生成视频。';
    update();
  }

  function load(id) {
    renderId = id;
    invalidate();
    const { width, height } = state.timeline.aspect;
    quality.options[0].textContent = '快速 · ' + width / 2 + '×' + height / 2;
    quality.options[1].textContent = '原尺寸 · ' + width + '×' + height;
    if (enabled) status.textContent = '先快速检查字幕和声音，再按原尺寸生成。';
  }

  cancel.addEventListener('click', () => {
    invalidate();
    status.textContent = '已取消生成。';
  });
  player.addEventListener('play', stopPlayback);
  render.addEventListener('click', async () => {
    if (render.disabled) return;
    const mode = quality.value;
    render.disabled = true;
    stopPlayback();
    let current;
    try {
      await prepareExport();
      invalidate();
      current = request = new AbortController();
      update();
      status.textContent = '正在本机生成视频，请保持页面打开…';
      const response = await fetch('/api/mp4', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ renderId, quality: mode }), signal: current.signal
      });
      if (!response.ok) throw new Error((await response.json()).error);
      const blob = await response.blob();
      if (request !== current) return;
      objectUrl = URL.createObjectURL(blob);
      player.src = link.href = objectUrl;
      link.download = 'clipforge-' + mode + '.mp4';
      const label = mode === 'preview' ? '快速预览' : '原尺寸';
      link.textContent = '下载' + label + ' MP4';
      result.hidden = false;
      status.textContent = label + '已生成 · ' + (blob.size / 1048576).toFixed(2) + ' MB · 编辑前请下载';
    } catch (err) {
      if (!current || request === current) status.textContent = err.message;
    } finally {
      if (request === current) request = null;
      update();
    }
  });
  return { load, invalidate, available(value) { enabled = value; update(); } };
}
