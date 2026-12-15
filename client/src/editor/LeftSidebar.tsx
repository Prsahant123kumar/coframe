import { SidebarPanel } from './SidebarPanel';
import {
    ImageIcon,
    LayoutTemplate,
    PaintBucket,
    Shapes,
    Square,
    Type,
    Upload,
    type LucideIcon,
} from 'lucide-react';
import { useEditorUi, type SidebarTab } from './useEditorUi';

const TABS: { id: SidebarTab; label: string; icon: LucideIcon }[] = [
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'elements', label: 'Elements', icon: Shapes },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'uploads', label: 'Uploads', icon: Upload },
    { id: 'images', label: 'Images', icon: ImageIcon },
    { id: 'shapes', label: 'Shapes', icon: Square },
    { id: 'backgrounds', label: 'Backgrounds', icon: PaintBucket },
];

export function LeftSidebar() {
    const { activeTab, setActiveTab, canEdit } = useEditorUi();
    const active = TABS.find((t) => t.id === activeTab)!;

    return (
        <aside className="flex shrink-0 border-r border-line bg-surface">
            <nav aria-label="Editor tools" className="flex w-[76px] flex-col gap-1 border-r border-line p-2">
                {TABS.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        aria-pressed={id === activeTab}
                        className={`flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] font-medium transition-colors ${id === activeTab ? 'bg-accent text-accent-ink' : 'text-muted hover:bg-bg hover:text-ink'
                            }`}
                    >
                        <Icon size={20} />
                        {label}
                    </button>
                ))}
            </nav>

            <section className="hidden w-64 p-4 md:block" aria-label={active.label}>
                <h2 className="font-display text-lg font-medium">{active.label}</h2>
                {canEdit ? (
          <SidebarPanel tab={activeTab} />
        ) : (
          <p className="mt-2 text-sm text-muted">View only. You cannot add elements to this design.</p>
        )}
            </section>
        </aside>
    );
}