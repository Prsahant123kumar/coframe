import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Design } from '../api/documents';

export function timeAgo(iso: string) {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

interface Props {
  design: Design;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function DesignCard({ design, onRename, onDelete }: Props) {
  const [mode, setMode] = useState<'view' | 'rename' | 'confirm'>('view');
  const [title, setTitle] = useState(design.title);
  const canEdit = design.role !== 'viewer';
  const isOwner = design.role === 'owner';

  async function submitRename(e: FormEvent) {
    e.preventDefault();
    const next = title.trim();
    if (next && next !== design.title) await onRename(design.id, next);
    setMode('view');
  }

  return (
    <article className="group overflow-hidden rounded-xl border border-line bg-surface">
      <Link to={`/design/${design.id}`} className="block" aria-label={`Open ${design.title}`}>
        <div className="grid aspect-[16/10] place-items-center border-b border-line bg-bg">
          <div className="h-[62%] w-[46%] rounded-[2px] bg-surface shadow-sm ring-1 ring-line" />
        </div>
      </Link>

      <div className="space-y-1 p-4">
        {mode === 'rename' ? (
          <form onSubmit={submitRename} className="flex gap-2">
            <input
              autoFocus
              aria-label="Design name"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setTitle(design.title), setMode('view'))}
              className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1 text-sm"
            />
            <button type="submit" className="text-sm font-semibold text-accent">Save</button>
          </form>
        ) : (
          <h3 className="truncate font-display text-lg font-medium">{design.title}</h3>
        )}

        <p className="text-sm text-muted">
          Edited {timeAgo(design.updatedAt)}
          {!isOwner && ` · shared with you as ${design.role}`}
        </p>

        {mode === 'confirm' ? (
          <div className="flex items-center gap-3 pt-2 text-sm">
            <span>Delete this design for everyone?</span>
            <button onClick={() => onDelete(design.id)} className="font-semibold text-danger">Delete</button>
            <button onClick={() => setMode('view')} className="text-muted">Keep</button>
          </div>
        ) : (
          mode === 'view' && (canEdit || isOwner) && (
            <div className="flex gap-4 pt-2 text-sm text-muted focus-within:opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
              {canEdit && <button onClick={() => setMode('rename')} className="hover:text-ink">Rename</button>}
              {isOwner && <button onClick={() => setMode('confirm')} className="hover:text-danger">Delete</button>}
            </div>
          )
        )}
      </div>
    </article>
  );
}