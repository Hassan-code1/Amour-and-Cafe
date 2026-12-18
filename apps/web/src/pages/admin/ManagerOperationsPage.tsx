import {
  CreateStaffMenuItemRequestSchema,
  DIETARY_TAG_NAMES,
  MENU_CATEGORY_NAMES,
  type StaffDietaryTag,
  type StaffMenuCategory,
  type StaffMenuItemDto,
  type StaffOrderDto,
  type StaffOrderStatus,
  type StaffReservationDto,
  type StaffReservationStatus,
} from '@cafe/shared';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from 'react';
import { useStaffAuth } from '../../app/staff-auth-store';
import { StaffConsoleHeader } from '../../components/admin/StaffConsoleHeader';
import {
  createOpsMenuItem,
  fetchOpsMenu,
  fetchOpsOrders,
  fetchOpsReservations,
  updateOpsMenuItem,
  updateOpsOrderStatus,
  updateOpsReservationStatus,
  uploadOpsMenuImage,
} from '../../lib/admin-api';
import {
  MENU_IMAGE_GALLERY,
  resolveImagePathToAssetSrc,
} from '../../lib/brand-media';
import { getSupabaseBrowserClient } from '../../lib/supabase';

type OpsTab = 'orders' | 'reservations' | 'menu';

function getIstDateString(offsetDays: number = 0): string {
  const target = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(target);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function formatIstTime(iso: string): string {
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

function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(Math.round(amount))}`;
}

const NEXT_ORDER_ACTION: Partial<
  Record<
    StaffOrderStatus,
    { label: string; nextStatus: StaffOrderStatus }
  >
> = {
  placed: { label: 'Accept Order', nextStatus: 'accepted' },
  accepted: { label: 'Start Preparing', nextStatus: 'preparing' },
  preparing: { label: 'Mark Ready', nextStatus: 'ready' },
  ready: { label: 'Complete', nextStatus: 'completed' },
};

const ORDER_STATUS_STYLE: Record<StaffOrderStatus, string> = {
  placed: 'border-aged-brass bg-limestone/70 text-olive-nocturne',
  accepted: 'border-olive-nocturne/40 bg-limestone text-olive-nocturne',
  preparing: 'border-olive-nocturne bg-olive-nocturne text-parchment',
  ready: 'border-aged-brass bg-aged-brass text-olive-nocturne',
  completed: 'border-olive-nocturne/25 bg-parchment text-charcoal-olive',
  cancelled: 'border-oxblood/45 bg-oxblood/10 text-oxblood',
};

const RESERVATION_STATUS_STYLE: Record<StaffReservationStatus, string> = {
  pending: 'border-aged-brass bg-limestone/70 text-olive-nocturne',
  confirmed: 'border-olive-nocturne/40 bg-limestone text-olive-nocturne',
  checked_in: 'border-olive-nocturne bg-olive-nocturne text-parchment',
  completed: 'border-olive-nocturne/25 bg-parchment text-charcoal-olive',
  cancelled: 'border-oxblood/45 bg-oxblood/10 text-oxblood',
  no_show: 'border-oxblood/45 bg-oxblood/10 text-oxblood',
};

export function ManagerOperationsPage() {
  const { profile, signOut } = useStaffAuth();
  const [activeTab, setActiveTab] = useState<OpsTab>('orders');
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Orders state
  const [orders, setOrders] = useState<StaffOrderDto[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Reservations state
  const [resDayOffset, setResDayOffset] = useState<0 | 1>(0);
  const [reservations, setReservations] = useState<StaffReservationDto[]>([]);
  const [resLoading, setResLoading] = useState(true);
  const [resError, setResError] = useState<string | null>(null);
  const [updatingResId, setUpdatingResId] = useState<string | null>(null);

  // Menu Management state
  const [menuItems, setMenuItems] = useState<StaffMenuItemDto[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState('');
  const [updatingMenuId, setUpdatingMenuId] = useState<string | null>(null);
  const [confirmRemoveItem, setConfirmRemoveItem] =
    useState<StaffMenuItemDto | null>(null);

  // Add Menu Item form state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] =
    useState<StaffMenuCategory>('Signature Coffee');
  const [newPriceInr, setNewPriceInr] = useState('180');
  const [newDietaryTag, setNewDietaryTag] =
    useState<StaffDietaryTag>('Vegetarian');
  const [newPrepMins, setNewPrepMins] = useState('6');
  const [newDescription, setNewDescription] = useState('');
  const [newImagePath, setNewImagePath] = useState(
    MENU_IMAGE_GALLERY[0]?.path ?? '/src/images/39ee9503-e241-42ee-8daa-dcaa7dd7cda6.webp',
  );
  const [newIsFeatured, setNewIsFeatured] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [addingItem, setAddingItem] = useState(false);
  const [menuFormFeedback, setMenuFormFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const selectedReservationDate = useMemo(
    () => getIstDateString(resDayOffset),
    [resDayOffset],
  );

  useEffect(() => {
    document.title = 'Manager Operations Console — Amour Café';
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      setOrdersError(null);
      const data = await fetchOpsOrders(orderSearch);
      setOrders(data);
    } catch (err: unknown) {
      setOrdersError(
        err instanceof Error ? err.message : 'Unable to load orders.',
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [orderSearch]);

  const loadReservations = useCallback(async () => {
    try {
      setResError(null);
      const data = await fetchOpsReservations(selectedReservationDate);
      setReservations(data);
    } catch (err: unknown) {
      setResError(
        err instanceof Error ? err.message : 'Unable to load reservations.',
      );
    } finally {
      setResLoading(false);
    }
  }, [selectedReservationDate]);

  const loadMenu = useCallback(async () => {
    try {
      setMenuError(null);
      const data = await fetchOpsMenu();
      setMenuItems(data);
    } catch (err: unknown) {
      setMenuError(
        err instanceof Error ? err.message : 'Unable to load menu inventory.',
      );
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchOpsOrders(orderSearch, controller.signal).then(
      (data) => {
        setOrders(data);
        setOrdersError(null);
        setOrdersLoading(false);
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setOrdersError(
          err instanceof Error ? err.message : 'Unable to load orders.',
        );
        setOrdersLoading(false);
      },
    );
    return () => {
      controller.abort();
    };
  }, [orderSearch]);

  useEffect(() => {
    let active = true;
    fetchOpsReservations(selectedReservationDate).then(
      (data) => {
        if (!active) return;
        setReservations(data);
        setResError(null);
        setResLoading(false);
      },
      (err: unknown) => {
        if (!active) return;
        setResError(
          err instanceof Error ? err.message : 'Unable to load reservations.',
        );
        setResLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [selectedReservationDate]);

  useEffect(() => {
    let active = true;
    fetchOpsMenu().then(
      (data) => {
        if (!active) return;
        setMenuItems(data);
        setMenuError(null);
        setMenuLoading(false);
      },
      (err: unknown) => {
        if (!active) return;
        setMenuError(
          err instanceof Error ? err.message : 'Unable to load menu inventory.',
        );
        setMenuLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  // Supabase Realtime postgres_changes subscription
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return undefined;
    }

    const channel = supabase
      .channel('amour-manager-ops-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          void loadOrders();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        () => {
          void loadReservations();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_items' },
        () => {
          void loadMenu();
        },
      )
      .subscribe((status) => {
        setRealtimeConnected((status as string) === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
      setRealtimeConnected(false);
    };
  }, [loadOrders, loadReservations, loadMenu]);

  const handleCopyPhone = async (id: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handleAdvanceOrder = async (
    order: StaffOrderDto,
    nextStatus: StaffOrderStatus,
    reason?: string,
  ) => {
    setUpdatingOrderId(order.id);
    setOrdersError(null);
    try {
      const updated = await updateOpsOrderStatus(order.id, nextStatus, reason);
      setOrders((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      if (nextStatus === 'cancelled') {
        setCancellingOrderId(null);
        setCancelReason('');
      }
    } catch (err: unknown) {
      setOrdersError(
        err instanceof Error ? err.message : 'Unable to update order status.',
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleUpdateReservation = async (
    res: StaffReservationDto,
    status: StaffReservationStatus,
  ) => {
    setUpdatingResId(res.id);
    setResError(null);
    try {
      const updated = await updateOpsReservationStatus(res.id, status);
      setReservations((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
    } catch (err: unknown) {
      setResError(
        err instanceof Error
          ? err.message
          : 'Unable to update reservation status.',
      );
    } finally {
      setUpdatingResId(null);
    }
  };

  const handleImageFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setMenuFormFeedback(null);
    setUploadingImage(true);
    try {
      const uploadedUrl = await uploadOpsMenuImage(file);
      setNewImagePath(uploadedUrl);
      setMenuFormFeedback({
        type: 'success',
        text: `Uploaded "${file.name}" to Amour Café media storage.`,
      });
    } catch (err: unknown) {
      setMenuFormFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to upload photo. Use a JPEG, PNG, or WEBP under 5 MB.',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreateMenuItem = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (addingItem) {
      return;
    }

    setMenuFormFeedback(null);
    const parsed = CreateStaffMenuItemRequestSchema.safeParse({
      name: newName,
      category: newCategory,
      description: newDescription,
      priceInr: newPriceInr,
      dietaryTag: newDietaryTag,
      prepTimeMins: newPrepMins,
      imagePath: newImagePath,
      isFeatured: newIsFeatured,
    });

    if (!parsed.success) {
      setMenuFormFeedback({
        type: 'error',
        text:
          parsed.error.issues[0]?.message ??
          'Please verify all new menu item fields.',
      });
      return;
    }

    setAddingItem(true);
    try {
      const created = await createOpsMenuItem(parsed.data);
      setMenuItems((prev) => [created, ...prev]);
      setNewName('');
      setNewDescription('');
      setNewPriceInr('180');
      setNewPrepMins('6');
      setNewIsFeatured(false);
      setMenuFormFeedback({
        type: 'success',
        text: `Added "${created.name}" (₹${String(created.priceInr)}) to the live public menu.`,
      });
    } catch (err: unknown) {
      setMenuFormFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Unable to create menu item.',
      });
    } finally {
      setAddingItem(false);
    }
  };

  const handleToggleStock = async (item: StaffMenuItemDto) => {
    setUpdatingMenuId(item.id);
    setMenuError(null);
    try {
      const updated = await updateOpsMenuItem(item.id, {
        isAvailable: !item.isAvailable,
      });
      setMenuItems((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
    } catch (err: unknown) {
      setMenuError(
        err instanceof Error ? err.message : 'Unable to update stock status.',
      );
    } finally {
      setUpdatingMenuId(null);
    }
  };

  const handleConfirmArchive = async () => {
    if (!confirmRemoveItem) {
      return;
    }
    const target = confirmRemoveItem;
    setUpdatingMenuId(target.id);
    setMenuError(null);
    try {
      await updateOpsMenuItem(target.id, { isArchived: true });
      setMenuItems((prev) => prev.filter((row) => row.id !== target.id));
      setConfirmRemoveItem(null);
    } catch (err: unknown) {
      setMenuError(
        err instanceof Error ? err.message : 'Unable to remove menu item.',
      );
    } finally {
      setUpdatingMenuId(null);
    }
  };

  const filteredMenuItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (menuCategoryFilter && item.category !== menuCategoryFilter) {
        return false;
      }
      if (q) {
        const text = `${item.name} ${item.category} ${item.description}`.toLowerCase();
        if (!text.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [menuItems, menuSearch, menuCategoryFilter]);

  const activeOrderCount = useMemo(
    () =>
      orders.filter((o) =>
        ['placed', 'accepted', 'preparing', 'ready'].includes(o.status),
      ).length,
    [orders],
  );

  if (!profile) {
    return null;
  }

  return (
    <div className="min-h-screen bg-parchment text-charcoal-olive">
      <StaffConsoleHeader
        profile={profile}
        activeSection="operations"
        realtimeConnected={realtimeConnected}
        onSignOut={() => {
          void signOut();
        }}
      />

      {/* Operational Tabs */}
      <div className="border-b border-olive-nocturne/20 bg-limestone/45">
        <div className="mx-auto flex max-w-[1440px] flex-wrap gap-2 px-5 py-3 md:px-8 lg:px-12">
          <div role="tablist" aria-label="Manager operational sections" className="flex flex-wrap gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'orders'}
              onClick={() => {
                setActiveTab('orders');
              }}
              className={`min-h-[44px] cursor-pointer rounded-[6px] border px-4 text-xs font-semibold transition-colors ${
                activeTab === 'orders'
                  ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                  : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne'
              }`}
            >
              1 · Today&apos;s Orders ({String(activeOrderCount)} active)
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reservations'}
              onClick={() => {
                setActiveTab('reservations');
              }}
              className={`min-h-[44px] cursor-pointer rounded-[6px] border px-4 text-xs font-semibold transition-colors ${
                activeTab === 'reservations'
                  ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                  : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne'
              }`}
            >
              2 · Table Reservations ({String(reservations.length)})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'menu'}
              onClick={() => {
                setActiveTab('menu');
              }}
              className={`min-h-[44px] cursor-pointer rounded-[6px] border px-4 text-xs font-semibold transition-colors ${
                activeTab === 'menu'
                  ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                  : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne'
              }`}
            >
              3 · Menu Management ({String(menuItems.length)})
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] px-5 py-8 md:px-8 lg:px-12">
        {/* TAB 1: TODAY'S ORDERS & CUSTOMER VERIFICATION */}
        {activeTab === 'orders' && (
          <section aria-label="Today's Website Orders" className="space-y-6">
            <div className="flex flex-col gap-4 rounded-[6px] border border-olive-nocturne/20 bg-parchment p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="m-0 font-display text-2xl font-medium text-olive-nocturne">
                  Today&apos;s Website Orders &amp; Phone Verification
                </h2>
                <p className="mt-1 mb-0 text-xs text-charcoal-olive/80">
                  Live website pickup &amp; dine-in orders. Changes update customer{' '}
                  <code>/track</code> views immediately.
                </p>
              </div>

              <div className="flex w-full items-center gap-2 sm:w-auto">
                <input
                  type="search"
                  name="orderSearch"
                  aria-label="Search orders by tracking code or phone"
                  value={orderSearch}
                  onChange={(event) => {
                    setOrderSearch(event.target.value);
                  }}
                  placeholder="Search AMR-XXXX or +91 phone"
                  className="min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none sm:w-72"
                />
                {orderSearch.trim() !== '' && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderSearch('');
                    }}
                    className="min-h-[44px] shrink-0 cursor-pointer rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3 text-xs font-semibold text-olive-nocturne hover:border-olive-nocturne"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {ordersError && (
              <div
                role="alert"
                className="rounded-[6px] border border-oxblood/45 bg-oxblood/10 px-4 py-3 text-sm font-medium text-oxblood"
              >
                {ordersError}
              </div>
            )}

            {ordersLoading ? (
              <p className="text-sm text-charcoal-olive/80">
                Loading today&apos;s website orders...
              </p>
            ) : orders.length === 0 ? (
              <div className="rounded-[6px] border border-olive-nocturne/20 bg-limestone/30 p-8 text-center text-sm text-charcoal-olive">
                No matching website orders for today.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {orders.map((order) => {
                  const nextAction = NEXT_ORDER_ACTION[order.status];
                  const isCancellable = [
                    'placed',
                    'accepted',
                    'preparing',
                    'ready',
                  ].includes(order.status);
                  const isBusy = updatingOrderId === order.id;

                  return (
                    <article
                      key={order.id}
                      className="flex flex-col justify-between rounded-[6px] border border-olive-nocturne/25 bg-parchment p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-olive-nocturne/15 pb-3.5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="m-0 text-lg font-bold tabular-nums text-olive-nocturne">
                                {order.trackingCode}
                              </h3>
                              <span className="rounded-[6px] border border-aged-brass/70 bg-limestone/50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-olive-nocturne">
                                {order.orderType === 'dine_in'
                                  ? `Dine-In${order.tableLabel ? ` · ${order.tableLabel}` : ''}`
                                  : 'Pickup'}
                              </span>
                            </div>
                            <p className="mt-1 mb-0 text-xs tabular-nums text-charcoal-olive/75">
                              {formatIstTime(order.createdAt)}
                            </p>
                          </div>

                          <div className="text-right">
                            <span
                              className={`inline-block rounded-[6px] border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] ${
                                ORDER_STATUS_STYLE[order.status]
                              }`}
                            >
                              {order.status}
                            </span>
                            <p className="mt-1.5 mb-0 text-base font-bold tabular-nums text-olive-nocturne">
                              {formatInr(order.totalInr)}
                            </p>
                          </div>
                        </div>

                        {/* Customer & clickable Phone Verification */}
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-olive-nocturne/15 bg-limestone/30 px-3.5 py-2.5">
                          <div>
                            <p className="m-0 text-sm font-semibold text-olive-nocturne">
                              {order.customerName}
                            </p>
                            <a
                              href={`tel:${order.customerPhone}`}
                              className="inline-flex min-h-[32px] items-center text-xs font-semibold tabular-nums text-oxblood underline-offset-4 hover:underline"
                            >
                              {order.customerPhone}
                            </a>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              void handleCopyPhone(order.id, order.customerPhone);
                            }}
                            className="min-h-[44px] cursor-pointer rounded-[6px] border border-olive-nocturne/25 bg-parchment px-3 text-xs font-semibold text-olive-nocturne hover:border-olive-nocturne"
                          >
                            {copiedId === order.id ? 'Copied!' : 'Copy Phone'}
                          </button>
                        </div>

                        {/* Itemized breakdown */}
                        <ul className="mt-3.5 mb-0 list-none space-y-1.5 p-0 text-sm">
                          {order.items.map((item, idx) => (
                            <li
                              key={`${order.id}-item-${String(idx)}`}
                              className="flex items-start justify-between gap-3 border-b border-olive-nocturne/10 pb-1.5 last:border-b-0"
                            >
                              <div>
                                <span className="font-semibold tabular-nums text-olive-nocturne">
                                  {String(item.qty)}×
                                </span>{' '}
                                <span className="text-olive-nocturne">
                                  {item.name}
                                </span>
                                {item.notes && (
                                  <span className="block text-xs text-charcoal-olive/75">
                                    Note: {item.notes}
                                  </span>
                                )}
                              </div>
                              <span className="shrink-0 text-xs font-semibold tabular-nums text-charcoal-olive">
                                {formatInr(item.unit_price_inr * item.qty)}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {order.notes && (
                          <p className="mt-2.5 mb-0 rounded-[6px] border border-aged-brass/50 bg-limestone/40 px-3 py-2 text-xs text-olive-nocturne">
                            <strong>Guest note:</strong> {order.notes}
                          </p>
                        )}

                        {order.cancelReason && (
                          <p className="mt-2.5 mb-0 text-xs font-semibold text-oxblood">
                            Cancelled: {order.cancelReason}
                          </p>
                        )}
                      </div>

                      {/* Workflow Action Buttons */}
                      <div className="mt-4 border-t border-olive-nocturne/15 pt-4">
                        {cancellingOrderId === order.id ? (
                          <div className="space-y-2.5">
                            <input
                              type="text"
                              aria-label="Cancellation reason"
                              value={cancelReason}
                              onChange={(event) => {
                                setCancelReason(event.target.value);
                              }}
                              placeholder="Reason for cancellation (e.g. Guest requested)"
                              className="min-h-[44px] w-full rounded-[6px] border border-oxblood/45 bg-parchment px-3 text-xs text-olive-nocturne focus:border-oxblood focus:outline-none"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  void handleAdvanceOrder(
                                    order,
                                    'cancelled',
                                    cancelReason,
                                  );
                                }}
                                className="min-h-[44px] flex-1 cursor-pointer rounded-[6px] border border-oxblood bg-oxblood px-4 text-xs font-semibold text-parchment disabled:opacity-60"
                              >
                                Confirm Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCancellingOrderId(null);
                                  setCancelReason('');
                                }}
                                className="min-h-[44px] cursor-pointer rounded-[6px] border border-olive-nocturne/30 bg-parchment px-4 text-xs font-semibold text-olive-nocturne"
                              >
                                Back
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2.5">
                            {nextAction && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  void handleAdvanceOrder(
                                    order,
                                    nextAction.nextStatus,
                                  );
                                }}
                                className="min-h-[44px] flex-1 cursor-pointer rounded-[6px] border border-olive-nocturne bg-olive-nocturne px-4 text-xs font-semibold text-parchment transition-opacity hover:opacity-90 disabled:opacity-60"
                              >
                                {isBusy ? 'Updating...' : nextAction.label}
                              </button>
                            )}

                            {isCancellable && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setCancellingOrderId(order.id);
                                  setCancelReason('');
                                }}
                                className="min-h-[44px] cursor-pointer rounded-[6px] border border-oxblood/50 bg-parchment px-4 text-xs font-semibold text-oxblood transition-colors hover:bg-oxblood hover:text-parchment disabled:opacity-60"
                              >
                                Cancel Order
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: TODAY'S TABLE RESERVATIONS */}
        {activeTab === 'reservations' && (
          <section aria-label="Table Reservations Schedule" className="space-y-6">
            <div className="flex flex-col gap-4 rounded-[6px] border border-olive-nocturne/20 bg-parchment p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="m-0 font-display text-2xl font-medium text-olive-nocturne">
                  Table Reservations ({selectedReservationDate})
                </h2>
                <p className="mt-1 mb-0 text-xs text-charcoal-olive/80">
                  Chronological seating schedule in Asia/Kolkata time.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResDayOffset(0);
                  }}
                  className={`min-h-[44px] cursor-pointer rounded-[6px] border px-4 text-xs font-semibold ${
                    resDayOffset === 0
                      ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                      : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResDayOffset(1);
                  }}
                  className={`min-h-[44px] cursor-pointer rounded-[6px] border px-4 text-xs font-semibold ${
                    resDayOffset === 1
                      ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                      : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne'
                  }`}
                >
                  Tomorrow
                </button>
              </div>
            </div>

            {resError && (
              <div
                role="alert"
                className="rounded-[6px] border border-oxblood/45 bg-oxblood/10 px-4 py-3 text-sm font-medium text-oxblood"
              >
                {resError}
              </div>
            )}

            {resLoading ? (
              <p className="text-sm text-charcoal-olive/80">
                Loading reservations...
              </p>
            ) : reservations.length === 0 ? (
              <div className="rounded-[6px] border border-olive-nocturne/20 bg-limestone/30 p-8 text-center text-sm text-charcoal-olive">
                No table reservations scheduled for {selectedReservationDate}.
              </div>
            ) : (
              <div className="space-y-4">
                {reservations.map((res) => {
                  const isBusy = updatingResId === res.id;
                  return (
                    <article
                      key={res.id}
                      className="flex flex-col justify-between gap-4 rounded-[6px] border border-olive-nocturne/20 bg-parchment p-5 lg:flex-row lg:items-center"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-lg font-bold tabular-nums text-olive-nocturne">
                            {res.timeSlot}
                          </span>
                          <span className="rounded-[6px] border border-aged-brass/70 bg-limestone/50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-olive-nocturne">
                            {res.bookingCode}
                          </span>
                          <span className="text-xs font-semibold tabular-nums text-charcoal-olive">
                            {String(res.guests)} Guests
                          </span>
                          <span
                            className={`rounded-[6px] border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] ${
                              RESERVATION_STATUS_STYLE[res.status]
                            }`}
                          >
                            {res.status.replace('_', ' ')}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-sm">
                          <span className="font-semibold text-olive-nocturne">
                            {res.customerName}
                          </span>
                          <a
                            href={`tel:${res.customerPhone}`}
                            className="font-semibold tabular-nums text-oxblood underline-offset-4 hover:underline"
                          >
                            {res.customerPhone}
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              void handleCopyPhone(res.id, res.customerPhone);
                            }}
                            className="min-h-[36px] cursor-pointer rounded-[6px] border border-olive-nocturne/20 bg-limestone/35 px-2.5 text-xs font-medium text-olive-nocturne"
                          >
                            {copiedId === res.id ? 'Copied!' : 'Copy'}
                          </button>
                        </div>

                        {res.specialRequest && (
                          <p className="m-0 text-xs text-charcoal-olive/85">
                            Request: {res.specialRequest}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { status: 'confirmed', label: 'Confirm' },
                            { status: 'checked_in', label: 'Checked-In' },
                            { status: 'completed', label: 'Completed' },
                            { status: 'no_show', label: 'No-Show' },
                            { status: 'cancelled', label: 'Cancel' },
                          ] as const
                        ).map((action) => {
                          const isCurrent = res.status === action.status;
                          const isDestructive =
                            action.status === 'cancelled' ||
                            action.status === 'no_show';
                          return (
                            <button
                              key={action.status}
                              type="button"
                              disabled={isBusy || isCurrent}
                              onClick={() => {
                                void handleUpdateReservation(res, action.status);
                              }}
                              className={`min-h-[44px] cursor-pointer rounded-[6px] border px-3.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                isCurrent
                                  ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                                  : isDestructive
                                    ? 'border-oxblood/45 bg-parchment text-oxblood hover:bg-oxblood hover:text-parchment'
                                    : 'border-olive-nocturne/30 bg-parchment text-olive-nocturne hover:border-olive-nocturne'
                              }`}
                            >
                              {action.label}
                            </button>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: MENU MANAGEMENT (ADD & REMOVE ITEMS) */}
        {activeTab === 'menu' && (
          <section aria-label="Menu Management" className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Add New Menu Item Form */}
            <div className="rounded-[6px] border border-olive-nocturne/20 bg-limestone/35 p-6 lg:col-span-5">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
                Publish to Live Website
              </p>
              <h2 className="mt-1 mb-0 font-display text-2xl font-medium text-olive-nocturne">
                Add New Menu Item
              </h2>

              <form
                onSubmit={(event) => {
                  void handleCreateMenuItem(event);
                }}
                noValidate
                className="mt-5 space-y-4"
              >
                {menuFormFeedback && (
                  <div
                    role={menuFormFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-[6px] border px-3.5 py-2.5 text-xs font-medium ${
                      menuFormFeedback.type === 'error'
                        ? 'border-oxblood/45 bg-oxblood/10 text-oxblood'
                        : 'border-olive-nocturne/30 bg-parchment text-olive-nocturne'
                    }`}
                  >
                    {menuFormFeedback.text}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="new-item-name"
                    className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                  >
                    Item Name
                  </label>
                  <input
                    id="new-item-name"
                    type="text"
                    required
                    value={newName}
                    onChange={(event) => {
                      setNewName(event.target.value);
                    }}
                    placeholder="e.g., Cardamom Jaggery Cold Brew"
                    className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="new-item-category"
                      className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                    >
                      Category
                    </label>
                    <select
                      id="new-item-category"
                      value={newCategory}
                      onChange={(event) => {
                        setNewCategory(event.target.value as StaffMenuCategory);
                      }}
                      className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                    >
                      {MENU_CATEGORY_NAMES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-item-price"
                      className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                    >
                      Price (₹)
                    </label>
                    <input
                      id="new-item-price"
                      type="number"
                      min={20}
                      max={5000}
                      required
                      value={newPriceInr}
                      onChange={(event) => {
                        setNewPriceInr(event.target.value);
                      }}
                      className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm tabular-nums text-olive-nocturne focus:border-oxblood focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="new-item-dietary"
                      className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                    >
                      Dietary Tag
                    </label>
                    <select
                      id="new-item-dietary"
                      value={newDietaryTag}
                      onChange={(event) => {
                        setNewDietaryTag(event.target.value as StaffDietaryTag);
                      }}
                      className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                    >
                      {DIETARY_TAG_NAMES.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-item-prep"
                      className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                    >
                      Prep Time (mins)
                    </label>
                    <input
                      id="new-item-prep"
                      type="number"
                      min={1}
                      max={60}
                      required
                      value={newPrepMins}
                      onChange={(event) => {
                        setNewPrepMins(event.target.value);
                      }}
                      className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-sm tabular-nums text-olive-nocturne focus:border-oxblood focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-item-desc"
                    className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne"
                  >
                    Description
                  </label>
                  <textarea
                    id="new-item-desc"
                    rows={3}
                    required
                    value={newDescription}
                    onChange={(event) => {
                      setNewDescription(event.target.value);
                    }}
                    placeholder="Concise tasting notes or ingredients..."
                    className="mt-1.5 w-full rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                  />
                </div>

                {/* Image Picker / Upload */}
                <div className="space-y-2.5">
                  <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne">
                    Select Café Asset or Upload Photo
                  </span>

                  <div className="grid grid-cols-4 gap-2">
                    {MENU_IMAGE_GALLERY.map((asset) => {
                      const selected = newImagePath === asset.path;
                      return (
                        <button
                          key={asset.path}
                          type="button"
                          onClick={() => {
                            setNewImagePath(asset.path);
                          }}
                          title={asset.label}
                          className={`group relative overflow-hidden rounded-[6px] border-2 p-0.5 transition-colors ${
                            selected
                              ? 'border-oxblood bg-oxblood/10'
                              : 'border-olive-nocturne/20 bg-parchment hover:border-olive-nocturne'
                          }`}
                        >
                          <img
                            src={asset.src}
                            alt={asset.label}
                            className="h-14 w-full rounded-[4px] object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3.5 text-xs font-semibold text-olive-nocturne hover:border-olive-nocturne">
                      <span>
                        {uploadingImage
                          ? 'Uploading...'
                          : 'Upload New Photo (JPEG/PNG/WEBP)'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingImage}
                        onChange={(event) => {
                          void handleImageFileChange(event);
                        }}
                        className="sr-only"
                      />
                    </label>
                    <span className="truncate text-[11px] text-charcoal-olive/75">
                      Selected: {newImagePath.startsWith('http') ? 'Uploaded photo' : newImagePath.split('/').pop()}
                    </span>
                  </div>
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-olive-nocturne">
                  <input
                    type="checkbox"
                    checked={newIsFeatured}
                    onChange={(event) => {
                      setNewIsFeatured(event.target.checked);
                    }}
                    className="h-4 w-4 accent-oxblood"
                  />
                  <span>Feature in Homepage Signature Grid</span>
                </label>

                <button
                  type="submit"
                  disabled={addingItem || uploadingImage}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[6px] border border-olive-nocturne bg-olive-nocturne px-5 text-sm font-semibold text-parchment transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {addingItem ? 'Publishing Item...' : 'Add Item to Live Menu'}
                </button>
              </form>
            </div>

            {/* Active Menu Inventory List */}
            <div className="rounded-[6px] border border-olive-nocturne/20 bg-parchment p-6 lg:col-span-7">
              <div className="flex flex-col gap-3 border-b border-olive-nocturne/15 pb-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
                    Live Catalog Inventory
                  </p>
                  <h2 className="mt-1 mb-0 font-display text-2xl font-medium text-olive-nocturne">
                    Active Menu Items
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="search"
                    aria-label="Search menu inventory"
                    value={menuSearch}
                    onChange={(event) => {
                      setMenuSearch(event.target.value);
                    }}
                    placeholder="Filter items..."
                    className="min-h-[44px] rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                  />
                  <select
                    aria-label="Filter menu by category"
                    value={menuCategoryFilter}
                    onChange={(event) => {
                      setMenuCategoryFilter(event.target.value);
                    }}
                    className="min-h-[44px] rounded-[6px] border border-olive-nocturne/30 bg-parchment px-3 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                  >
                    <option value="">All Categories</option>
                    {MENU_CATEGORY_NAMES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {menuError && (
                <div
                  role="alert"
                  className="mt-4 rounded-[6px] border border-oxblood/45 bg-oxblood/10 px-4 py-3 text-xs font-medium text-oxblood"
                >
                  {menuError}
                </div>
              )}

              <div className="mt-4 space-y-3">
                {menuLoading ? (
                  <p className="text-sm text-charcoal-olive/80">
                    Loading menu inventory...
                  </p>
                ) : filteredMenuItems.length === 0 ? (
                  <p className="text-sm text-charcoal-olive/80">
                    No active menu items match your filter.
                  </p>
                ) : (
                  filteredMenuItems.map((item) => {
                    const thumbSrc = resolveImagePathToAssetSrc(item.imagePath);
                    const isBusy = updatingMenuId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-olive-nocturne/20 bg-limestone/25 p-3.5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <img
                            src={thumbSrc}
                            alt={item.name}
                            className="h-14 w-16 shrink-0 rounded-[4px] border border-olive-nocturne/15 object-cover"
                          />
                          <div className="min-w-0">
                            <p className="m-0 truncate font-semibold text-olive-nocturne">
                              {item.name}
                            </p>
                            <p className="mt-0.5 mb-0 text-xs text-charcoal-olive/80">
                              {item.category} ·{' '}
                              <span className="font-semibold tabular-nums text-olive-nocturne">
                                {formatInr(item.priceInr)}
                              </span>{' '}
                              · {item.dietaryTag}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              void handleToggleStock(item);
                            }}
                            className={`min-h-[44px] cursor-pointer rounded-[6px] border px-3.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                              item.isAvailable
                                ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                                : 'border-oxblood/45 bg-oxblood/10 text-oxblood'
                            }`}
                          >
                            {item.isAvailable ? 'In Stock' : 'Sold Out'}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmRemoveItem(item);
                            }}
                            className="min-h-[44px] cursor-pointer rounded-[6px] border border-oxblood/45 bg-parchment px-3.5 text-xs font-semibold text-oxblood transition-colors hover:bg-oxblood hover:text-parchment disabled:opacity-60"
                          >
                            Remove Item
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Soft-Archive Confirmation Dialog */}
      {confirmRemoveItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-item-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-olive-nocturne/70 px-4"
        >
          <div className="w-full max-w-md rounded-[6px] border border-aged-brass/50 bg-parchment p-6 shadow-lg">
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
              Confirm Removal
            </p>
            <h3
              id="remove-item-dialog-title"
              className="mt-1.5 mb-0 font-display text-2xl font-medium text-olive-nocturne"
            >
              Remove &ldquo;{confirmRemoveItem.name}&rdquo;?
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-charcoal-olive">
              This archives the item (`is_archived = true`) so it immediately
              disappears from the public menu while preserving all historical
              website order snapshots.
            </p>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmRemoveItem(null);
                }}
                className="min-h-[44px] cursor-pointer rounded-[6px] border border-olive-nocturne/30 bg-parchment px-4 text-xs font-semibold text-olive-nocturne"
              >
                Keep Item
              </button>
              <button
                type="button"
                disabled={updatingMenuId === confirmRemoveItem.id}
                onClick={() => {
                  void handleConfirmArchive();
                }}
                className="min-h-[44px] cursor-pointer rounded-[6px] border border-oxblood bg-oxblood px-4 text-xs font-semibold text-parchment disabled:opacity-60"
              >
                {updatingMenuId === confirmRemoveItem.id
                  ? 'Removing...'
                  : 'Remove from Menu'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
