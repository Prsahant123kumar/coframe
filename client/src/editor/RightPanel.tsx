import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { PAGE_SIZE } from './page';
import { useLiveValue } from './useLiveValue';
import { ELEMENT_LABELS } from './elements';
import { useEditorUi } from './useEditorUi';
import { useElements } from './useElements';
import { compareLayers } from './layers';

const MIN_SIZE = 20;
const round = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const inputClass =
  'w-full rounded-md border border-line bg-bg px-2 py-1.5 text-sm outline-none transition-colors focus:border-accent';

// A number box you can type in. It keeps your half-typed text in `draft` and
// only saves when you press Enter or click away. Escape cancels.
function NumberField({
  label,
  value,
  onCommit,
  min = -10000,
  max = 10000,
}: {
  label: string;
  value: number;
  onCommit: (n: number) => void;
  min?: number;
  max?: number;
}) {
  const id = useId();
  const [draft, setDraft] = useState(String(round(value)));
  const [focused, setFocused] = useState(false);
  const cancelled = useRef(false);

  // When the value changes from outside (dragging on the canvas), show it,
  // but never overwrite what the person is typing right now.
  useEffect(() => {
    if (!focused) setDraft(String(round(value)));
  }, [value, focused]);

  function commit() {
    setFocused(false);
    if (cancelled.current) {
      cancelled.current = false;
      setDraft(String(round(value)));
      return;
    }
    const n = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(n)) {
      setDraft(String(round(value)));
      return;
    }
    const next = clamp(n, min, max);
    onCommit(next);
    setDraft(String(round(next)));
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={draft}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
        className={inputClass}
      />
    </div>
  );
}

// A colour swatch (the browser's colour picker) plus a hex box.
function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [pickerValue, setPickerValue] = useLiveValue(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  function commitHex() {
    const hex = '#' + draft.trim().replace(/^#/, '').toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(hex)) {
      onChange(hex);
      setDraft(hex);
    } else {
      setDraft(value);
    }
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={pickerValue}
          onChange={(e) => setPickerValue(e.target.value, onChange)}
          className="size-9 shrink-0 cursor-pointer rounded-md border border-line bg-bg p-0.5"
        />
        <input
          id={id}
          type="text"
          value={draft}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitHex}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className={`${inputClass} font-mono`}
        />
      </div>
    </div>
  );
}
function OpacityField({ value, onChange }: { value: number; onChange: (opacity: number) => void }) {
  const [percent, setPercent] = useLiveValue(Math.round(value * 100));
  return (
    <div>
      <label htmlFor="opacity" className="mb-1 flex justify-between text-xs text-muted">
        <span>Opacity</span>
        <span>{percent}%</span>
      </label>
      <input
        id="opacity"
        type="range"
        min={0}
        max={100}
        value={percent}
        onChange={(e) => setPercent(Number(e.target.value), (v) => onChange(v / 100))}
        className="w-full accent-[var(--accent)]"
      />
    </div>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}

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
  const selectedIds = useEditorUi((s) => s.selectedIds);
  const select = useEditorUi((s) => s.select);
  const setSelection = useEditorUi((s) => s.setSelection);
  const canEdit = useEditorUi((s) => s.canEdit);
  const elements = useElements((s) => s.elements);
  const { update, remove, removeMany, duplicate, duplicateMany, bringForward, sendBackward, bringToFront, sendToBack } =
    useElements.getState();

  // The full property fields only make sense for exactly one element.
  const selected = selectedIds.length === 1 ? elements[selectedIds[0]] : undefined;
  const layerCount = Object.keys(elements).length;
  // Layer 1 is the back of the stack.
  const layerNumber = selected
    ? Object.values(elements).filter((e) => compareLayers(e, selected) < 0).length + 1
    : 0;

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
  function onDuplicateMany() {
    const ids = duplicateMany(selectedIds);
    if (ids.length) setSelection(ids);
  }

  function onDeleteMany() {
    removeMany(selectedIds);
    select(null);
  }

  return (
    <aside
      className="hidden w-72 shrink-0 overflow-y-auto border-l border-line bg-surface p-4 lg:block"
      aria-label="Properties"
    >
      {!canEdit && (
        <p className="mb-4 rounded-lg bg-bg px-3 py-2 text-sm text-muted">
          View only. You cannot change this design.
        </p>
      )}
      <fieldset disabled={!canEdit} className="m-0 min-w-0 border-0 p-0">
      {selectedIds.length > 1 ? (
        <div>
          <h2 className="font-display text-lg font-medium">{selectedIds.length} elements selected</h2>
          <p className="mt-1 text-sm text-muted">
            Drag any of them to move the group. Shift-click to add or remove one.
          </p>
          <Section title="Actions">
            <div className="grid grid-cols-2 gap-2">
              <ActionButton label="Duplicate" icon={Copy} onClick={onDuplicateMany} />
              <ActionButton label="Delete" icon={Trash2} onClick={onDeleteMany} danger />
            </div>
          </Section>
        </div>
      ) : selected ? (
        // key= makes React start fresh fields whenever you select a different element.
        <div key={selected.id}>
          <h2 className="font-display text-lg font-medium">
        {ELEMENT_LABELS[selected.type]}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Layer {layerNumber} of {layerCount}
          </p>

          <Section title="Position and size">
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="X" value={selected.x} onCommit={(x) => update(selected.id, { x })} />
              <NumberField label="Y" value={selected.y} onCommit={(y) => update(selected.id, { y })} />
              <NumberField
                label="Width"
                value={selected.width}
                min={MIN_SIZE}
                onCommit={(width) => update(selected.id, { width })}
              />
              <NumberField
                label="Height"
                value={selected.height}
                min={MIN_SIZE}
                onCommit={(height) => update(selected.id, { height })}
              />
              <NumberField
                label="Rotation (°)"
                value={selected.rotation}
                min={-360}
                max={360}
                onCommit={(rotation) => update(selected.id, { rotation })}
              />
            </div>
          </Section>

          <Section title="Appearance">
            {selected.type !== 'image' && (
              <ColorField
                label={selected.type === 'text' ? 'Text colour' : 'Fill'}
                value={selected.fill}
                onChange={(fill) => update(selected.id, { fill })}
              />
            )}
            <OpacityField value={selected.opacity} onChange={(opacity) => update(selected.id, { opacity })} />
          </Section>

          {selected.type === 'text' && (
            <Section title="Text">
              <div>
                <label htmlFor="text-content" className="mb-1 block text-xs text-muted">
                  Content
                </label>
                <input
                  id="text-content"
                  type="text"
                  value={selected.text}
                  maxLength={200}
                  onChange={(e) => update(selected.id, { text: e.target.value })}
                  className={inputClass}
                />
              </div>
              <NumberField
                label="Font size"
                value={selected.fontSize}
                min={8}
                max={400}
                // Keep the box about as tall as one line of text.
                onCommit={(fontSize) => update(selected.id, { fontSize, height: Math.round(fontSize * 1.2) })}
              />
            </Section>
          )}

          <Section title="Arrange">
            <div className="grid grid-cols-2 gap-2">
              <ActionButton label="Forward" icon={ArrowUp} onClick={() => bringForward(selected.id)} />
              <ActionButton label="Backward" icon={ArrowDown} onClick={() => sendBackward(selected.id)} />
              <ActionButton label="To front" icon={ArrowUpToLine} onClick={() => bringToFront(selected.id)} />
              <ActionButton label="To back" icon={ArrowDownToLine} onClick={() => sendToBack(selected.id)} />
            </div>
          </Section>

          <Section title="Actions">
            <div className="grid grid-cols-2 gap-2">
              <ActionButton label="Duplicate" icon={Copy} onClick={onDuplicate} />
              <ActionButton label="Delete" icon={Trash2} onClick={onDelete} danger />
            </div>
          </Section>

          <p className="mt-6 text-xs text-muted">
            Shortcuts: Ctrl+D duplicate, ] forward, [ backward, Delete remove.
          </p>
        </div>
      ) : (
        <>
          <h2 className="font-display text-lg font-medium">Page</h2>
          <p className="mt-2 text-sm text-muted">
            {PAGE_SIZE.width} × {PAGE_SIZE.height} px
          </p>
          <p className="mt-6 text-sm text-muted">Select an element to edit its position, colour and text.</p>
        </>
      )}
      </fieldset>
    </aside>
  );
}