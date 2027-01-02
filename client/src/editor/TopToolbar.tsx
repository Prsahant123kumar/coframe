import { ArrowLeft, Redo2, Share2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { PresenceAvatars } from './PresenceAvatars';
import { Link } from 'react-router-dom';
import { ConnectionStatus } from './ConnectionStatus';
import { TitleField } from './TitleField';
import type { Design } from '../api/documents';
import { useAuth } from '../store/auth';
import { useEditorUi } from './useEditorUi';
import { ExportMenu } from './ExportMenu';
// A button with no onClick is a placeholder for a later step.
function IconButton({ label, children, onClick }: { label: string; children: ReactNode; onClick?: () => void }) {
  const off = !onClick;
  return (
    <button
      type="button"
      disabled={off}
      onClick={onClick}
      title={off ? `${label} (coming soon)` : label}
      aria-label={label}
      className="grid size-9 place-items-center rounded-lg text-muted enabled:hover:bg-bg enabled:hover:text-ink disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function TopToolbar({
  design,
  onRename,
}: {
  design: Design;
  onRename: (title: string) => Promise<void>;
}) {
  const user = useAuth((s) => s.user);
  const zoom = useEditorUi((s) => s.zoom);
  const baseScale = useEditorUi((s) => s.baseScale);
  const zoomBy = useEditorUi((s) => s.zoomBy);
  const resetView = useEditorUi((s) => s.resetView);
  const percent = Math.round(baseScale * zoom * 100);

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
      <Link
        to="/"
        aria-label="Back to your designs"
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-bg hover:text-ink"
      >
        <ArrowLeft size={18} />
      </Link>
      <TitleField title={design.title} canEdit={design.role !== 'viewer'} onRename={onRename} />
      <span className="rounded-md bg-bg px-2 py-0.5 text-xs text-muted">{design.role}</span>
      <div className="ml-4 flex items-center gap-1">
        <IconButton label="Undo"><Undo2 size={18} /></IconButton>
        <IconButton label="Redo"><Redo2 size={18} /></IconButton>
      </div>
      <div className="mx-auto flex items-center gap-1">
        <IconButton label="Zoom out" onClick={() => zoomBy(1 / 1.25)}><ZoomOut size={18} /></IconButton>
        <button
          type="button"
          onClick={resetView}
          title="Fit to screen"
          className="w-14 rounded-md py-1 text-center text-sm text-muted hover:bg-bg hover:text-ink"
        >
          {percent}%
        </button>
        <IconButton label="Zoom in" onClick={() => zoomBy(1.25)}><ZoomIn size={18} /></IconButton>
      </div>
      <ConnectionStatus />
      <PresenceAvatars />
      <span
        className="grid size-8 place-items-center rounded-full text-sm font-semibold text-white"
        style={{ background: user?.color }}
        title={user?.name}
        aria-label={`You: ${user?.name}`}
      >
        {user?.name.charAt(0).toUpperCase()}
      </span>
      <ExportMenu title={design.title} />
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