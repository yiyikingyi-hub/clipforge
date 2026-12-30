// Shipped inline by renderStudioHtml. Keep this function independent of Node APIs.
export function createDraftStore(storage) {
  const prefix = 'clipforge:studio:v1:';
  function read(id) {
    const item = JSON.parse(storage.getItem(prefix + id));
    if (item?.version !== 1 || item.id !== id || !Array.isArray(item.storyboard?.scenes) ||
        !item.storyboard.scenes.length || !item.brief || typeof item.source !== 'string') {
      throw new Error('草稿格式无效或已删除');
    }
    return item;
  }
  function list() {
    const drafts = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const { id, title, savedAt } = read(key.slice(prefix.length));
        drafts.push({ id, title, savedAt });
      } catch { /* A broken record must not block other drafts. */ }
    }
    return drafts.sort((a, b) => b.savedAt - a.savedAt);
  }
  function save(id, revision, data) {
    const key = prefix + id;
    if (revision && read(id).revision !== revision) throw new Error('其他窗口已修改，请另存副本');
    if (!revision && storage.getItem(key) !== null) throw new Error('草稿已存在');
    const item = { ...data, id, version: 1, savedAt: Date.now(), revision: revision + 1 };
    storage.setItem(key, JSON.stringify(item));
    return item.revision;
  }
  return { list, read, save, remove: (id) => storage.removeItem(prefix + id) };
}
