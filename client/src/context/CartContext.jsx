import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '../data/brand.js';

const CartContext = createContext(null);
const CART_KEY = 'thanima_cart';

function readCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item && item.productId && item.price >= 0) : [];
  } catch {
    return [];
  }
}

export function lineKey(item) {
  return `${item.productId}__${item.size}__${item.color}`;
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable — cart simply stays in memory */
    }
  }, [items]);

  // Reconcile the cached cart once on mount against live product data so
  // prices, stock and deleted/sold-out items stay accurate. Fail silently when
  // offline or when the API is unreachable.
  const revalidatedRef = useRef(false);
  useEffect(() => {
    if (revalidatedRef.current || items.length === 0) return;
    revalidatedRef.current = true;
    api
      .get('/products?limit=48')
      .then((data) => {
        const liveProducts = new Map(
          (data.products || []).map((product) => [String(product.id || product._id), product])
        );
        setItems((prev) =>
          prev.flatMap((item) => {
            const live = liveProducts.get(String(item.productId));
            if (!live) return [];
            const stockCount = Number(live.stockCount ?? 0);
            if (live.inStock === false || stockCount <= 0) return [];
            const quantity = Math.min(Math.max(1, Number(item.quantity) || 1), stockCount);
            return [
              {
                ...item,
                name: live.name,
                shortName: live.shortName || live.name,
                image: live.image,
                price: Number(live.price),
                compareAtPrice: live.compareAtPrice ?? null,
                stockCount,
                quantity,
              },
            ];
          })
        );
      })
      .catch(() => {
        /* offline or API unavailable — keep the cached cart as-is */
      });
  }, []);

  useEffect(() => {
    document.body.classList.toggle('no-scroll', isOpen);
    return () => document.body.classList.remove('no-scroll');
  }, [isOpen]);

  const addItem = useCallback((product, { size, color, quantity = 1 } = {}) => {
    const productId = String(product.id || product._id);
    const chosenSize = size || product.sizes?.[0] || '5.5m Saree';
    const chosenColor = color || product.colors?.[0]?.name || '';
    const stockCap = Math.max(1, Number(product.stockCount ?? 10));
    const key = `${productId}__${chosenSize}__${chosenColor}`;

    setItems((prev) => {
      const existing = prev.find((item) => lineKey(item) === key);
      if (existing) {
        return prev.map((item) =>
          lineKey(item) === key
            ? { ...item, quantity: Math.min(stockCap, item.quantity + quantity), stockCount: stockCap }
            : item
        );
      }
      return [
        ...prev,
        {
          productId,
          slug: product.slug,
          name: product.name,
          shortName: product.shortName || product.name,
          image: product.image,
          price: Number(product.price),
          compareAtPrice: product.compareAtPrice ?? null,
          size: chosenSize,
          color: chosenColor,
          quantity: Math.min(stockCap, Math.max(1, quantity)),
          stockCount: stockCap,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((key, nextQuantity) => {
    setItems((prev) => {
      if (nextQuantity <= 0) return prev.filter((item) => lineKey(item) !== key);
      return prev.map((item) => {
        if (lineKey(item) !== key) return item;
        const cap = Math.max(1, Number(item.stockCount ?? 10));
        return { ...item, quantity: Math.min(cap, Math.max(1, nextQuantity)) };
      });
    });
  }, []);

  const removeItem = useCallback((key) => {
    setItems((prev) => prev.filter((item) => lineKey(item) !== key));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const toggleCart = useCallback(() => setIsOpen((open) => !open), []);

  const { subtotal, shippingFee, total, count } = useMemo(() => {
    const sub = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    const fee = sub === 0 ? 0 : sub >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const qty = items.reduce((sum, item) => sum + Number(item.quantity), 0);
    return { subtotal: sub, shippingFee: fee, total: sub + fee, count: qty };
  }, [items]);

  const amountForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  const value = useMemo(
    () => ({
      items,
      count,
      subtotal,
      shippingFee,
      total,
      amountForFreeShipping,
      isOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      openCart,
      closeCart,
      toggleCart,
    }),
    [
      items,
      count,
      subtotal,
      shippingFee,
      total,
      amountForFreeShipping,
      isOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      openCart,
      closeCart,
      toggleCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside a CartProvider');
  return ctx;
}

export default CartContext;
