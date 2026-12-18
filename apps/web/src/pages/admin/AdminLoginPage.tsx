import { useEffect, useState, type SyntheticEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../../app/staff-auth-store';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { status, profile, error: authContextError, signIn } = useStaffAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Staff Sign-In — Amour Café';
  }, []);

  if (status === 'authenticated' && profile) {
    return (
      <Navigate
        to={profile.role === 'admin' ? '/admin/dashboard' : '/admin/operations'}
        replace
      />
    );
  }

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setFormError(null);
    if (!email.trim() || !password) {
      setFormError('Please enter your staff email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const signedInProfile = await signIn(email, password);
      void navigate(
        signedInProfile.role === 'admin'
          ? '/admin/dashboard'
          : '/admin/operations',
        { replace: true },
      );
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please check your credentials.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const visibleError = formError ?? authContextError;

  return (
    <main className="flex min-h-screen items-center justify-center bg-parchment px-4 py-12 text-charcoal-olive">
      <div className="w-full max-w-md overflow-hidden rounded-[6px] border border-olive-nocturne/25 bg-parchment shadow-sm">
        <div
          data-surface="dark"
          className="border-b border-aged-brass/40 bg-olive-nocturne px-6 py-6 text-parchment"
        >
          <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-aged-brass">
            Amour Café · Ranpur, Kota
          </p>
          <h1 className="mt-2 mb-0 font-display text-3xl font-medium tracking-tight text-parchment">
            Staff &amp; Owner Access
          </h1>
          <p className="mt-1.5 mb-0 text-xs leading-relaxed text-parchment/80">
            Authorized café personnel only. Sign in with your assigned Supabase
            staff credentials.
          </p>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          noValidate
          className="space-y-5 p-6"
        >
          {visibleError && (
            <div
              role="alert"
              className="rounded-[6px] border border-oxblood/45 bg-oxblood/10 px-4 py-3 text-xs font-medium text-oxblood"
            >
              {visibleError}
            </div>
          )}

          <div>
            <label
              htmlFor="staff-login-email"
              className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
            >
              Email Address
            </label>
            <input
              id="staff-login-email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
              placeholder="name@amourandcafe.in"
              className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="staff-login-password"
              className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
            >
              Password
            </label>
            <input
              id="staff-login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
              placeholder="Enter password"
              className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || status === 'loading'}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[6px] border border-olive-nocturne bg-olive-nocturne px-5 py-2.5 text-sm font-semibold text-parchment transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing In...' : 'Sign In to Console'}
          </button>
        </form>
      </div>
    </main>
  );
}
