(function () {
  const content = document.getElementById('cartContent');
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  function render() {
    const items = Cart.getItems();
    if (!items.length) {
      content.innerHTML = `
        <div class="empty-cart">
          <h2 class="serif" style="font-size: 2rem;">Your cart is empty</h2>
          <p>Discover the collection and find a piece that speaks to you.</p>
          <a href="/" class="btn btn-primary">Browse the collection</a>
        </div>`;
      return;
    }

    const currency = items[0].currency;
    const subtotal = items.reduce((s, i) => s + i.priceCents * i.quantity, 0);
    const shipping = 0;
    const total = subtotal + shipping;

    content.innerHTML = `
      <div class="cart-layout">
        <div class="cart-list">
          ${items.map((i) => `
            <div class="cart-item">
              <div class="cart-item-image">
                <img src="${escapeAttr(i.imageUrl || '')}" alt="${escapeAttr(i.name)}" />
              </div>
              <div class="cart-item-info">
                <h3>${escapeHtml(i.name)}</h3>
                <p class="unit-price">${formatMoney(i.priceCents, i.currency)} each</p>
                <div class="qty-control" style="margin-top: 12px;">
                  <button data-action="dec" data-id="${i.id}" type="button" aria-label="Decrease">−</button>
                  <input type="number" min="1" max="99" value="${i.quantity}" data-id="${i.id}" data-action="set" />
                  <button data-action="inc" data-id="${i.id}" type="button" aria-label="Increase">+</button>
                </div>
              </div>
              <div class="cart-item-actions">
                <div class="cart-item-subtotal">${formatMoney(i.priceCents * i.quantity, i.currency)}</div>
                <button class="remove-btn" data-action="remove" data-id="${i.id}" type="button">Remove</button>
              </div>
            </div>
          `).join('')}
        </div>
        <aside class="cart-summary">
          <h3>Order summary</h3>
          <div class="summary-row"><span>Subtotal</span><span>${formatMoney(subtotal, currency)}</span></div>
          <div class="summary-row"><span>Shipping</span><span>Calculated at checkout</span></div>
          <div class="summary-row total"><span>Total</span><span>${formatMoney(total, currency)}</span></div>
          <p class="summary-note">Secure payment powered by Stripe. You will be redirected to complete your purchase.</p>
          <button class="btn btn-primary btn-block btn-lg" id="checkoutBtn" type="button">Proceed to checkout</button>
          <a href="/" class="btn btn-ghost btn-block" style="margin-top: 12px;">Continue browsing</a>
        </aside>
      </div>`;
  }

  content.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const id = Number(target.dataset.id);
    const items = Cart.getItems();
    const item = items.find((i) => i.id === id);
    if (!item) return;
    if (target.dataset.action === 'inc') Cart.update(id, item.quantity + 1);
    if (target.dataset.action === 'dec') Cart.update(id, item.quantity - 1);
    if (target.dataset.action === 'remove') { Cart.remove(id); showToast('Removed from cart'); }
    render();
  });

  content.addEventListener('change', (e) => {
    if (e.target.dataset?.action === 'set') {
      Cart.update(Number(e.target.dataset.id), Number(e.target.value));
      render();
    }
  });

  content.addEventListener('click', async (e) => {
    if (e.target.id !== 'checkoutBtn') return;
    const items = Cart.getItems();
    if (!items.length) return;
    const btn = e.target;
    btn.disabled = true;
    btn.textContent = 'Redirecting…';
    try {
      const res = await fetch('/api/checkout/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ id: i.id, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout failed');
      Cart.clear();
      window.location.href = data.url;
    } catch (err) {
      showToast(err.message || 'Could not start checkout');
      btn.disabled = false;
      btn.textContent = 'Proceed to checkout';
    }
  });

  function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function escapeAttr(s) { return escapeHtml(s); }

  render();
  document.addEventListener('cart:updated', render);
})();
