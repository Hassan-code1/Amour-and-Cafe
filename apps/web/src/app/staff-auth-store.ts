import type { StaffProfileDto } from '@cafe/shared';
import { createContext, useContext } from 'react';

export type StaffAuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'authenticated'
  | 'unauthorized';

export interface StaffAuthContextValue {
  status: StaffAuthStatus;
  profile: StaffProfileDto | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<StaffProfileDto>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const StaffAuthContext = createContext<StaffAuthContextValue | null>(
  null,
);

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error('useStaffAuth must be used inside StaffAuthProvider');
  }
  return ctx;
}
