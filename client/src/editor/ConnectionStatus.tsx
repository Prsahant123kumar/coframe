import { useEditorUi } from './useEditorUi';

const STATUS = {
  connecting: { label: 'Connecting...', color: '#f08c00', hint: 'Reaching the editing server.' },
  live: { label: 'Live', color: '#0ca678', hint: 'Connected. Everyone sees changes instantly.' },
  offline: {
    label: 'Offline, reconnecting',
    color: '#c92a2a',
    hint: 'Keep this tab open. Your changes sync when the connection returns.',
  },
  ended: { label: 'Disconnected', color: '#868e96', hint: 'This session has ended.' },
} as const;

// A coloured dot plus words, so the state never depends on colour alone.
export function ConnectionStatus() {
  const status = useEditorUi((s) => s.collabStatus);
  const { label, color, hint } = STATUS[status];
  return (
    <span className="flex items-center gap-2 text-sm text-muted" role="status" title={hint}>
      <span className="size-2 rounded-full" style={{ background: color }} aria-hidden="true" />
      {label}
    </span>
  );
}