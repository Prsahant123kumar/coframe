import type { ReactNode } from 'react';
import { CursorArt } from './CursorArt';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="hidden flex-col justify-between bg-[#e9edf3] p-12 text-[#15181e] lg:flex dark:bg-[#10141b] dark:text-[#e8ebf0]">
        <span className="font-display text-2xl font-bold">Coframe</span>
        <div className="space-y-8">
          <CursorArt />
          <p className="mx-auto max-w-sm text-center font-display text-xl font-medium">
            Everyone on the same canvas, at the same time.
          </p>
        </div>
        <span className="text-sm text-[#5b6471]">Design together without waiting for a turn.</span>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <span className="mb-10 block font-display text-2xl font-bold lg:hidden">Coframe</span>
          <h1 className="font-display text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}