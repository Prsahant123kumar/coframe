import type { InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function Field({ label, id, ...rest }: Props) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={inputId}
        {...rest}
        className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base outline-none transition-colors placeholder:text-muted focus:border-accent"
      />
    </div>
  );
}