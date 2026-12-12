import { useEffect, useRef, useState } from 'react';
import { apiError } from '../api/errors';

interface Props {
  title: string;
  canEdit: boolean;
  onRename: (title: string) => Promise<void>;
}

// The design name in the toolbar. Click it to rename (owners and editors only).
export function TitleField({ title, canEdit, onRename }: Props) {
  const [draft, setDraft] = useState(title);
  const [error, setError] = useState('');
  const cancelled = useRef(false);

  // Show the saved title again whenever it changes from outside.
  useEffect(() => {
    setDraft(title);
  }, [title]);

  if (!canEdit) {
    return <h1 className="max-w-[18rem] truncate px-2 font-display text-base font-medium">{title}</h1>;
  }

  async function commit() {
    if (cancelled.current) {
      cancelled.current = false;
      setDraft(title);
      setError('');
      return;
    }
    const next = draft.trim();
    // Blank or unchanged names are ignored, like on the dashboard.
    if (!next || next === title) {
      setDraft(title);
      return;
    }
    setError('');
    setDraft(next);
    try {
      await onRename(next);
    } catch (err) {
      setDraft(title);
      setError(apiError(err));
    }
  }

  return (
    <div className="relative">
      <h1 className="m-0">
        <input
          aria-label="Design name"
          value={draft}
          maxLength={120}
          spellCheck={false}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setDraft(e.target.value);
            setError('');
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              cancelled.current = true;
              e.currentTarget.blur();
            }
          }}
          className="w-64 max-w-[18rem] truncate rounded-md border border-transparent bg-transparent px-2 py-1 font-display text-base font-medium outline-none transition-colors hover:border-line focus:border-accent focus:bg-bg"
        />
      </h1>
      {error && (
        <p role="alert" className="absolute left-2 top-full z-20 mt-1 whitespace-nowrap text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}