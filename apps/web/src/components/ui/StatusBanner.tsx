import { Button } from './Button';

export function StatusBanner({
  status,
  error,
  onRetry,
}: {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  onRetry: () => void;
}) {
  if (status === 'ready') {
    return null;
  }

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border-b border-olive-nocturne/15 bg-limestone/50"
      >
        <div className="editorial-container py-2.5 text-xs font-medium text-charcoal-olive">
          Loading latest cafe hours and visit details...
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="border-b border-oxblood/30 bg-oxblood/10"
    >
      <div className="editorial-container flex flex-wrap items-center justify-between gap-3 py-3 text-xs text-oxblood">
        <p className="m-0 font-medium">
          Unable to refresh live cafe settings ({error ?? 'Connection issue'}).
          Showing saved house details.
        </p>
        <Button
          variant="secondary"
          onClick={onRetry}
          className="min-h-[44px] px-4 py-1.5 text-xs"
        >
          Retry
        </Button>
      </div>
    </div>
  );
}
