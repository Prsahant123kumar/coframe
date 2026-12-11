import { ArrowLeft, Download, Redo2, Share2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Design } from '../api/documents';
import { useAuth } from '../store/auth';

function IconButton({ label, children }: { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled
      title={`${label} (coming soon)`}
      aria-label={label}
      className="grid size-9 place-items-center rounded-lg text-muted enabled:hover:bg-bg enabled:hover:text-ink disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function TopToolbar({ design }: { design: Design }) {
  const user = useAuth((s) => s.user);

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
      <Link
        to="/"
        aria-label="Back to your designs"
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-bg hover:text-ink"
      >
        <ArrowLeft size={18} />
      </Link>

      <h1 className="max-w-[18rem] truncate font-display text-base font-medium">{design.title}</h1>
      <span className="rounded-md bg-bg px-2 py-0.5 text-xs text-muted">{design.role}</span>

      <div className="ml-4 flex items-center gap-1">
        <IconButton label="Undo"><Undo2 size={18} /></IconButton>
        <IconButton label="Redo"><Redo2 size={18} /></IconButton>
      </div>

      <div className="mx-auto flex items-center gap-1">
        <IconButton label="Zoom out"><ZoomOut size={18} /></IconButton>
        <span className="w-12 text-center text-sm text-muted">100%</span>
        <IconButton label="Zoom in"><ZoomIn size={18} /></IconButton>
      </div>

      <span className="text-sm text-muted">Not saved yet</span>

      <span
        className="grid size-8 place-items-center rounded-full text-sm font-semibold text-white"
        style={{ background: user?.color }}
        title={user?.name}
        aria-label={`You: ${user?.name}`}
      >
        {user?.name.charAt(0).toUpperCase()}
      </span>

      <IconButton label="Download"><Download size={18} /></IconButton>
      <button
        type="button"
        disabled
        title="Share (coming soon)"
        className="flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-accent-ink disabled:opacity-50"
      >
        <Share2 size={16} /> Share
      </button>
    </header>
  );
}