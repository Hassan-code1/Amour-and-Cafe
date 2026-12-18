export function EditorialRule({
  tone = 'light',
  className = '',
}: {
  tone?: 'light' | 'dark' | 'brass';
  className?: string;
}) {
  const toneClass =
    tone === 'dark'
      ? 'border-parchment/20'
      : tone === 'brass'
        ? 'border-aged-brass/45'
        : 'border-olive-nocturne/15';

  return <hr aria-hidden="true" className={`border-0 border-t ${toneClass} ${className}`} />;
}
