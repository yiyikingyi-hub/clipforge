// Runs in the Studio page. Only explicitly saved projects opt into autosave.
export function installDraftControls({ store, state, $, showToast, snapshot, restore }) {
  const picker = $('draft-picker');
  const status = $('draft-status');
  let active = null;
  let timer;
  let dirty = false;
  function refresh(selected = picker.value) {
    picker.replaceChildren(new Option('选择本地草稿', ''));
    for (const draft of store.list()) {
      const date = new Date(draft.savedAt).toLocaleString();
      picker.add(new Option(draft.title + ' · ' + date, draft.id));
    }
    picker.value = selected;
    $('draft-open').disabled = $('draft-delete').disabled = !picker.value;
  }
  function save(copy = false) {
    clearTimeout(timer);
    timer = null;
    if (!state.storyboard) return false;
    try {
      const target = copy || !active ? { id: crypto.randomUUID(), revision: 0 } : active;
      target.revision = store.save(target.id, target.revision, snapshot());
      active = target;
      dirty = false;
      refresh(copy ? target.id : picker.value);
      status.textContent = '已保存 · ' + new Date().toLocaleTimeString();
      return true;
    } catch (err) {
      status.textContent = '保存失败，请另存或检查空间';
      showToast(err.message);
      return false;
    }
  }
  function changed() {
    if (!active) return;
    clearTimeout(timer);
    dirty = true;
    status.textContent = '等待保存…';
    timer = setTimeout(() => save(), 450);
  }
  function detach() {
    clearTimeout(timer);
    timer = null;
    active = null;
    dirty = false;
    status.textContent = '保存后自动更新此草稿';
  }
  function flush() {
    return !dirty || save();
  }
  picker.addEventListener('change', () => {
    $('draft-open').disabled = $('draft-delete').disabled = !picker.value;
  });
  $('draft-save').addEventListener('click', () => save(true));
  $('draft-open').addEventListener('click', async () => {
    if (!flush()) return;
    if ((state.storyboard || $('source-text').value.trim()) &&
        !confirm('打开草稿将替换当前工作区，未保存的内容会丢失。继续吗？')) return;
    try {
      const draft = store.read(picker.value);
      $('draft-open').disabled = true;
      await restore(draft);
      detach();
      active = { id: draft.id, revision: draft.revision };
      status.textContent = '已恢复 · 自动保存已开启';
    } catch (err) {
      showToast('打开失败：' + err.message);
    } finally {
      $('draft-open').disabled = !picker.value;
    }
  });
  $('draft-delete').addEventListener('click', () => {
    if (!picker.value || !confirm('删除所选浏览器草稿？原始素材不受影响。')) return;
    if (picker.value === active?.id) detach();
    store.remove(picker.value);
    refresh('');
  });
  document.addEventListener('input', (event) => {
    if (event.target.matches('#source-text,[data-idx],[data-dur],[data-motion],#speech-rate,#beat-sync,#beat-bpm,#assets-dir')) changed();
  });
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', (event) => {
    if (!flush()) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  window.addEventListener('storage', () => refresh());
  refresh();
  return { changed, detach, flush };
}
