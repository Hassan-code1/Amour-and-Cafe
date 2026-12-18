import {
  PROVISIONAL_PUBLIC_SETTINGS,
  type PublicCafeSettingsDto,
} from '@cafe/shared';
import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { fetchPublicSettings } from '../lib/api';
import {
  PublicSettingsContext,
  type PublicSettingsStatus,
} from './public-settings-store';

export function PublicSettingsProvider({
  children,
  initialSettings,
  disableClientFetch = false,
}: {
  children: ReactNode;
  initialSettings?: PublicCafeSettingsDto;
  disableClientFetch?: boolean;
}) {
  const [settings, setSettings] = useState<PublicCafeSettingsDto>(
    initialSettings ?? PROVISIONAL_PUBLIC_SETTINGS,
  );
  const [status, setStatus] = useState<PublicSettingsStatus>(
    initialSettings ? 'ready' : 'loading',
  );
  const [error, setError] = useState<string | null>(null);
  const [hasLiveSettings, setHasLiveSettings] = useState<boolean>(
    Boolean(initialSettings),
  );
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (disableClientFetch) {
      return;
    }

    const controller = new AbortController();

    fetchPublicSettings(controller.signal).then(
      (data) => {
        setSettings(data);
        setStatus('ready');
        setError(null);
        setHasLiveSettings(true);
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load cafe settings.';
        setError(message);
        setStatus((prev) => (initialSettings && prev === 'ready' ? 'ready' : 'error'));
      },
    );

    return () => {
      controller.abort();
    };
  }, [disableClientFetch, initialSettings, refreshCount]);

  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setRefreshCount((count) => count + 1);
  }, []);

  return (
    <PublicSettingsContext.Provider
      value={{
        settings,
        status,
        error,
        hasLiveSettings,
        retry,
      }}
    >
      {children}
    </PublicSettingsContext.Provider>
  );
}
