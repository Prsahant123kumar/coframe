import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { exportDesign, type ExportFormat } from './export';
import { PAGE_SIZE } from './page';

const FORMATS: { id: ExportFormat; label: string }[] = [
  { id: 'png', label: 'PNG' },
  { id: 'jpg', label: 'JPG' },
  { id: 'pdf', label: 'PDF' },
];
const SCALES = [1, 2, 3];

export function ExportMenu({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  // Close the menu when you click elsewhere or press Escape.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function onDownload() {
    setBusy(true);
    setError('');
    try {
      await exportDesign(format, scale, title);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const segment = (active: boolean) =>
    `rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
      active ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg hover:border-accent'
    }`;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Download"
        title="Download"
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-bg hover:text-ink"
      >
        <Download size={18} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Download options"
          className="absolute right-0 top-full z-20 mt-2 w-72 rounded-xl border border-line bg-surface p-4 shadow-lg"
        >
          <h2 className="font-display text-base font-medium">Download</h2>

          <p className="mt-4 text-xs text-muted">File type</p>
          <div className="mt-1.5 flex gap-2">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={format === f.id}
                onClick={() => setFormat(f.id)}
                className={segment(format === f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs text-muted">Size</p>
          <div className="mt-1.5 flex gap-2">
            {SCALES.map((s) => (
              <button key={s} type="button" aria-pressed={scale === s} onClick={() => setScale(s)} className={segment(scale === s)}>
                {s}x
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {PAGE_SIZE.width * scale} × {PAGE_SIZE.height * scale} px
          </p>

          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={onDownload}
            disabled={busy}
            className="mt-4 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-opacity disabled:opacity-60"
          >
            {busy ? 'Preparing...' : `Download ${format.toUpperCase()}`}
          </button>
        </div>
      )}
    </div>
  );
}