import { Circle, Square, Type, type LucideIcon } from 'lucide-react';
import type { ElementType } from './elements';
import type { SidebarTab } from './useEditorUi';
import { useElements } from './useElements';
import { UploadPanel } from './UploadPanel';
function AddButton({ label, icon: Icon, type }: { label: string; icon: LucideIcon; type: ElementType }) {
  const add = useElements((s) => s.add);
  return (
    <button
      type="button"
      onClick={() => add(type)}
      className="flex flex-col items-center gap-2 rounded-lg border border-line bg-bg px-2 py-4 text-sm font-medium transition-colors hover:border-accent"
    >
      <Icon size={28} />
      {label}
    </button>
  );
}

export function SidebarPanel({ tab }: { tab: SidebarTab }) {
  if (tab === 'shapes') {
    return (
      <div className="mt-4 grid grid-cols-2 gap-3">
        <AddButton label="Rectangle" icon={Square} type="rect" />
        <AddButton label="Circle" icon={Circle} type="ellipse" />
      </div>
    );
  }

  if (tab === 'text') {
    return (
      <div className="mt-4 grid gap-3">
        <AddButton label="Add a heading" icon={Type} type="text" />
      </div>
    );
  }
  if (tab === 'uploads') {
    return <UploadPanel />;
  }
  return <p className="mt-2 text-sm text-muted">Coming in a later step.</p>;
  
}