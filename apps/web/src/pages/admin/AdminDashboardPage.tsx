import {
  CreateManagerRequestSchema,
  type AdminAnalyticsDataDto,
  type AnalyticsTimeframe,
  type StaffOrderStatus,
  type StaffProfileDto,
} from '@cafe/shared';
import {
  useEffect,
  useMemo,
  useState,
  type SyntheticEvent,
} from 'react';
import { useStaffAuth } from '../../app/staff-auth-store';
import { StaffConsoleHeader } from '../../components/admin/StaffConsoleHeader';
import {
  createManagerAccount,
  fetchAdminAnalytics,
  fetchManagerRoster,
  toggleManagerStatus,
} from '../../lib/admin-api';

const TIMEFRAME_OPTIONS: readonly {
  value: AnalyticsTimeframe;
  label: string;
}[] = [
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: 'all', label: 'All-Time Live' },
];

const ORDER_STATUS_BADGE: Record<StaffOrderStatus, string> = {
  placed: 'border-aged-brass/70 bg-limestone/60 text-olive-nocturne',
  accepted: 'border-olive-nocturne/40 bg-limestone text-olive-nocturne',
  preparing: 'border-olive-nocturne bg-olive-nocturne text-parchment',
  ready: 'border-aged-brass bg-aged-brass text-olive-nocturne',
  completed: 'border-olive-nocturne/25 bg-parchment text-charcoal-olive',
  cancelled: 'border-oxblood/45 bg-oxblood/10 text-oxblood',
};

function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(Math.round(amount))}`;
}

function formatIstDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function AdminDashboardPage() {
  const { profile, signOut } = useStaffAuth();

  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('30d');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerStatus, setLedgerStatus] = useState('');

  const [analytics, setAnalytics] = useState<AdminAnalyticsDataDto | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [managers, setManagers] = useState<StaffProfileDto[]>([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [togglingManagerId, setTogglingManagerId] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [creatingManager, setCreatingManager] = useState(false);
  const [createMessage, setCreateMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    document.title = 'Admin Analytics & Manager Access — Amour Café';
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminAnalytics({
      timeframe,
      search: ledgerSearch,
      status: ledgerStatus,
    }).then(
      (data) => {
        if (!active) return;
        setAnalytics(data);
        setAnalyticsError(null);
        setAnalyticsLoading(false);
      },
      (err: unknown) => {
        if (!active) return;
        setAnalyticsError(
          err instanceof Error ? err.message : 'Unable to load website analytics.',
        );
        setAnalyticsLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [timeframe, ledgerSearch, ledgerStatus]);

  useEffect(() => {
    let active = true;
    fetchManagerRoster().then(
      (list) => {
        if (!active) return;
        setManagers(list);
        setRosterError(null);
        setRosterLoading(false);
      },
      (err: unknown) => {
        if (!active) return;
        setRosterError(
          err instanceof Error ? err.message : 'Unable to load manager roster.',
        );
        setRosterLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const maxItemUnits = useMemo(() => {
    if (!analytics || analytics.itemBreakdown.length === 0) {
      return 1;
    }
    return Math.max(
      1,
      ...analytics.itemBreakdown.map((entry) => entry.unitsSold),
    );
  }, [analytics]);

  const handleCreateManager = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creatingManager) {
      return;
    }

    setCreateMessage(null);
    const parsed = CreateManagerRequestSchema.safeParse({
      fullName,
      email,
      password,
    });

    if (!parsed.success) {
      setCreateMessage({
        type: 'error',
        text:
          parsed.error.issues[0]?.message ??
          'Please check manager account details.',
      });
      return;
    }

    setCreatingManager(true);
    try {
      const created = await createManagerAccount(parsed.data);
      setManagers((prev) => [created, ...prev]);
      setFullName('');
      setEmail('');
      setPassword('');
      setCreateMessage({
        type: 'success',
        text: `Manager account created for ${created.fullName} (${created.email}).`,
      });
    } catch (err: unknown) {
      setCreateMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to create manager account.',
      });
    } finally {
      setCreatingManager(false);
    }
  };

  const handleToggleManager = async (target: StaffProfileDto) => {
    setTogglingManagerId(target.id);
    setRosterError(null);
    try {
      const updated = await toggleManagerStatus(target.id, !target.isActive);
      setManagers((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
    } catch (err: unknown) {
      setRosterError(
        err instanceof Error
          ? err.message
          : 'Unable to update manager access.',
      );
    } finally {
      setTogglingManagerId(null);
    }
  };

  if (!profile) {
    return null;
  }

  return (
    <div className="min-h-screen bg-parchment text-charcoal-olive">
      <StaffConsoleHeader
        profile={profile}
        activeSection="dashboard"
        onSignOut={() => {
          void signOut();
        }}
      />

      <main className="mx-auto max-w-[1440px] space-y-10 px-5 py-8 md:px-8 lg:px-12">
        {/* Timeframe Filter Header */}
        <section
          aria-label="Website Analytics Controls"
          className="flex flex-col gap-4 rounded-[6px] border border-olive-nocturne/20 bg-limestone/40 p-5 md:flex-row md:items-center md:justify-between"
        >
          <div>
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
              Website-Only Performance (Excludes Walk-In Counter)
            </p>
            <h2 className="mt-1 mb-0 font-display text-2xl font-medium text-olive-nocturne">
              Online Orders &amp; Revenue Overview
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Analytics timeframe"
            className="flex flex-wrap gap-2"
          >
            {TIMEFRAME_OPTIONS.map((option) => {
              const active = timeframe === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTimeframe(option.value);
                  }}
                  className={`min-h-[44px] cursor-pointer rounded-[6px] border px-4 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                      : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </section>

        {analyticsError && (
          <div
            role="alert"
            className="rounded-[6px] border border-oxblood/45 bg-oxblood/10 px-4 py-3 text-sm font-medium text-oxblood"
          >
            {analyticsError}
          </div>
        )}

        {/* KPI Cards */}
        <section
          aria-label="Key website performance metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <article className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-5">
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-olive/75">
              Website Orders
            </p>
            <p className="mt-2 mb-0 text-3xl font-bold tabular-nums text-olive-nocturne">
              {analyticsLoading && !analytics
                ? '—'
                : String(analytics?.kpis.ordersReceived ?? 0)}
            </p>
            <p className="mt-1 mb-0 text-xs text-charcoal-olive/75">
              Source: website only
            </p>
          </article>

          <article className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-5">
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-olive/75">
              Online Revenue
            </p>
            <p className="mt-2 mb-0 text-3xl font-bold tabular-nums text-olive-nocturne">
              {analyticsLoading && !analytics
                ? '—'
                : formatInr(analytics?.kpis.onlineRevenueInr ?? 0)}
            </p>
            <p className="mt-1 mb-0 text-xs text-charcoal-olive/75">
              Excludes cancelled orders
            </p>
          </article>

          <article className="rounded-[6px] border border-oxblood/30 bg-oxblood/[0.04] p-5">
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-oxblood">
              Cancelled Orders
            </p>
            <p className="mt-2 mb-0 text-3xl font-bold tabular-nums text-oxblood">
              {analyticsLoading && !analytics
                ? '—'
                : String(analytics?.kpis.cancelledCount ?? 0)}
            </p>
            <p className="mt-1 mb-0 text-xs font-semibold tabular-nums text-oxblood">
              {analytics
                ? `${String(analytics.kpis.cancellationRatePct)}% cancel rate`
                : '0% cancel rate'}
            </p>
          </article>

          <article className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-5">
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-olive/75">
              Avg Order Value
            </p>
            <p className="mt-2 mb-0 text-3xl font-bold tabular-nums text-olive-nocturne">
              {analyticsLoading && !analytics
                ? '—'
                : formatInr(analytics?.kpis.averageOrderValueInr ?? 0)}
            </p>
            <p className="mt-1 mb-0 text-xs text-charcoal-olive/75">
              Per active/completed order
            </p>
          </article>

          <article className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-5">
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-olive/75">
              Table Reservations
            </p>
            <p className="mt-2 mb-0 text-3xl font-bold tabular-nums text-olive-nocturne">
              {analyticsLoading && !analytics
                ? '—'
                : String(analytics?.kpis.reservationsCount ?? 0)}
            </p>
            <p className="mt-1 mb-0 text-xs text-charcoal-olive/75">
              Website bookings in window
            </p>
          </article>
        </section>

        {/* What Customers Ordered Breakdown */}
        <section
          aria-labelledby="ordered-breakdown-heading"
          className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-olive-nocturne/15 pb-4">
            <div>
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
                Item Demand Analysis
              </p>
              <h2
                id="ordered-breakdown-heading"
                className="mt-1 mb-0 font-display text-2xl font-medium text-olive-nocturne"
              >
                What Customers Ordered
              </h2>
            </div>
            <span className="text-xs font-medium tabular-nums text-charcoal-olive/75">
              {analytics
                ? `${String(analytics.itemBreakdown.length)} menu items ordered`
                : ''}
            </span>
          </div>

          {!analytics || analytics.itemBreakdown.length === 0 ? (
            <p className="mt-5 mb-0 text-sm text-charcoal-olive/80">
              No completed or active item orders found for this timeframe.
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-olive-nocturne/20 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/75">
                    <th className="py-2.5 pr-4">Rank &amp; Item</th>
                    <th className="py-2.5 pr-4">Demand Share</th>
                    <th className="py-2.5 pr-4 text-right">Units Sold</th>
                    <th className="py-2.5 pr-4 text-right">Share</th>
                    <th className="py-2.5 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-olive-nocturne/10">
                  {analytics.itemBreakdown.map((item, idx) => {
                    const widthPct = Math.max(
                      4,
                      Math.round((item.unitsSold / maxItemUnits) * 100),
                    );
                    return (
                      <tr key={item.name}>
                        <td className="py-3 pr-4 font-medium text-olive-nocturne">
                          <span className="mr-2 text-xs font-semibold tabular-nums text-aged-brass">
                            #{String(idx + 1)}
                          </span>
                          {item.name}
                        </td>
                        <td className="min-w-[180px] py-3 pr-4">
                          <div className="h-3 w-full overflow-hidden rounded-[6px] bg-limestone/60">
                            <div
                              className="h-full rounded-[6px] border-r-2 border-aged-brass bg-olive-nocturne"
                              style={{ width: `${String(widthPct)}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold tabular-nums text-olive-nocturne">
                          {String(item.unitsSold)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums text-charcoal-olive">
                          {String(item.sharePct)}%
                        </td>
                        <td className="py-3 text-right font-semibold tabular-nums text-olive-nocturne">
                          {formatInr(item.revenueInr)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Website Order Ledger */}
        <section
          aria-labelledby="order-ledger-heading"
          className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-6"
        >
          <div className="flex flex-col gap-4 border-b border-olive-nocturne/15 pb-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
                Audit Trail
              </p>
              <h2
                id="order-ledger-heading"
                className="mt-1 mb-0 font-display text-2xl font-medium text-olive-nocturne"
              >
                Website Order Ledger
              </h2>
            </div>

            <div className="flex flex-wrap gap-3">
              <input
                type="search"
                aria-label="Search website orders"
                value={ledgerSearch}
                onChange={(event) => {
                  setLedgerSearch(event.target.value);
                }}
                placeholder="Search AMR-code, name, or phone"
                className="min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none sm:w-64"
              />
              <select
                aria-label="Filter by order status"
                value={ledgerStatus}
                onChange={(event) => {
                  setLedgerStatus(event.target.value);
                }}
                className="min-h-[44px] rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
              >
                <option value="">All Statuses</option>
                <option value="placed">Placed</option>
                <option value="accepted">Accepted</option>
                <option value="preparing">Preparing</option>
                <option value="ready">Ready</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-olive-nocturne/20 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/75">
                  <th className="py-2.5 pr-4">Code</th>
                  <th className="py-2.5 pr-4">Timestamp (IST)</th>
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Items</th>
                  <th className="py-2.5 pr-4 text-right">Total</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-olive-nocturne/10">
                {!analytics || analytics.orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 text-center text-sm text-charcoal-olive/75"
                    >
                      {analyticsLoading
                        ? 'Loading website order ledger...'
                        : 'No orders match the selected filters.'}
                    </td>
                  </tr>
                ) : (
                  analytics.orders.map((order) => (
                    <tr key={order.id} className="align-top">
                      <td className="py-3 pr-4 font-semibold tabular-nums text-olive-nocturne">
                        {order.trackingCode}
                        <span className="mt-0.5 block text-[11px] font-normal uppercase text-charcoal-olive/70">
                          {order.orderType === 'dine_in'
                            ? `Dine-In${order.tableLabel ? ` · ${order.tableLabel}` : ''}`
                            : 'Pickup'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs tabular-nums text-charcoal-olive">
                        {formatIstDateTime(order.createdAt)}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="block font-medium text-olive-nocturne">
                          {order.customerName}
                        </span>
                        <span className="text-xs tabular-nums text-charcoal-olive/80">
                          {order.customerPhone}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-charcoal-olive">
                        {order.items
                          .map((i) => `${String(i.qty)}× ${i.name}`)
                          .join(', ')}
                        {order.cancelReason && (
                          <span className="mt-1 block font-medium text-oxblood">
                            Reason: {order.cancelReason}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right font-semibold tabular-nums text-olive-nocturne">
                        {formatInr(order.totalInr)}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-block rounded-[6px] border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] ${
                            ORDER_STATUS_BADGE[order.status]
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Create & Manage Managers Panel */}
        <section
          aria-labelledby="manager-panel-heading"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="rounded-[6px] border border-olive-nocturne/20 bg-limestone/35 p-6 lg:col-span-5">
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
              Role Provisioning
            </p>
            <h2
              id="manager-panel-heading"
              className="mt-1 mb-0 font-display text-2xl font-medium text-olive-nocturne"
            >
              Create Manager Account
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-charcoal-olive/85">
              Provisions a Supabase Auth login and links it to{' '}
              <code>staff_profiles</code> with <code>role = &apos;manager&apos;</code>{' '}
              while keeping your Admin session signed in.
            </p>

            <form
              onSubmit={(event) => {
                void handleCreateManager(event);
              }}
              noValidate
              autoComplete="off"
              className="mt-5 space-y-4"
            >
              {createMessage && (
                <div
                  role={createMessage.type === 'error' ? 'alert' : 'status'}
                  className={`rounded-[6px] border px-3.5 py-2.5 text-xs font-medium ${
                    createMessage.type === 'error'
                      ? 'border-oxblood/45 bg-oxblood/10 text-oxblood'
                      : 'border-olive-nocturne/30 bg-parchment text-olive-nocturne'
                  }`}
                >
                  {createMessage.text}
                </div>
              )}

              <div>
                <label
                  htmlFor="mgr-full-name"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                >
                  Full Name
                </label>
                <input
                  id="mgr-full-name"
                  name="managerFullName"
                  type="text"
                  autoComplete="off"
                  required
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                  }}
                  placeholder="e.g., Priya Nair"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="mgr-email"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                >
                  Email Address
                </label>
                <input
                  id="mgr-email"
                  name="managerEmail"
                  type="email"
                  autoComplete="off"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                  }}
                  placeholder="manager@amourandcafe.in"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="mgr-password"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                >
                  Temporary Password (min 12 chars)
                </label>
                <input
                  id="mgr-password"
                  name="managerPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                  }}
                  placeholder="At least 12 characters"
                  className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={creatingManager}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[6px] border border-olive-nocturne bg-olive-nocturne px-5 text-sm font-semibold text-parchment transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creatingManager ? 'Creating Manager...' : 'Create Manager Login'}
              </button>
            </form>
          </div>

          <div className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-6 lg:col-span-7">
            <div className="border-b border-olive-nocturne/15 pb-4">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
                Staff Directory
              </p>
              <h2 className="mt-1 mb-0 font-display text-2xl font-medium text-olive-nocturne">
                Manager &amp; Admin Roster
              </h2>
            </div>

            {rosterError && (
              <div
                role="alert"
                className="mt-4 rounded-[6px] border border-oxblood/45 bg-oxblood/10 px-3.5 py-2.5 text-xs font-medium text-oxblood"
              >
                {rosterError}
              </div>
            )}

            <div className="mt-4 space-y-3">
              {rosterLoading ? (
                <p className="text-sm text-charcoal-olive/75">
                  Loading staff roster...
                </p>
              ) : managers.length === 0 ? (
                <p className="text-sm text-charcoal-olive/75">
                  No staff profiles found yet.
                </p>
              ) : (
                managers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-olive-nocturne/20 bg-limestone/25 px-4 py-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="m-0 font-semibold text-olive-nocturne">
                          {member.fullName}
                        </p>
                        <span className="rounded-[6px] border border-aged-brass/70 bg-parchment px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-olive-nocturne">
                          {member.role}
                        </span>
                        <span
                          className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] ${
                            member.isActive
                              ? 'border-olive-nocturne/30 bg-olive-nocturne text-parchment'
                              : 'border-oxblood/40 bg-oxblood/10 text-oxblood'
                          }`}
                        >
                          {member.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="mt-1 mb-0 text-xs text-charcoal-olive/80">
                        {member.email}
                      </p>
                    </div>

                    {member.role === 'manager' && (
                      <button
                        type="button"
                        disabled={togglingManagerId === member.id}
                        onClick={() => {
                          void handleToggleManager(member);
                        }}
                        className={`min-h-[44px] cursor-pointer rounded-[6px] border px-4 text-xs font-semibold transition-colors disabled:opacity-60 ${
                          member.isActive
                            ? 'border-oxblood/45 bg-parchment text-oxblood hover:bg-oxblood hover:text-parchment'
                            : 'border-olive-nocturne bg-olive-nocturne text-parchment'
                        }`}
                      >
                        {togglingManagerId === member.id
                          ? 'Updating...'
                          : member.isActive
                            ? 'Disable Access'
                            : 'Enable Access'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
