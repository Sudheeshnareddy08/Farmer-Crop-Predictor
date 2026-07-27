/* ============================================================
   admin.js  –  Admin panel: dashboard, products, analysis
   ============================================================ */

let allProducts = [];
let selectedAnalysisProduct = null;
let deleteTargetId = null;

// ── Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  updateTime();
  setInterval(updateTime, 1000);
  setupImageUpload(document.getElementById('img-zone'));
  loadDashboard();
});

function updateTime() {
  const el = document.getElementById('topbar-time');
  if (el) el.textContent = new Date().toLocaleTimeString();
}

// ── Navigation ────────────────────────────────────────────
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`section-${name}`).classList.add('active');

  // Mark active nav item by data-section attribute
  const navItem = document.querySelector(`.nav-item[data-section="${name}"]`);
  if (navItem) navItem.classList.add('active');

  const titles = {
    'dashboard':   'Dashboard',
    'products':    'All Products',
    'add-product': 'Add Product',
    'analysis':    'Review Analysis',
  };
  document.getElementById('topbar-title').textContent = titles[name] || name;

  if (name === 'dashboard')   loadDashboard();
  if (name === 'products')    loadProductsTable();
  if (name === 'analysis')    loadAnalysisProducts();
}

// ── Dashboard ─────────────────────────────────────────────
async function loadDashboard() {
  const data = await apiFetch('/api/dashboard');
  if (!data.success) { showToast('Failed to load dashboard', 'error'); return; }
  const s = data.stats;
  document.getElementById('stat-products').textContent = s.total_products;
  document.getElementById('stat-reviews').textContent  = s.total_reviews;
  document.getElementById('stat-users').textContent    = s.total_users;
  document.getElementById('stat-positive').textContent = s.positive;
  document.getElementById('stat-negative').textContent = s.negative;
  drawSentimentChart(s.positive, s.negative);

  const el = document.getElementById('poor-products-list');
  if (!s.poor_products.length) {
    el.innerHTML = `<div class="empty-state" style="padding:30px 0">
      <div class="empty-icon">✅</div><p>All products performing well</p></div>`;
  } else {
    el.innerHTML = s.poor_products.map(p => `
      <div class="flex gap-8 mb-8" style="align-items:center;background:var(--warning-bg);
        border:1px solid rgba(245,166,35,0.3);border-radius:var(--radius-sm);padding:10px 14px">
        <span style="font-size:18px">⚠</span>
        <div style="flex:1">
          <div style="font-size:14px;font-weight:500">${p.name}</div>
          <div style="font-size:12px;color:var(--text-muted)">Avg: ${p.avg_rating.toFixed(1)}★ · ${p.total_reviews} reviews</div>
        </div>
        <button class="btn btn-sm btn-outline" onclick="goAnalyse(${p.product_id},'${p.name}')">Analyse</button>
      </div>`).join('');
  }
}

function drawSentimentChart(positive, negative) {
  const canvas = document.getElementById('sentiment-chart');
  if (!canvas) return;
  const ctx   = canvas.getContext('2d');
  const total = positive + negative || 1;
  const cx = canvas.width/2, cy = canvas.height/2, r = 75, inner = 48;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const segs = [
    { value: positive/total, color: '#22c98a', label: 'Positive', count: positive },
    { value: negative/total, color: '#ff5370', label: 'Negative', count: negative },
  ];
  let start = -Math.PI/2;
  segs.forEach(d => {
    const end = start + d.value * 2 * Math.PI;
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,r,start,end);
    ctx.closePath(); ctx.fillStyle = d.color; ctx.fill();
    start = end;
  });
  ctx.beginPath(); ctx.arc(cx,cy,inner,0,2*Math.PI);
  ctx.fillStyle = '#181c27'; ctx.fill();
  ctx.fillStyle = '#f0f2ff'; ctx.font = 'bold 20px DM Serif Display,serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(positive+negative, cx, cy-6);
  ctx.font = '11px DM Sans,sans-serif'; ctx.fillStyle = '#8b95c0';
  ctx.fillText('Reviews', cx, cy+14);

  const legend = document.getElementById('sentiment-legend');
  if (legend) legend.innerHTML = segs.map(d => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${d.color}"></div>
      <span>${d.label}: <strong>${d.count}</strong> (${((d.count/total)*100).toFixed(1)}%)</span>
    </div>`).join('');
}

// ── Products Table ────────────────────────────────────────
async function loadProductsTable() {
  const data = await apiFetch('/api/products');
  if (!data.success) { showToast('Failed to load products','error'); return; }
  allProducts = data.products;
  renderProductsTable(allProducts);
}

function renderProductsTable(products) {
  const tbody = document.getElementById('products-table-body');
  if (!products.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--text-muted)">No products found</td></tr>`;
    return;
  }
  tbody.innerHTML = products.map(p => `
    <tr>
      <td>
        <div class="product-thumb">
          ${p.image_path
            ? `<img src="${p.image_path}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:6px"
                 onerror="this.outerHTML='<span style=font-size:20px>📦</span>'">`
            : '<span style="font-size:20px">📦</span>'}
        </div>
      </td>
      <td>
        <div style="font-weight:500">${p.name}</div>
        <div class="text-sm text-muted" style="max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
          ${p.description || '—'}
        </div>
      </td>
      <td>${p.total_reviews || 0}</td>
      <td><span style="color:var(--star-fill)">★</span> ${parseFloat(p.avg_rating||0).toFixed(1)}</td>
      <td>
        <div class="flex gap-8">
          <button class="btn btn-sm btn-outline" onclick="openEditModal(${p.product_id})">✏ Edit</button>
          <button class="btn btn-sm btn-outline" onclick="goAnalyse(${p.product_id},'${p.name}')">🔍 Analyse</button>
          <button class="btn btn-sm btn-danger"  onclick="openDeleteModal(${p.product_id},'${p.name}')">🗑</button>
        </div>
      </td>
    </tr>`).join('');
}

function filterProductsTable() {
  const q = document.getElementById('prod-search').value.toLowerCase();
  renderProductsTable(allProducts.filter(p =>
    p.name.toLowerCase().includes(q) || (p.description||'').toLowerCase().includes(q)));
}

// ── Add Product ───────────────────────────────────────────
async function submitProduct(e) {
  e.preventDefault();
  const btn = document.getElementById('submit-product-btn');
  btn.disabled = true; btn.innerHTML = '<span class="loader"></span>';

  const fd = new FormData();
  fd.append('name',        document.getElementById('p-name').value);
  fd.append('description', document.getElementById('p-desc').value);
  const img = document.getElementById('p-image');
  if (img.files[0]) fd.append('image', img.files[0]);

  const data = await apiFetch('/api/products', { method:'POST', body: fd });
  btn.disabled = false; btn.innerHTML = '<span>💾</span> Save Product';

  if (data.success) {
    showToast('Product added!', 'success');
    resetProductForm();
    showSection('products');
  } else {
    showToast(data.error || 'Failed to add product', 'error');
  }
}

function resetProductForm() {
  document.getElementById('product-form').reset();
  const wrap = document.getElementById('img-preview-wrap');
  if (wrap) wrap.classList.remove('visible');
  const icon = document.querySelector('#img-zone .upload-icon');
  const text = document.querySelector('#img-zone .upload-text');
  if (icon) icon.style.display = '';
  if (text) text.textContent = 'Click or drag image here';
  const zone = document.getElementById('img-zone');
  if (zone) { zone._uploadSetup = false; setupImageUpload(zone); }
  document.getElementById('add-product-title').textContent = 'Add New Product';
}

// ── Edit Product ──────────────────────────────────────────
async function openEditModal(id) {
  const data = await apiFetch(`/api/products/${id}`);
  if (!data.success) { showToast('Failed to load product','error'); return; }
  const p = data.product;
  document.getElementById('em-id').value   = p.product_id;
  document.getElementById('em-name').value = p.name;
  document.getElementById('em-desc').value = p.description || '';
  const zone = document.getElementById('em-img-zone');
  if (zone) { zone._uploadSetup = false; setupImageUpload(zone); }
  openModal('edit-modal');
}

async function submitEditProduct(e) {
  e.preventDefault();
  const id = document.getElementById('em-id').value;
  const fd = new FormData();
  fd.append('name',        document.getElementById('em-name').value);
  fd.append('description', document.getElementById('em-desc').value);
  const img = document.getElementById('em-image');
  if (img && img.files[0]) fd.append('image', img.files[0]);

  const data = await apiFetch(`/api/products/${id}`, { method:'PUT', body: fd });
  if (data.success) {
    showToast('Product updated!','success');
    closeModal('edit-modal');
    loadProductsTable();
  } else {
    showToast(data.error || 'Update failed','error');
  }
}

// ── Delete Product ────────────────────────────────────────
function openDeleteModal(id, name) {
  deleteTargetId = id;
  document.getElementById('delete-product-name').textContent = name;
  openModal('delete-modal');
}

async function doDeleteProduct() {
  if (!deleteTargetId) return;
  const data = await apiFetch(`/api/products/${deleteTargetId}`, { method:'DELETE' });
  if (data.success) {
    showToast('Product deleted','success');
    closeModal('delete-modal');
    deleteTargetId = null;
    loadProductsTable();
    selectedAnalysisProduct = null;
    document.getElementById('analysis-results').style.display = 'none';
    document.getElementById('analysis-placeholder').style.display = '';
  } else {
    showToast(data.error || 'Delete failed','error');
  }
}

function confirmDeleteProduct() {
  if (selectedAnalysisProduct)
    openDeleteModal(selectedAnalysisProduct.product_id, selectedAnalysisProduct.name);
}

// ── Analysis ──────────────────────────────────────────────
async function loadAnalysisProducts() {
  const data = await apiFetch('/api/products');
  if (!data.success) return;
  allProducts = data.products;
  const sel = document.getElementById('analysis-select');
  sel.innerHTML = '<option value="">— Choose product —</option>' +
    allProducts.map(p => `<option value="${p.product_id}">${p.name}</option>`).join('');
}

function filterAnalysisDropdown() {
  const q  = document.getElementById('analysis-search').value.toLowerCase();
  const dd = document.getElementById('analysis-dropdown');
  if (!q) { dd.classList.remove('open'); return; }
  const matches = allProducts.filter(p => p.name.toLowerCase().includes(q));
  dd.innerHTML = matches.length
    ? matches.map(p => `<div class="dropdown-item" onclick="selectProductForAnalysis(${p.product_id})">📦 ${p.name}</div>`).join('')
    : '<div class="dropdown-item text-muted">No matches</div>';
  dd.classList.add('open');
}

document.addEventListener('click', e => {
  if (!e.target.closest('#analysis-search') && !e.target.closest('#analysis-dropdown'))
    document.getElementById('analysis-dropdown')?.classList.remove('open');
});

async function selectProductForAnalysis(id) {
  if (!id) return;
  const product = allProducts.find(p => p.product_id == id);
  if (!product) return;
  selectedAnalysisProduct = product;
  document.getElementById('analysis-search').value = product.name;
  document.getElementById('analysis-select').value = id;
  document.getElementById('analysis-dropdown').classList.remove('open');

  const data = await apiFetch(`/api/analytics/${id}`);
  if (!data.success) { showToast('Failed to load analytics','error'); return; }
  renderAnalytics(data.analytics, id);
}

function goAnalyse(id, name) {
  showSection('analysis');
  setTimeout(() => selectProductForAnalysis(id), 300);
}

function renderAnalytics(a, productId) {
  document.getElementById('analysis-results').style.display = '';
  document.getElementById('analysis-placeholder').style.display = 'none';

  const warnEl = document.getElementById('analysis-warning');
  if (a.warning) {
    warnEl.style.display = '';
    document.getElementById('warning-detail').textContent =
      `Average rating: ${a.avg_rating}★ | Negative reviews: ${a.neg_pct}%`;
  } else {
    warnEl.style.display = 'none';
  }

  document.getElementById('anal-avg-rating').textContent = a.avg_rating.toFixed(1);
  document.getElementById('anal-stars').innerHTML        = renderStars(Math.round(a.avg_rating));
  document.getElementById('anal-total').textContent      = `${a.total} review${a.total !== 1 ? 's' : ''}`;

  const maxCount = Math.max(...Object.values(a.star_counts), 1);
  document.getElementById('star-bars').innerHTML = [5,4,3,2,1].map(n => {
    const count = a.star_counts[n] || 0;
    const pct   = Math.round((count/maxCount)*100);
    return `<div class="bar-row">
      <div class="bar-label">${n}★</div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:var(--star-fill)"></div></div>
      <div class="bar-count">${count}</div>
    </div>`;
  }).join('');

  drawAnalDonut(a.positive, a.negative, a.total);

  document.getElementById('star-filter-btns').innerHTML =
    [1,2,3,4,5].map(n => `
      <button class="star-filter-btn" onclick="loadReviewsByRating(${productId},${n},this)">
        ⭐${n} <span class="count-pill">${a.star_counts[n]||0}</span>
      </button>`).join('') +
    `<button class="star-filter-btn" onclick="loadReviewsByRating(${productId},'',this)">
       All <span class="count-pill">${a.total}</span>
     </button>`;
}

function drawAnalDonut(positive, negative, total) {
  const canvas = document.getElementById('anal-donut');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const cx=100,cy=100,r=75,inner=48;

  if (!total) {
    ctx.beginPath(); ctx.arc(cx,cy,r,0,2*Math.PI);
    ctx.fillStyle='#2a3050'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx,cy,inner,0,2*Math.PI);
    ctx.fillStyle='#181c27'; ctx.fill();
    return;
  }

  const segs = [
    { value: positive/total, color:'#22c98a', label:'Positive', count: positive },
    { value: negative/total, color:'#ff5370', label:'Negative', count: negative },
  ];
  let start = -Math.PI/2;
  segs.forEach(d => {
    const end = start + d.value*2*Math.PI;
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,r,start,end);
    ctx.closePath(); ctx.fillStyle=d.color; ctx.fill();
    start=end;
  });
  ctx.beginPath(); ctx.arc(cx,cy,inner,0,2*Math.PI);
  ctx.fillStyle='#181c27'; ctx.fill();

  const posPct = Math.round((positive/total)*100);
  ctx.fillStyle='#f0f2ff'; ctx.font='600 16px DM Sans,sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(`${posPct}%`, cx, cy-6);
  ctx.font='11px DM Sans,sans-serif'; ctx.fillStyle='#22c98a';
  ctx.fillText('Positive', cx, cy+12);

  const legend = document.getElementById('anal-sentiment-legend');
  if (legend) legend.innerHTML = segs.map(d=>`
    <div class="legend-item">
      <div class="legend-dot" style="background:${d.color}"></div>
      <span>${d.label}: <strong>${d.count}</strong> (${total?((d.count/total)*100).toFixed(1):0}%)</span>
    </div>`).join('');
}

async function loadReviewsByRating(productId, rating, btn) {
  document.querySelectorAll('.star-filter-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const url  = rating ? `/api/reviews/${productId}?rating=${rating}` : `/api/reviews/${productId}`;
  const data = await apiFetch(url);
  if (!data.success) { showToast('Failed to load reviews','error'); return; }
  renderReviewsList(data.reviews);
}

function renderReviewsList(reviews) {
  const el = document.getElementById('reviews-container');
  if (!reviews.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">💬</div><p>No reviews for this filter</p></div>`;
    return;
  }
  el.innerHTML = `<div class="review-list">${reviews.map(r => `
    <div class="review-item">
      <div class="review-item-header">
        <div class="review-stars">${renderStars(r.rating)}</div>
        ${sentimentBadge(r.sentiment)}
        ${r.username ? `<span class="text-sm text-muted">👤 ${r.username}</span>` : ''}
        <span class="text-sm text-muted">${fmtDate(r.created_at)}</span>
      </div>
      <div class="review-text">${r.review_text}</div>
      ${r.sentiment_confidence ? `
        <div style="font-size:11px;color:var(--text-muted)">Confidence: ${(r.sentiment_confidence*100).toFixed(1)}%
          <div class="confidence-bar">
            <div class="confidence-fill ${r.sentiment==='Positive'?'positive':'negative'}"
              style="width:${(r.sentiment_confidence*100).toFixed(1)}%"></div>
          </div>
        </div>` : ''}
    </div>`).join('')}</div>`;
}
