import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { formatPHP, toCents } from '../lib/money';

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

  // Compare the cart against fresh product data. Updates prices and stock,
// removes unavailable items, clamps quantities, and returns plain-English notes.
const syncWithProducts = (fresh) => {
  const byId = new Map(fresh.map((p) => [p.id, p]));
  const notes = [];
  const next = [];

  for (const i of items) {
    const p = byId.get(i.id);
    if (!p || p.stock < 1) {
      notes.push(`"${i.name}" is no longer available and was removed from your cart.`);
      continue;
    }
    const priceCents = toCents(p.price);
    let qty = i.qty;
    if (priceCents !== i.priceCents) {
      notes.push(`The price of "${i.name}" changed from ${formatPHP(i.priceCents)} to ${formatPHP(priceCents)}.`);
    }
    if (qty > p.stock) {
      notes.push(`Only ${p.stock} of "${i.name}" are left. Quantity reduced from ${qty} to ${p.stock}.`);
      qty = p.stock;
    }
    next.push({ ...i, name: p.name, priceCents, stock: p.stock, qty });
  }

  setItems(next);
  return notes;
};

  const totalCents = useMemo(
    () => items.reduce((sum, i) => sum + i.priceCents * i.qty, 0),
    [items]
  );
  const count = useMemo(() => items.reduce((n, i) => n + i.qty, 0), [items]);

  const value = { items, addItem, setQty, removeItem, clearCart, syncWithProducts, totalCents, count };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);