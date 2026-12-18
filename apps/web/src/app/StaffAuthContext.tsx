import type { StaffProfileDto, StaffRole } from '@cafe/shared';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Navigate } from 'react-router-dom';
import { fetchMyStaffProfile } from '../lib/admin-api';
import { getSupabaseBrowserClient } from '../lib/supabase';
import {
  StaffAuthContext,
  useStaffAuth,
  type StaffAuthContextValue,
  type StaffAuthStatus,
} from './staff-auth-store';

export function StaffAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<StaffAuthStatus>(() =>
    getSupabaseBrowserClient() ? 'loading' : 'unauthenticated',
  );
  const [profile, setProfile] = useState<StaffProfileDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSessionProfile = useCallback(async (explicitToken?: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setProfile(null);
      setStatus('unauthenticated');
      return null;
    }

    let token = explicitToken;
    if (!token) {
      const { data } = await supabase.auth.getSession();
      token = data.session?.access_token;
    }

    if (!token) {
      setProfile(null);
      setStatus('unauthenticated');
      setError(null);
      return null;
    }

    try {
      const loaded = await fetchMyStaffProfile(token);
      setProfile(loaded);
      setStatus('authenticated');
      setError(null);
      return loaded;
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to verify staff profile.';
      setProfile(null);
      setError(message);
      setStatus('unauthorized');
      return null;
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return undefined;
    }

    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) {
        return;
      }
      const token = data.session?.access_token;
      if (!token) {
        setProfile(null);
        setStatus('unauthenticated');
        setError(null);
        return;
      }
      void loadSessionProfile(token);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setStatus('unauthenticated');
        setError(null);
        return;
      }
      if (session?.access_token) {
        void loadSessionProfile(session.access_token);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadSessionProfile]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<StaffProfileDto> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        throw new Error(
          'Supabase Auth is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
        );
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (authError || !data.session.access_token) {
        throw new Error(authError?.message ?? 'Invalid email or password.');
      }

      const loadedProfile = await fetchMyStaffProfile(data.session.access_token);
      setProfile(loadedProfile);
      setStatus('authenticated');
      setError(null);
      return loadedProfile;
    },
    [],
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut({ scope: 'local' });
    }
    setProfile(null);
    setStatus('unauthenticated');
    setError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadSessionProfile();
  }, [loadSessionProfile]);

  const value = useMemo<StaffAuthContextValue>(
    () => ({
      status,
      profile,
      error,
      signIn,
      signOut,
      refreshProfile,
    }),
    [status, profile, error, signIn, signOut, refreshProfile],
  );

  return (
    <StaffAuthContext.Provider value={value}>
      {children}
    </StaffAuthContext.Provider>
  );
}

export function RequireStaffRole({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly StaffRole[];
  children: ReactNode;
}) {
  const { status, profile } = useStaffAuth();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-parchment px-4 text-charcoal-olive">
        <div className="rounded-[6px] border border-olive-nocturne/20 bg-limestone/40 px-6 py-5 text-sm font-medium">
          Verifying Amour Café staff credentials...
        </div>
      </div>
    );
  }

  if (status !== 'authenticated' || !profile) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!allowedRoles.includes(profile.role)) {
    return (
      <Navigate
        to={profile.role === 'manager' ? '/admin/operations' : '/admin/dashboard'}
        replace
      />
    );
  }

  return <>{children}</>;
}
