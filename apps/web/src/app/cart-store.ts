import {
  CartStorageSchema,
  type CartItem,
  type CartReconciliationSummary,
  type MenuItemDto,
} from '@cafe/shared';
import { createContext, useContext } from 'react';

export const CART_STORAGE_KEY = 'cafe.cart.v1';

export type CustomizationModalState =
  | {
      mode: 'add';
      item: MenuItemDto;
    }
  | {
      mode: 'edit';
      lineId: string;
      item: MenuItemDto;
      initialOptionIds: string[];
      initialQuantity: number;
    };

export interface CartActionResult {
  ok: boolean;
  message: string;
}

export interface CartContextValue {
  summary: CartReconciliationSummary;
  isCartOpen: boolean;
  isSyncingMenu: boolean;
  hasLiveMenuSync: boolean;
  lastAnnouncement: string | null;
  customizationState: CustomizationModalState | null;
  openCart: (triggerElement?: HTMLElement | null) => void;
  closeCart: () => void;
  openAddCustomizer: (
    item: MenuItemDto,
    triggerElement?: HTMLElement | null,
  ) => void;
  openEditCustomizer: (
    lineId: string,
    item: MenuItemDto,
    initialOptionIds: string[],
    initialQuantity: number,
    triggerElement?: HTMLElement | null,
  ) => void;
  closeCustomizer: () => void;
  addItem: (
    item: MenuItemDto,
    selectedOptionIds: readonly string[],
    quantity: number,
  ) => CartActionResult;
  updateLineConfiguration: (
    lineId: string,
    item: MenuItemDto,
    selectedOptionIds: readonly string[],
    quantity: number,
  ) => CartActionResult;
  updateQuantity: (lineId: string, nextQuantity: number) => void;
  removeItem: (lineId: string) => void;
  clearCart: () => void;
  acknowledgePriceChanges: () => void;
  syncMenuCatalog: (items: readonly MenuItemDto[]) => void;
  clearAnnouncement: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}

const EMPTY_CART_ITEMS: readonly CartItem[] = [];
const cartListeners = new Set<() => void>();
let cachedRawValue: string | null | undefined;
let cachedItems: readonly CartItem[] = EMPTY_CART_ITEMS;

function notifyCartListeners(): void {
  for (const listener of cartListeners) {
    listener();
  }
}

export function subscribeCartStorage(listener: () => void): () => void {
  cartListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      cartListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CART_STORAGE_KEY) {
      cachedRawValue = undefined;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    cartListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function getCartServerSnapshot(): readonly CartItem[] {
  return EMPTY_CART_ITEMS;
}

export function getCartSnapshot(): readonly CartItem[] {
  if (typeof window === 'undefined') {
    return EMPTY_CART_ITEMS;
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedRawValue) {
      return cachedItems;
    }
    cachedRawValue = raw;
    if (!raw) {
      cachedItems = EMPTY_CART_ITEMS;
      return cachedItems;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = CartStorageSchema.safeParse(parsedJson);
    cachedItems = parsed.success ? parsed.data.items : EMPTY_CART_ITEMS;
    return cachedItems;
  } catch {
    cachedRawValue = null;
    cachedItems = EMPTY_CART_ITEMS;
    return cachedItems;
  }
}

export function writeStoredCart(items: readonly CartItem[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      cachedRawValue = null;
      cachedItems = EMPTY_CART_ITEMS;
    } else {
      const nextItems = [...items];
      const serialized = JSON.stringify({
        version: 1 as const,
        items: nextItems,
      });
      window.localStorage.setItem(CART_STORAGE_KEY, serialized);
      cachedRawValue = serialized;
      cachedItems = nextItems;
    }
  } catch {
    // Ignore storage quota / privacy mode write errors gracefully.
  }
  notifyCartListeners();
}
