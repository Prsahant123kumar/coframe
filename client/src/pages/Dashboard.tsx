import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createDesign, deleteDesign, listDesigns, renameDesign, type Design } from '../api/documents';
import { apiError } from '../api/errors';
import { DesignCard } from '../components/DesignCard';
import { useAuth } from '../store/auth';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    listDesigns().then(setDesigns).catch((e) => setError(apiError(e)));
  }, []);

  async function onCreate() {
    setCreating(true);
    setError('');
    try {
      const design = await createDesign();
      navigate(`/design/${design.id}`);
    } catch (e) {
      setError(apiError(e));
      setCreating(false);
    }
  }

  async function onRename(id: string, title: string) {
    try {
      const updated = await renameDesign(id, title);
      setDesigns((list) => list?.map((d) => (d.id === id ? updated : d)) ?? null);
    } catch (e) {
      setError(apiError(e));
    }
  }

  async function onDelete(id: string) {
    try {
      await deleteDesign(id);
      setDesigns((list) => list?.filter((d) => d.id !== id) ?? null);
    } catch (e) {
      setError(apiError(e));
    }
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <span className="font-display text-xl font-bold">Coframe</span>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-muted sm:block">{user?.name}</span>
            <span
              className="grid size-8 place-items-center rounded-full text-sm font-semibold text-white"
              style={{ background: user?.color }}
              aria-hidden="true"
            >
              {user?.name.charAt(0).toUpperCase()}
            </span>
            <button onClick={() => logout()} className="text-sm text-muted hover:text-ink">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-3xl font-bold">Your designs</h1>
          <button
            onClick={onCreate}
            disabled={creating}
            className="rounded-lg bg-accent px-4 py-2.5 font-semibold text-accent-ink disabled:opacity-60"
          >
            {creating ? 'Creating...' : 'New design'}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-6 text-sm text-danger">
            {error}
          </p>
        )}

        {designs === null && !error && <p className="mt-10 text-muted">Loading your designs...</p>}

        {designs?.length === 0 && (
          <div className="mt-10 rounded-xl border border-dashed border-line p-12 text-center">
            <p className="font-display text-xl font-medium">No designs yet</p>
            <p className="mt-1 text-muted">Create one, then invite someone to edit it with you.</p>
          </div>
        )}

        {designs && designs.length > 0 && (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((d) => (
              <DesignCard key={d.id} design={d} onRename={onRename} onDelete={onDelete} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}