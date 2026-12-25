import { Link } from 'react-router-dom';
import { useEditorUi } from './useEditorUi';

// Shown across the top when the server has ended the session.
export function EndedBanner() {
  const status = useEditorUi((s) => s.collabStatus);
  const message = useEditorUi((s) => s.collabMessage);
  if (status !== 'ended') return null;
  return (
    <div role="alert" className="flex items-center justify-center gap-4 bg-danger px-4 py-2 text-sm font-medium text-accent-ink">
      <span>{message}</span>
      <Link to="/" className="underline underline-offset-4">
        Back to your designs
      </Link>
    </div>
  );
}