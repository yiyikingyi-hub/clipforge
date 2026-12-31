// Embedded in Studio. Keep history as inverse operations so undo preserves later text edits.
export function createSceneEditor(commit, limit = 30) {
  const past = [], future = [];
  let busy = false;

  async function apply(board, operation) {
    if (busy) return null;
    const undo = operation.type === 'undo', redo = operation.type === 'redo';
    const source = undo ? past : redo ? future : null;
    const action = source ? source.at(-1) : operation;
    if (!action) return null;
    const next = structuredClone(board);
    const scenes = next.scenes;
    const { type, index, to } = action;
    if (!Number.isInteger(index) || index < 0 || index >= scenes.length + Number(type === 'insert')) return null;
    let inverse, focus = index;
    switch (type) {
      case 'move': {
        if (!Number.isInteger(to) || to < 0 || to >= scenes.length || to === index) return null;
        const [moved] = scenes.splice(index, 1);
        scenes.splice(to, 0, moved);
        inverse = { type, index: to, to: index };
        focus = to;
        break;
      }
      case 'duplicate':
        focus = index + 1;
        scenes.splice(focus, 0, structuredClone(scenes[index]));
        inverse = { type: 'remove', index: focus };
        break;
      case 'insert':
        scenes.splice(index, 0, structuredClone(action.scene));
        inverse = { type: 'remove', index };
        break;
      case 'remove': {
        if (scenes.length === 1) throw new Error('至少保留 1 个镜头');
        const [scene] = scenes.splice(index, 1);
        inverse = { type: 'insert', index, scene };
        focus = Math.min(index, scenes.length - 1);
        break;
      }
      default: return null;
    }
    scenes.forEach((scene, i) => {
      scene.index = i + 1;
      scene.id = 'scene-' + scene.index;
    });
    busy = true;
    try {
      await commit(next);
      // Never consume an undo step on a failed rebuild.
      if (source) source.pop();
      else future.length = 0;
      const destination = undo ? future : past;
      destination.push(inverse);
      if (destination.length > limit) destination.shift();
      return focus;
    } finally {
      busy = false;
    }
  }

  return {
    apply,
    reset() { past.length = future.length = 0; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; }
  };
}

// A drop targets a gap in the original list. Removing the dragged shot shifts later gaps.
export function dropPosition(from, target, after) {
  const gap = target + Number(after);
  return gap > from ? gap - 1 : gap;
}
