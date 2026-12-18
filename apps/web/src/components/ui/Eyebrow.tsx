import type { ReactNode } from 'react';

export type EyebrowTone = 'oxblood' | 'brass' | 'olive';

const TONE_CLASSES: Record<EyebrowTone, string> = {
  oxblood: 'text-oxblood',
  brass: 'text-aged-brass',
  olive: 'text-charcoal-olive/80',
};

export function Eyebrow({
  children,
  tone = 'oxblood',
  className = '',
}: {
  children: ReactNode;
  tone?: EyebrowTone;
  className?: string;
}) {
  return (
    <p
      className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </p>
  );
}
