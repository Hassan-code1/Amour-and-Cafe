import {
  buildCartLineSignature,
  clampCartQuantity,
  MAX_CART_LINE_QUANTITY,
  reconcileCartWithMenu,
  validateItemOptionSelections,
  type CartItem,
  type MenuItemDto,
} from '@cafe/shared';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { fetchPublicMenu } from '../lib/api';
import {
  CartContext,
  getCartServerSnapshot,
  getCartSnapshot,
  subscribeCartStorage,
  writeStoredCart,
  type CartActionResult,
  type CustomizationModalState,
} from './cart-store';

function createCartLineId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `line-${String(Date.now())}-${Math.random().toString(36).slice(2, 8)}`;
}

export function CartProvider({
  children,
  disableClientFetch = false,
}: {
  children: ReactNode;
  disableClientFetch?: boolean;
}) {
  const storedItems = useSyncExternalStore(
    subscribeCartStorage,
    getCartSnapshot,
    getCartServerSnapshot,
  );
  const [liveMenuItems, setLiveMenuItems] = useState<
    readonly MenuItemDto[] | null
  >(null);
  const [menuSyncFailed, setMenuSyncFailed] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customizationState, setCustomizationState] =
    useState<CustomizationModalState | null>(null);
  const [lastAnnouncement, setLastAnnouncement] = useState<string | null>(null);

  const cartTriggerRef = useRef<HTMLElement | null>(null);
  const customizerTriggerRef = useRef<HTMLElement | null>(null);

  const shouldSyncMenu =
    !disableClientFetch &&
    storedItems.length > 0 &&
    liveMenuItems === null &&
    !menuSyncFailed;

  useEffect(() => {
    if (!shouldSyncMenu) {
      return;
    }

    const controller = new AbortController();

    fetchPublicMenu({}, controller.signal).then(
      (catalog) => {
        setLiveMenuItems(catalog.items);
        setMenuSyncFailed(false);
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setMenuSyncFailed(true);
      },
    );

    return () => {
      controller.abort();
    };
  }, [shouldSyncMenu]);

  const summary = useMemo(
    () => reconcileCartWithMenu(storedItems, liveMenuItems),
    [storedItems, liveMenuItems],
  );

  const syncMenuCatalog = useCallback((items: readonly MenuItemDto[]) => {
    setLiveMenuItems(items);
    setMenuSyncFailed(false);
  }, []);

  const openCart = useCallback((triggerElement?: HTMLElement | null) => {
    if (triggerElement) {
      cartTriggerRef.current = triggerElement;
    }
    setIsCartOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsCartOpen(false);
    const trigger = cartTriggerRef.current;
    cartTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => {
        trigger.focus();
      });
    }
  }, []);

  const openAddCustomizer = useCallback(
    (item: MenuItemDto, triggerElement?: HTMLElement | null) => {
      if (triggerElement) {
        customizerTriggerRef.current = triggerElement;
      }
      setCustomizationState({ mode: 'add', item });
    },
    [],
  );

  const openEditCustomizer = useCallback(
    (
      lineId: string,
      item: MenuItemDto,
      initialOptionIds: string[],
      initialQuantity: number,
      triggerElement?: HTMLElement | null,
    ) => {
      if (triggerElement) {
        customizerTriggerRef.current = triggerElement;
      }
      setCustomizationState({
        mode: 'edit',
        lineId,
        item,
        initialOptionIds,
        initialQuantity,
      });
    },
    [],
  );

  const closeCustomizer = useCallback(() => {
    setCustomizationState(null);
    const trigger = customizerTriggerRef.current;
    customizerTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => {
        trigger.focus();
      });
    }
  }, []);

  const addItem = useCallback(
    (
      item: MenuItemDto,
      selectedOptionIds: readonly string[],
      quantity: number,
    ): CartActionResult => {
      if (!item.isAvailable) {
        const msg = `${item.name} is currently sold out.`;
        setLastAnnouncement(msg);
        return { ok: false, message: msg };
      }

      const validation = validateItemOptionSelections(item, selectedOptionIds);
      if (!validation.valid) {
        const msg =
          validation.groupErrors[0]?.message ??
          'Please complete required item options.';
        setLastAnnouncement(msg);
        return { ok: false, message: msg };
      }

      const safeQty = clampCartQuantity(quantity);
      const signature = buildCartLineSignature(
        item.id,
        validation.selectedOptions.map((opt) => opt.optionId),
      );

      const prev = getCartSnapshot();
      const existingIndex = prev.findIndex(
        (line) =>
          buildCartLineSignature(
            line.menuItemId,
            line.selectedOptions.map((opt) => opt.optionId),
          ) === signature,
      );

      let next: CartItem[];
      if (existingIndex >= 0) {
        const existing = prev[existingIndex];
        if (!existing) {
          next = [...prev];
        } else {
          const combinedQty = Math.min(
            MAX_CART_LINE_QUANTITY,
            existing.quantity + safeQty,
          );
          next = [...prev];
          next[existingIndex] = {
            ...existing,
            menuItemSlug: item.slug,
            itemName: item.name,
            unitBasePricePaise: item.basePricePaise,
            selectedOptions: validation.selectedOptions,
            quantity: combinedQty,
          };
        }
      } else {
        const newLine: CartItem = {
          lineId: createCartLineId(),
          menuItemId: item.id,
          menuItemSlug: item.slug,
          itemName: item.name,
          unitBasePricePaise: item.basePricePaise,
          selectedOptions: validation.selectedOptions,
          quantity: safeQty,
          addedAt: new Date().toISOString(),
        };
        next = [...prev, newLine];
      }

      writeStoredCart(next);
      const msg = `Added ${String(safeQty)} × ${item.name} to your cart.`;
      setLastAnnouncement(msg);
      return { ok: true, message: msg };
    },
    [],
  );

  const updateLineConfiguration = useCallback(
    (
      lineId: string,
      item: MenuItemDto,
      selectedOptionIds: readonly string[],
      quantity: number,
    ): CartActionResult => {
      if (!item.isAvailable) {
        const msg = `${item.name} is currently sold out.`;
        setLastAnnouncement(msg);
        return { ok: false, message: msg };
      }

      const validation = validateItemOptionSelections(item, selectedOptionIds);
      if (!validation.valid) {
        const msg =
          validation.groupErrors[0]?.message ??
          'Please complete required item options.';
        setLastAnnouncement(msg);
        return { ok: false, message: msg };
      }

      const safeQty = clampCartQuantity(quantity);
      const nextSignature = buildCartLineSignature(
        item.id,
        validation.selectedOptions.map((opt) => opt.optionId),
      );

      const prev = getCartSnapshot();
      const targetExists = prev.some((line) => line.lineId === lineId);
      if (targetExists) {
        const duplicateLine = prev.find(
          (line) =>
            line.lineId !== lineId &&
            buildCartLineSignature(
              line.menuItemId,
              line.selectedOptions.map((opt) => opt.optionId),
            ) === nextSignature,
        );

        const next = duplicateLine
          ? prev
              .filter((line) => line.lineId !== lineId)
              .map((line) =>
                line.lineId === duplicateLine.lineId
                  ? {
                      ...line,
                      menuItemSlug: item.slug,
                      itemName: item.name,
                      unitBasePricePaise: item.basePricePaise,
                      selectedOptions: validation.selectedOptions,
                      quantity: Math.min(
                        MAX_CART_LINE_QUANTITY,
                        line.quantity + safeQty,
                      ),
                    }
                  : line,
              )
          : prev.map((line) =>
              line.lineId === lineId
                ? {
                    ...line,
                    menuItemSlug: item.slug,
                    itemName: item.name,
                    unitBasePricePaise: item.basePricePaise,
                    selectedOptions: validation.selectedOptions,
                    quantity: safeQty,
                  }
                : line,
            );

        writeStoredCart(next);
      }

      const msg = `Updated ${item.name} in your cart.`;
      setLastAnnouncement(msg);
      return { ok: true, message: msg };
    },
    [],
  );

  const updateQuantity = useCallback(
    (lineId: string, nextQuantity: number) => {
      const prev = getCartSnapshot();
      if (nextQuantity <= 0) {
        writeStoredCart(prev.filter((line) => line.lineId !== lineId));
        setLastAnnouncement('Removed item from cart.');
        return;
      }

      const reconciledLine = summary.items.find(
        (entry) => entry.item.lineId === lineId,
      );
      if (
        reconciledLine &&
        !reconciledLine.isOrderable &&
        nextQuantity > reconciledLine.item.quantity
      ) {
        setLastAnnouncement(
          reconciledLine.statusMessage ??
            'Unavailable items cannot be increased.',
        );
        return;
      }

      const safeQty = clampCartQuantity(nextQuantity);
      const next = prev.map((line) =>
        line.lineId === lineId
          ? {
              ...line,
              ...(reconciledLine
                ? {
                    unitBasePricePaise: reconciledLine.item.unitBasePricePaise,
                    selectedOptions: reconciledLine.item.selectedOptions,
                  }
                : {}),
              quantity: safeQty,
            }
          : line,
      );
      writeStoredCart(next);
    },
    [summary.items],
  );

  const removeItem = useCallback((lineId: string) => {
    const prev = getCartSnapshot();
    const removed = prev.find((line) => line.lineId === lineId);
    writeStoredCart(prev.filter((line) => line.lineId !== lineId));
    if (removed) {
      setLastAnnouncement(`Removed ${removed.itemName} from cart.`);
    }
  }, []);

  const clearCart = useCallback(() => {
    writeStoredCart([]);
    setLastAnnouncement('Cleared all items from cart.');
  }, []);

  const acknowledgePriceChanges = useCallback(() => {
    if (!liveMenuItems) {
      return;
    }
    writeStoredCart(summary.items.map((entry) => entry.item));
    setLastAnnouncement('Updated cart prices acknowledged.');
  }, [liveMenuItems, summary.items]);

  const clearAnnouncement = useCallback(() => {
    setLastAnnouncement(null);
  }, []);

  const value = useMemo(
    () => ({
      summary,
      isCartOpen,
      isSyncingMenu: shouldSyncMenu,
      hasLiveMenuSync: liveMenuItems !== null,
      lastAnnouncement,
      customizationState,
      openCart,
      closeCart,
      openAddCustomizer,
      openEditCustomizer,
      closeCustomizer,
      addItem,
      updateLineConfiguration,
      updateQuantity,
      removeItem,
      clearCart,
      acknowledgePriceChanges,
      syncMenuCatalog,
      clearAnnouncement,
    }),
    [
      summary,
      isCartOpen,
      shouldSyncMenu,
      liveMenuItems,
      lastAnnouncement,
      customizationState,
      openCart,
      closeCart,
      openAddCustomizer,
      openEditCustomizer,
      closeCustomizer,
      addItem,
      updateLineConfiguration,
      updateQuantity,
      removeItem,
      clearCart,
      acknowledgePriceChanges,
      syncMenuCatalog,
      clearAnnouncement,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
