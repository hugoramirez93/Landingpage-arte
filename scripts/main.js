(function () {
  const API = '/api';
  const grid = document.getElementById('galleryGrid');
  const modal = document.getElementById('productModal');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  const header = document.getElementById('siteHeader');
  const yearEl = document.getElementById('year');

  let allProducts = [];
  let currentFilter = 'all';
  let currentModalProduct = null;

  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Header scroll effect
  const onScroll = () => header?.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile nav
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      navToggle.classList.toggle('open', open);
      navToggle.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => {
        navLinks.classList.remove('open');
        navToggle.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      })
    );
  }

  // Reveal animations
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px -5% 0px' }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('visible'));
  }

  // Fetch products
  async function loadProducts() {
    try {
      const res = await fetch(`${API}/products`);
      if (!res.ok) throw new Error('Failed to load');
      allProducts = await res.json();
      render();
      updateHero();
    } catch (err) {
      console.error(err);
      grid.innerHTML = '<div class="empty-state">Could not load the collection. Please try again later.</div>';
    }
  }

  function updateHero() {
    const featured = allProducts.find((p) => p.featured) || allProducts[0];
    if (!featured) return;
    const img = document.getElementById('heroImage');
    const cap = document.getElementById('heroCaption');
    if (img && featured.imageUrl) {
      img.src = featured.imageUrl;
      img.alt = featured.name;
    }
    if (cap) {
      cap.querySelector('strong').textContent = featured.name;
      cap.querySelector('span').textContent = `${formatMoney(featured.priceCents, featured.currency)} · ${featured.featured ? 'Featured' : 'Available'}`;
    }
  }

  function render() {
    let items = allProducts;
    if (currentFilter === 'featured') items = items.filter((p) => p.featured);
    if (currentFilter === 'available') items = items.filter((p) => p.available);

    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">No paintings match this filter.</div>';
      return;
    }

    grid.innerHTML = items
      .map(
        (p) => `
        <article class="product-card reveal visible" data-id="${p.id}">
          <div class="product-card-image">
            ${p.featured ? '<span class="product-card-badge">Featured</span>' : ''}
            <img src="${escapeAttr(p.imageUrl || placeholderImage(p.name))}" alt="${escapeAttr(p.name)}" loading="lazy" />
          </div>
          <div class="product-card-body">
            <h3 class="product-card-name">${escapeHtml(p.name)}</h3>
            <p class="product-card-desc">${escapeHtml(p.description || '')}</p>
            <p class="product-card-price">${formatMoney(p.priceCents, p.currency)}</p>
            <button class="product-card-cta" data-action="view" data-id="${p.id}" type="button">View painting →</button>
          </div>
        </article>`
      )
      .join('');
  }

  // Filter buttons
  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      render();
    });
  });

  // Card / modal open
  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="view"]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const product = allProducts.find((p) => p.id === id);
    if (product) openModal(product);
  });

  function openModal(product) {
    currentModalProduct = product;
    document.getElementById('modalImage').src = product.imageUrl || placeholderImage(product.name);
    document.getElementById('modalImage').alt = product.name;
    document.getElementById('modalTitle').textContent = product.name;
    document.getElementById('modalPrice').textContent = formatMoney(product.priceCents, product.currency);
    document.getElementById('modalDescription').textContent = product.description || 'Original work, signed by the artist.';
    document.getElementById('qtyInput').value = 1;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    currentModalProduct = null;
  }

  document.getElementById('modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

  // Quantity
  const qtyInput = document.getElementById('qtyInput');
  document.getElementById('qtyMinus').addEventListener('click', () => setQty(Math.max(1, Number(qtyInput.value) - 1)));
  document.getElementById('qtyPlus').addEventListener('click', () => setQty(Math.min(10, Number(qtyInput.value) + 1)));
  qtyInput.addEventListener('change', () => setQty(Math.max(1, Math.min(10, Number(qtyInput.value) || 1))));
  function setQty(v) { qtyInput.value = v; }

  // Add to cart
  document.getElementById('modalAddToCart').addEventListener('click', () => {
    if (!currentModalProduct) return;
    const qty = Math.max(1, Number(qtyInput.value) || 1);
    Cart.add(currentModalProduct, qty);
    showToast(`Added to cart: ${currentModalProduct.name}`);
    closeModal();
  });

  // Buy now
  document.getElementById('modalBuyNow').addEventListener('click', () => {
    if (!currentModalProduct) return;
    const qty = Math.max(1, Number(qtyInput.value) || 1);
    Cart.add(currentModalProduct, qty);
    closeModal();
    window.location.href = '/cart.html';
  });

  // Auth nav
  fetch('/api/auth/me').then(r => r.json()).then(d => {
    const el = document.getElementById('navAccount');
    if (!el) return;
    if (d.authenticated) {
      el.textContent = d.role === 'admin' ? 'Dashboard' : 'My account';
      el.href = d.role === 'admin' ? '/admin/dashboard.html' : '/account/dashboard.html';
    }
  }).catch(() => {});

  // Helpers
  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s).replace(/`/g, '&#96;'); }
  function placeholderImage(name) {
    const text = encodeURIComponent((name || 'Painting').slice(0, 18));
    return `https://placehold.co/800x1000/efe9df/6b645b?text=${text}&font=playfair`;
  }

  loadProducts();
})();
