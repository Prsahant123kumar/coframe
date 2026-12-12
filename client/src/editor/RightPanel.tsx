import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { PAGE_SIZE } from './page';
import { useEditorUi } from './useEditorUi';
import { useElements } from './useElements';

function ActionButton({
  label,
  icon: Icon,
  onClick,
  danger = false,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg border border-line bg-bg px-3 py-2 text-sm font-medium transition-colors hover:border-accent ${
        danger ? 'hover:text-danger' : ''
      }`}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}

export function RightPanel() {
  const selectedId = useEditorUi((s) => s.selectedId);
  const select = useEditorUi((s) => s.select);
  const elements = useElements((s) => s.elements);
  const { remove, duplicate, bringForward, sendBackward, bringToFront, sendToBack } = useElements.getState();

  const selected = selectedId ? elements[selectedId] : undefined;
  const layerCount = Object.keys(elements).length;
  // Layer 1 is the back of the stack.
  const layerNumber = selected ? Object.values(elements).filter((e) => e.z < selected.z).length + 1 : 0;

  function onDuplicate() {
    if (!selected) return;
    const id = duplicate(selected.id);
    if (id) select(id);
  }

  function onDelete() {
    if (!selected) return;
    remove(selected.id);
    select(null);
  }

  return (
    <aside className="hidden w-72 shrink-0 border-l border-line bg-surface p-4 lg:block" aria-label="Properties">
      {selected ? (
        <>
          <h2 className="font-display text-lg font-medium">
            {selected.type === 'rect' ? 'Rectangle' : selected.type === 'ellipse' ? 'Circle' : 'Text'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Layer {layerNumber} of {layerCount}
          </p>

          <h3 className="mt-6 text-sm font-medium">Arrange</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ActionButton label="Forward" icon={ArrowUp} onClick={() => bringForward(selected.id)} />
            <ActionButton label="Backward" icon={ArrowDown} onClick={() => sendBackward(selected.id)} />
            <ActionButton label="To front" icon={ArrowUpToLine} onClick={() => bringToFront(selected.id)} />
            <ActionButton label="To back" icon={ArrowDownToLine} onClick={() => sendToBack(selected.id)} />
          </div>

          <h3 className="mt-6 text-sm font-medium">Actions</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ActionButton label="Duplicate" icon={Copy} onClick={onDuplicate} />
            <ActionButton label="Delete" icon={Trash2} onClick={onDelete} danger />
          </div>

          <p className="mt-6 text-xs text-muted">
            Shortcuts: Ctrl+D duplicate, ] forward, [ backward, Delete remove.
          </p>
        </>
      ) : (
        <>
          <h2 className="font-display text-lg font-medium">Page</h2>
          <p className="mt-2 text-sm text-muted">
            {PAGE_SIZE.width} × {PAGE_SIZE.height} px
          </p>
          <p className="mt-6 text-sm text-muted">Select an element to arrange or duplicate it.</p>
        </>
      )}
    </aside>
  );
}