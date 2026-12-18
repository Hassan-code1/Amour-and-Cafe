export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'secondary-on-dark'
  | 'on-dark'
  | 'editorial';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-oxblood text-parchment border border-oxblood hover:bg-oxblood/90',
  secondary:
    'bg-transparent text-olive-nocturne border border-olive-nocturne/35 hover:border-olive-nocturne hover:bg-limestone/45',
  'secondary-on-dark':
    'bg-transparent text-parchment border border-aged-brass/70 hover:border-aged-brass hover:bg-parchment/10',
  'on-dark':
    'bg-parchment text-olive-nocturne border border-parchment hover:bg-limestone',
  editorial:
    'bg-transparent text-olive-nocturne border-b border-oxblood/50 px-0 hover:border-oxblood rounded-none',
};

const BASE_CLASSES =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[2px] px-6 py-2.5 text-sm font-semibold tracking-[0.04em] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55';

export function getButtonClasses(
  variant: ButtonVariant = 'primary',
  className: string = '',
): string {
  const base =
    variant === 'editorial'
      ? 'inline-flex min-h-[44px] items-center gap-2 border-b border-oxblood/55 py-2 text-sm font-semibold tracking-[0.03em] text-olive-nocturne transition-colors duration-150 hover:border-oxblood hover:text-oxblood'
      : `${BASE_CLASSES} ${VARIANT_CLASSES[variant]}`;
  return className ? `${base} ${className}` : base;
}
