import { PublicCafeSettingsSchema, type PublicCafeSettingsDto } from '@cafe/shared';
import { createContext, useContext } from 'react';

export type PublicSettingsStatus = 'loading' | 'ready' | 'error';

export interface PublicSettingsContextValue {
  settings: PublicCafeSettingsDto;
  status: PublicSettingsStatus;
  error: string | null;
  hasLiveSettings: boolean;
  retry: () => void;
}

export const PublicSettingsContext =
  createContext<PublicSettingsContextValue | null>(null);

export function readInitialPublicSettingsFromDom():
  | PublicCafeSettingsDto
  | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const el = document.getElementById('cafe-initial-settings');
  if (!el?.textContent) {
    return undefined;
  }
  try {
    const raw: unknown = JSON.parse(el.textContent);
    const parsed = PublicCafeSettingsSchema.safeParse(raw);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function usePublicSettings(): PublicSettingsContextValue {
  const ctx = useContext(PublicSettingsContext);
  if (!ctx) {
    throw new Error(
      'usePublicSettings must be used within PublicSettingsProvider',
    );
  }
  return ctx;
}
