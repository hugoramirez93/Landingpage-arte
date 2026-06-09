(function () {
  const API = '/api';
  const fmt = (cents, cur = 'EUR') => {
    const v = (cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const s = { EUR: '€', USD: '$', GBP: '£' }[cur.toUpperCase()] || '';
    return cur.toUpperCase() === 'EUR' ? `${s}${v}` : `${s}${v}`;
  };

  let products = [];
  let editingId = null;
  let search = '';
  let filter = 'all';

  // Auth guard
  fetch(`${API}/auth/me`, { credentials: 'include' })
    .then((r) => r.json())
    .then((d) => {
      if (!d.authenticated || d.role !== 'admin') {
        location.href = '/admin/login.html';
      } else {
        document.getElementById('userName').textContent = d.username || 'Admin';
        document.getElementById('userAvatar').textContent = (d.username || 'A')[0].toUpperCase();
        load();
      }
    })
    .catch(() => { location.href = '/admin/login.html'; });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' });
    location.href = '/admin/login.html';
  });

  // Mobile menu
  const menuToggle = document.getElementById('menuToggle');
  const sidebar = document.getElementById('sidebar');
  if (menuToggle) {
    menuToggle.addEventListener('click', () => sidebar.classList.toggle('open'));
  }

  // Search & filter
  document.getElementById('searchInput').addEventListener('input', (e) => {
    search = e.target.value.toLowerCase().trim();
    render();
  });
  document.querySelectorAll('.filter-pill').forEach((p) => {
    p.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach((x) => x.classList.remove('active'));
      p.classList.add('active');
      filter = p.dataset.filter;
      render();
    });
  });

  // Modal
  const modal = document.getElementById('productModal');
  const form = document.getElementById('productForm');
  const addBtn = document.getElementById('addProductBtn');
  const closeBtn = document.getElementById('modalClose');
  const cancelBtn = document.getElementById('cancelBtn');
  const modalTitle = document.getElementById('modalTitle');

  function openModal(product) {
    editingId = product?.id || null;
    modalTitle.textContent = product ? 'Edit painting' : 'New painting';
    form.reset();
    clearErrors();
    clearImagePreview();
    if (product) {
      form.name.value = product.name;
      form.description.value = product.description || '';
      form.price.value = (product.priceCents / 100).toFixed(2);
      form.currency.value = (product.currency || 'eur').toLowerCase();
      form.imageUrl.value = product.imageUrl || '';
      form.available.checked = !!product.available;
      form.featured.checked = !!product.featured;
      if (product.imageUrl) showImagePreview(product.imageUrl);
    } else {
      form.available.checked = true;
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    setTimeout(() => form.name.focus(), 50);
  }
  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    editingId = null;
  }
  addBtn.addEventListener('click', () => openModal());
  closeBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

  // Image upload
  const fileInput = document.getElementById('imageFile');
  const uploader = document.getElementById('imageUploader');
  const imageUrlInput = document.getElementById('imageUrl');
  const previewWrap = document.getElementById('imagePreview');
  const previewImg = document.getElementById('imagePreviewImg');
  const previewText = document.getElementById('imagePreviewText');
  const clearImageBtn = document.getElementById('clearImage');

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) uploadImage(file);
  });
  ['dragenter', 'dragover'].forEach((ev) => uploader.addEventListener(ev, (e) => {
    e.preventDefault();
    uploader.classList.add('dragging');
  }));
  ['dragleave', 'drop'].forEach((ev) => uploader.addEventListener(ev, (e) => {
    e.preventDefault();
    uploader.classList.remove('dragging');
  }));
  uploader.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) uploadImage(file);
  });

  async function uploadImage(file) {
    if (file.size > 8 * 1024 * 1024) return toast('File too large (max 8 MB)', 'error');
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await fetch(`${API}/upload/image`, { method: 'POST', body: fd, credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      imageUrlInput.value = data.url;
      showImagePreview(data.url);
      toast('Image uploaded', 'success');
    } catch (err) {
      toast(err.message || 'Upload failed', 'error');
    }
  }

  imageUrlInput.addEventListener('input', () => {
    if (imageUrlInput.value) showImagePreview(imageUrlInput.value);
    else clearImagePreview();
  });
  clearImageBtn.addEventListener('click', () => {
    imageUrlInput.value = '';
    clearImagePreview();
    fileInput.value = '';
  });

  function showImagePreview(url) {
    if (!url) return clearImagePreview();
    previewImg.src = url;
    previewImg.alt = 'Preview';
    previewText.textContent = url;
    previewWrap.hidden = false;
  }
  function clearImagePreview() {
    previewWrap.hidden = true;
    previewImg.src = '';
    previewText.textContent = '';
  }

  // Validation
  function clearErrors() {
    form.querySelectorAll('.error').forEach((e) => e.textContent = '');
    form.querySelectorAll('input, textarea').forEach((e) => e.classList.remove('invalid'));
  }
  function setError(field, msg) {
    const errEl = form.querySelector(`[data-error="${field}"]`);
    const input = form.querySelector(`[name="${field}"]`);
    if (errEl) errEl.textContent = msg;
    if (input) input.classList.add('invalid');
  }
  function validate() {
    clearErrors();
    let ok = true;
    if (!form.name.value.trim()) { setError('name', 'Name is required'); ok = false; }
    else if (form.name.value.length > 200) { setError('name', 'Maximum 200 characters'); ok = false; }
    if (form.description.value.length > 5000) { setError('description', 'Maximum 5000 characters'); ok = false; }
    const price = Number(form.price.value);
    if (!Number.isFinite(price) || price < 0) { setError('price', 'Price must be a positive number'); ok = false; }
    if (form.imageUrl.value && !/^https?:\/\/|\/uploads\//i.test(form.imageUrl.value)) {
      setError('imageUrl', 'Must be a valid http(s) URL or an /uploads/ path');
      ok = false;
    }
    return ok;
  }

  // Submit
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const saveBtn = document.getElementById('saveBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';

    const payload = {
      name: form.name.value.trim(),
      description: form.description.value.trim(),
      price: Number(form.price.value),
      currency: form.currency.value,
      imageUrl: form.imageUrl.value.trim(),
      available: form.available.checked,
      featured: form.featured.checked,
    };

    try {
      const url = editingId ? `${API}/products/${editingId}` : `${API}/products`;
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.errors) data.errors.forEach((er) => setError(er.path || 'name', er.msg));
        else toast(data.error || 'Could not save', 'error');
        return;
      }
      toast(editingId ? 'Painting updated' : 'Painting created', 'success');
      closeModal();
      await load();
    } catch (err) {
      toast('Network error', 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save painting';
    }
  });

  // Load & render
  async function load() {
    try {
      const res = await fetch(`${API}/products?all=1`);
      products = await res.json();
      updateStats();
      render();
    } catch (err) {
      toast('Could not load products', 'error');
    }
  }

  function updateStats() {
    document.getElementById('statTotal').textContent = products.length;
    document.getElementById('statAvailable').textContent = products.filter((p) => p.available).length;
    document.getElementById('statFeatured').textContent = products.filter((p) => p.featured).length;
    const cents = products.reduce((s, p) => s + (p.available ? p.priceCents : 0), 0);
    document.getElementById('statValue').textContent = fmt(cents, 'EUR');
    document.getElementById('subtitle').textContent = `${products.length} painting${products.length === 1 ? '' : 's'} in the collection`;
  }

  function render() {
    const body = document.getElementById('productsBody');
    let list = products;
    if (filter === 'available') list = list.filter((p) => p.available);
    if (filter === 'featured') list = list.filter((p) => p.featured);
    if (filter === 'unavailable') list = list.filter((p) => !p.available);
    if (search) list = list.filter((p) => p.name.toLowerCase().includes(search) || (p.description || '').toLowerCase().includes(search));

    if (!list.length) {
      body.innerHTML = '<tr><td colspan="4" class="empty-row">No paintings match the current filter.</td></tr>';
      return;
    }

    body.innerHTML = list.map((p) => `
      <tr>
        <td>
          <div class="product-cell">
            <div class="product-thumb">
              <img src="${escapeAttr(p.imageUrl || '')}" alt="" loading="lazy" onerror="this.style.display='none'" />
            </div>
            <div>
              <div class="product-name">${escapeHtml(p.name)}</div>
              <div class="product-desc">${escapeHtml(p.description || '')}</div>
            </div>
          </div>
        </td>
        <td style="font-weight: 600;">${fmt(p.priceCents, p.currency)}</td>
        <td>
          ${p.featured ? '<span class="badge badge-gold">Featured</span> ' : ''}
          ${p.available ? '<span class="badge badge-success">Available</span>' : '<span class="badge badge-muted">Hidden</span>'}
        </td>
        <td>
          <div class="row-actions" style="justify-content: flex-end;">
            <button class="icon-btn" data-action="edit" data-id="${p.id}" title="Edit" aria-label="Edit">
              <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
            <button class="icon-btn" data-action="toggle" data-id="${p.id}" title="${p.available ? 'Hide' : 'Show'}" aria-label="Toggle availability">
              <svg viewBox="0 0 24 24">${p.available ? '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>' : '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'}</svg>
            </button>
            <button class="icon-btn danger" data-action="delete" data-id="${p.id}" title="Delete" aria-label="Delete">
              <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  document.getElementById('productsBody').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;
    const product = products.find((p) => p.id === id);
    if (!product) return;

    if (action === 'edit') {
      openModal(product);
    } else if (action === 'toggle') {
      try {
        const res = await fetch(`${API}/products/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ available: !product.available }),
        });
        if (!res.ok) throw new Error();
        toast(product.available ? 'Hidden from gallery' : 'Listed in gallery', 'success');
        await load();
      } catch { toast('Could not update', 'error'); }
    } else if (action === 'delete') {
      if (!confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
      try {
        const res = await fetch(`${API}/products/${id}`, { method: 'DELETE', credentials: 'include' });
        if (!res.ok && res.status !== 204) throw new Error();
        toast('Painting deleted', 'success');
        await load();
      } catch { toast('Could not delete', 'error'); }
    }
  });

  // Toast
  function toast(msg, type = '') {
    const stack = document.getElementById('toastStack');
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 200ms';
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function escapeAttr(s) { return escapeHtml(s); }
})();
