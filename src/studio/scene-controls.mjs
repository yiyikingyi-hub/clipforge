// Runs in the Studio page. The storyboard, voice and captions move as one unit.
export function installSceneControls({ $, state, snapshot, rebuild, select, showToast, createEditor, dropPosition }) {
  const editor = createEditor(rebuild);
  const undo = $('shot-undo'), redo = $('shot-redo');
  let dragged = null, busy = false;

  function update() {
    undo.disabled = busy || !editor.canUndo;
    redo.disabled = busy || !editor.canRedo;
  }

  async function edit(operation) {
    if (!state.storyboard || busy) return;
    busy = true;
    update();
    const workspace = document.querySelector('main');
    workspace.inert = true;
    let focus;
    try {
      focus = await editor.apply(snapshot(), operation);
    } catch (err) {
      showToast('镜头操作失败：' + err.message);
    } finally {
      workspace.inert = false;
      busy = false;
      update();
    }
    if (focus != null) {
      select(focus);
      document.querySelectorAll('[data-shot]')[focus]?.focus({ preventScroll: true });
    }
  }

  const timeline = $('timeline-box');
  function clearMarker() {
    timeline.querySelectorAll('.drop-before,.drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));
  }
  function resetDrag() {
    dragged = null;
    clearMarker();
    timeline.querySelector('.dragging')?.classList.remove('dragging');
  }
  function attach(button, index) {
    button.draggable = true;
    button.setAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight');
    button.addEventListener('keydown', (event) => {
      if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      edit({ type: 'move', index, to: index + (event.key === 'ArrowLeft' ? -1 : 1) });
    });
    button.addEventListener('dragstart', (event) => {
      dragged = index;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-clipforge-shot', String(index));
      button.classList.add('dragging');
    });
    const after = (event) => {
      const rect = button.getBoundingClientRect();
      return event.clientX >= rect.left + rect.width / 2;
    };
    button.addEventListener('dragover', (event) => {
      if (dragged === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      clearMarker();
      button.classList.add(after(event) ? 'drop-after' : 'drop-before');
    });
    button.addEventListener('dragleave', clearMarker);
    button.addEventListener('dragend', resetDrag);
    button.addEventListener('drop', (event) => {
      if (dragged === null) return;
      event.preventDefault();
      const from = dragged;
      const to = dropPosition(from, index, after(event));
      resetDrag();
      if (from !== to) edit({ type: 'move', index: from, to });
    });
  }
  undo.addEventListener('click', () => edit({ type: 'undo' }));
  redo.addEventListener('click', () => edit({ type: 'redo' }));
  $('shot-copy').addEventListener('click', () => edit({ type: 'duplicate', index: Number($('tl-edit').dataset.index) }));
  $('scenes-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-move-up],[data-move-dn],[data-del]');
    if (!button) return;
    const { moveUp, moveDn, del } = button.dataset;
    const index = Number(moveUp ?? moveDn ?? del);
    if (del !== undefined) edit({ type: 'remove', index });
    else edit({ type: 'move', index, to: index + (moveUp !== undefined ? -1 : 1) });
  });
  return { attach, edit, reset() { resetDrag(); editor.reset(); update(); } };
}
