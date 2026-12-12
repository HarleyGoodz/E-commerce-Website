import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { toCents } from '../lib/money';

const CartContext = createContext(null);
const STORAGE_KEY = 'cart_v1';

function loadCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const isValidQty = (q) => Number.isInteger(q) && q >= 1;

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable: cart just won't persist */
    }
  }, [items]);

  // product comes straight from Supabase (price is a number like 85.5)
  const addItem = (product, qty = 1) => {
    const q = Number(qty);
    if (!isValidQty(q)) return { ok: false, message: 'Quantity must be a whole number of at least 1.' };
    if (product.stock < 1) return { ok: false, message: 'This item is out of stock.' };

    const existing = items.find((i) => i.id === product.id);
    const newQty = (existing ? existing.qty : 0) + q;
    if (newQty > product.stock) {
      return { ok: false, message: `Only ${product.stock} in stock.` };
    }

    const line = {
      id: product.id,
      name: product.name,
      image_url: product.image_url,
      priceCents: toCents(product.price),
      stock: product.stock,
      qty: newQty,
    };
    // Same product again => update the existing line, never a duplicate
    setItems((prev) =>
      existing ? prev.map((i) => (i.id === product.id ? line : i)) : [...prev, line]
    );
    return { ok: true };
  };

  const setQty = (id, qty) => {
    const q = Number(qty);
    const item = items.find((i) => i.id === id);
    if (!item) return { ok: false, message: 'Item not found.' };
    if (!isValidQty(q)) return { ok: false, message: 'Quantity must be a whole number of at least 1.' };
    if (q > item.stock) return { ok: false, message: `Only ${item.stock} in stock.` };
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, qty: q } : i)));
    return { ok: true };
  };

  const removeItem = (id) => setItems((prev) => prev.filter((i) => i.id !== id));
  const clearCart = () => setItems([]);

  const totalCents = useMemo(
    () => items.reduce((sum, i) => sum + i.priceCents * i.qty, 0),
    [items]
  );
  const count = useMemo(() => items.reduce((n, i) => n + i.qty, 0), [items]);

  const value = { items, addItem, setQty, removeItem, clearCart, totalCents, count };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);