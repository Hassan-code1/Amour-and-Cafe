import type { ReactNode } from 'react';

export function PlaceholderNotice({
  label = 'Provisional Content',
  children,
  tone = 'on-light',
  className = '',
}: {
  label?: string;
  children: ReactNode;
  tone?: 'on-light' | 'on-dark';
  className?: string;
}) {
  const isDark = tone === 'on-dark';
  return (
    <aside
      aria-label={label}
      className={`border-l-2 pl-4 py-1 text-xs leading-relaxed ${
        isDark
          ? 'border-aged-brass text-parchment/85'
          : 'border-oxblood text-charcoal-olive/90'
      } ${className}`}
    >
      <span
        className={`mr-2 font-semibold uppercase tracking-[0.14em] ${
          isDark ? 'text-aged-brass' : 'text-oxblood'
        }`}
      >
        [{label}]
      </span>
      {children}
    </aside>
  );
}
