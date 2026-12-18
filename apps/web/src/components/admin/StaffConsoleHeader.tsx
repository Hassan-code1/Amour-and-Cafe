import type { StaffProfileDto } from '@cafe/shared';
import { Link } from 'react-router-dom';

export interface StaffConsoleHeaderProps {
  profile: StaffProfileDto;
  activeSection: 'dashboard' | 'operations';
  onSignOut: () => void;
  realtimeConnected?: boolean;
}

export function StaffConsoleHeader({
  profile,
  activeSection,
  onSignOut,
  realtimeConnected,
}: StaffConsoleHeaderProps) {
  return (
    <header
      data-surface="dark"
      className="border-b border-aged-brass/30 bg-olive-nocturne text-parchment"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-8 lg:px-12">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-aged-brass">
              Amour Café · {profile.role === 'admin' ? 'Owner Console' : 'Floor Operations'}
            </p>
            <h1 className="m-0 font-display text-2xl font-medium tracking-tight text-parchment">
              {activeSection === 'dashboard'
                ? 'Website Analytics & Manager Access'
                : 'Live Operations & Menu Console'}
            </h1>
          </div>

          {realtimeConnected !== undefined && (
            <span
              className={`inline-flex min-h-[32px] items-center gap-2 rounded-[6px] border px-2.5 py-1 text-xs font-medium ${
                realtimeConnected
                  ? 'border-aged-brass/60 bg-aged-brass/15 text-parchment'
                  : 'border-parchment/25 bg-parchment/5 text-parchment/75'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-[2px] ${
                  realtimeConnected ? 'bg-aged-brass' : 'bg-parchment/45'
                }`}
              />
              {realtimeConnected ? 'Realtime Sync Active' : 'Sync Standby'}
            </span>
          )}
        </div>

        <nav
          aria-label="Staff navigation"
          className="flex flex-wrap items-center gap-2.5"
        >
          <div className="mr-2 hidden text-right text-xs sm:block">
            <p className="m-0 font-semibold text-parchment">{profile.fullName}</p>
            <p className="m-0 text-parchment/70">{profile.email}</p>
          </div>

          {profile.role === 'admin' && (
            <Link
              to="/admin/dashboard"
              className={`inline-flex min-h-[44px] items-center rounded-[6px] border px-4 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                activeSection === 'dashboard'
                  ? 'border-aged-brass bg-aged-brass text-olive-nocturne'
                  : 'border-parchment/25 bg-transparent text-parchment hover:border-aged-brass hover:text-aged-brass'
              }`}
            >
              Analytics
            </Link>
          )}

          <Link
            to="/admin/operations"
            className={`inline-flex min-h-[44px] items-center rounded-[6px] border px-4 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
              activeSection === 'operations'
                ? 'border-aged-brass bg-aged-brass text-olive-nocturne'
                : 'border-parchment/25 bg-transparent text-parchment hover:border-aged-brass hover:text-aged-brass'
            }`}
          >
            Operations
          </Link>

          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-parchment/25 px-3.5 text-xs font-medium text-parchment/85 transition-colors hover:border-parchment hover:text-parchment"
          >
            Public Site
          </Link>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[6px] border border-oxblood bg-oxblood px-4 text-xs font-semibold uppercase tracking-[0.12em] text-parchment transition-opacity hover:opacity-90"
          >
            Sign Out
          </button>
        </nav>
      </div>
    </header>
  );
}
