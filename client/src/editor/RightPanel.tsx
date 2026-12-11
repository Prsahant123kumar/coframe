import { PAGE_SIZE } from './page';

export function RightPanel() {
  return (
    <aside className="hidden w-72 shrink-0 border-l border-line bg-surface p-4 lg:block" aria-label="Properties">
      <h2 className="font-display text-lg font-medium">Page</h2>
      <p className="mt-2 text-sm text-muted">
        {PAGE_SIZE.width} × {PAGE_SIZE.height} px
      </p>
      <p className="mt-6 text-sm text-muted">Select an element to edit its position, colour and text.</p>
    </aside>
  );
}