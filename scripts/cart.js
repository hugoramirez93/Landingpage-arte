// Persistent cart using localStorage
(function () {
  const STORAGE_KEY = 'atelier.cart.v1';

  function read() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function write(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    document.dispatchEvent(new CustomEvent('cart:updated', { detail: { items } }));
  }

  const Cart = {
    getItems() { return read(); },

    add(product, quantity = 1) {
      const items = read();
      const existing = items.find((i) => i.id === product.id);
      if (existing) {
        existing.quantity = Math.min(99, existing.quantity + quantity);
      } else {
        items.push({
          id: product.id,
          name: product.name,
          priceCents: product.priceCents,
          currency: product.currency || 'EUR',
          imageUrl: product.imageUrl,
          quantity: Math.max(1, Math.min(99, quantity)),
        });
      }
      write(items);
    },

    remove(id) {
      write(read().filter((i) => i.id !== id));
    },

    update(id, quantity) {
      const qty = parseInt(quantity, 10);
      if (!Number.isFinite(qty) || qty < 1) {
        this.remove(id);
        return;
      }
      const items = read();
      const item = items.find((i) => i.id === id);
      if (item) {
        item.quantity = Math.min(99, qty);
        write(items);
      }
    },

    clear() { write([]); },

    count() { return read().reduce((s, i) => s + i.quantity, 0); },

    subtotalCents() { return read().reduce((s, i) => s + i.priceCents * i.quantity, 0); },

    currency() {
      const items = read();
      return items[0]?.currency || 'EUR';
    },
  };

  window.Cart = Cart;

  function updateBadge() {
    const el = document.getElementById('cartCount');
    if (!el) return;
    const c = Cart.count();
    if (c > 0) {
      el.textContent = c;
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }
  document.addEventListener('cart:updated', updateBadge);
  document.addEventListener('DOMContentLoaded', updateBadge);
})();

function formatMoney(cents, currency = 'EUR') {
  const value = (cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const symbols = { EUR: '€', USD: '$', GBP: '£' };
  const symbol = symbols[currency.toUpperCase()] || '';
  return currency.toUpperCase() === 'EUR' ? `${symbol}${value}` : `${symbol}${value}`;
}

function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2400);
}
