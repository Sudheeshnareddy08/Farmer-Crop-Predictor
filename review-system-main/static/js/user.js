/* ============================================================
   user.js  –  User panel: browse products, submit/edit reviews
   ============================================================ */

let allUserProducts = [];

// ── Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupStarInput(document.getElementById('rating-stars'), document.getElementById('review-rating'));
  loadUserProducts();
  loadCurrentUser();
});

// ── Section nav ───────────────────────────────────────────
function showUserSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const sec = document.getElementById(`usec-${name}`);
  if (sec) sec.classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const nav = document.querySelector(`.nav-item[data-section="${name}"]`);
  if (nav) nav.classList.add('active');
}

// ── Load username into sidebar ────────────────────────────
async function loadCurrentUser() {
  const data = await apiFetch('/api/auth/me');
  if (data.logged_in) {
    const el = document.getElementById('user-greeting');
    if (el) el.textContent = `👋 ${data.username}`;
  }
}

// ── Products ──────────────────────────────────────────────
async function loadUserProducts() {
  const data = await apiFetch('/api/products');
  if (!data.success) {
    document.getElementById('user-products-grid').innerHTML =
      `<div style="color:var(--negative);padding:40px;grid-column:1/-1">Failed to load products</div>`;
    return;
  }
  allUserProducts = data.products;
  renderUserProducts(allUserProducts);
  const countEl = document.getElementById('user-product-count');
  if (countEl) countEl.textContent = `${allUserProducts.length} product${allUserProducts.length !== 1 ? 's' : ''}`;
}

function renderUserProducts(products) {
  const grid = document.getElementById('user-products-grid');
  if (!products.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon">📦</div>
        <h3 class="font-display" style="font-size:20px;color:var(--text-secondary)">No products yet</h3>
        <p>Check back later!</p>
      </div>`;
    return;
  }

  grid.innerHTML = '';
  products.forEach(p => {
    const card     = document.createElement('div');
    card.className = 'product-card';

    // Image
    const imgDiv     = document.createElement('div');
    imgDiv.className = 'product-card-img';
    if (p.image_path) {
      const img  = document.createElement('img');
      img.alt    = p.name;
      img.src    = p.image_path;
      img.onerror = () => { imgDiv.innerHTML = '<div class="img-placeholder">📦</div>'; };
      imgDiv.appendChild(img);
    } else {
      imgDiv.innerHTML = '<div class="img-placeholder">📦</div>';
    }

    // Body
    const body     = document.createElement('div');
    body.className = 'product-card-body';

    const nameEl     = document.createElement('div');
    nameEl.className = 'product-card-name';
    nameEl.textContent = p.name;

    const descEl     = document.createElement('div');
    descEl.className = 'product-card-desc';
    descEl.textContent = p.description || 'No description available';

    const reviewBtn     = document.createElement('button');
    reviewBtn.className = 'btn btn-primary w-full';
    reviewBtn.innerHTML = '📝 Write a Review';
    reviewBtn.addEventListener('click', () => openReviewModal(p.product_id, p.name, p.image_path));

    body.appendChild(nameEl);
    body.appendChild(descEl);
    body.appendChild(reviewBtn);

    // Footer
    const footer     = document.createElement('div');
    footer.className = 'product-card-footer';
    footer.innerHTML = `
      <div class="product-rating-mini">
        <span style="color:var(--star-fill)">★</span>
        <span>${parseFloat(p.avg_rating || 0).toFixed(1)}</span>
        <span class="text-muted">· ${p.total_reviews || 0} review${p.total_reviews !== 1 ? 's' : ''}</span>
      </div>`;
    const viewBtn     = document.createElement('button');
    viewBtn.className = 'btn btn-sm btn-outline';
    viewBtn.textContent = 'View Reviews';
    viewBtn.addEventListener('click', () => openViewReviewsModal(p.product_id, p.name));
    footer.appendChild(viewBtn);

    card.appendChild(imgDiv);
    card.appendChild(body);
    card.appendChild(footer);
    grid.appendChild(card);
  });
}

function filterUserProducts() {
  const q = document.getElementById('user-search').value.toLowerCase();
  renderUserProducts(allUserProducts.filter(p =>
    p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
  ));
}

// ── Review Modal ──────────────────────────────────────────
// Tracks whether the open modal is editing an existing review
let _editingReviewId = null;

async function openReviewModal(productId, productName, imagePath) {
  // Reset modal state
  _editingReviewId = null;
  document.getElementById('review-product-id').value = productId;
  document.getElementById('modal-product-name').textContent = productName;
  document.getElementById('review-text').value = '';
  document.getElementById('review-rating').value = '0';
  document.querySelectorAll('.r-star').forEach(s => s.classList.remove('on', 'hover'));
  document.getElementById('review-result-block').style.display = 'none';

  const btn       = document.getElementById('submit-review-btn');
  const modeLabel = document.getElementById('review-modal-mode');

  btn.disabled = false;

  // Show product image
  const emojiEl = document.getElementById('modal-product-emoji');
  if (imagePath) {
    emojiEl.innerHTML = `<img src="${imagePath}" alt=""
      style="width:48px;height:48px;object-fit:contain;border-radius:8px"
      onerror="this.outerHTML='📦'">`;
  } else {
    emojiEl.textContent = '📦';
  }

  // Check if user already reviewed this product
  const check = await apiFetch(`/api/reviews/check/${productId}`);

  if (check.success && check.exists) {
    // Pre-fill with existing review for editing
    _editingReviewId = check.review.review_id;
    const existing   = check.review;

    // Set stars
    document.getElementById('review-rating').value = existing.rating;
    document.querySelectorAll('.r-star').forEach((s, i) => {
      s.classList.toggle('on', i < existing.rating);
    });

    // Set text
    document.getElementById('review-text').value = existing.review_text;

    // Update UI to show edit mode
    if (modeLabel) {
      modeLabel.textContent    = '✏ You already reviewed this product — edit below';
      modeLabel.style.display  = '';
    }
    btn.innerHTML = '<span>💾</span> Update Review';
  } else {
    // Fresh review
    if (modeLabel) modeLabel.style.display = 'none';
    btn.innerHTML = '<span>📤</span> Submit Review';
  }

  openModal('review-modal');
}

async function submitReview() {
  const productId  = document.getElementById('review-product-id').value;
  const rating     = parseInt(document.getElementById('review-rating').value);
  const reviewText = document.getElementById('review-text').value.trim();

  if (!rating || rating < 1) { showToast('Please select a star rating', 'warning'); return; }
  if (!reviewText)            { showToast('Please write your review',    'warning'); return; }

  const btn = document.getElementById('submit-review-btn');
  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span> Saving…';

  let data;

  if (_editingReviewId) {
    // UPDATE existing review
    data = await apiFetch(`/api/reviews/${_editingReviewId}`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ rating, review_text: reviewText }),
    });
  } else {
    // INSERT new review
    data = await apiFetch('/api/reviews', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ product_id: productId, rating, review_text: reviewText }),
    });

    // If server says already reviewed, switch to edit mode automatically
    if (!data.success && data.error === 'already_reviewed') {
      showToast('You already reviewed this product — loading your review to edit…', 'info');
      btn.disabled = false;
      btn.innerHTML = '<span>📤</span> Submit Review';
      closeModal('review-modal');
      const product = allUserProducts.find(p => p.product_id == productId);
      setTimeout(() => openReviewModal(productId, product?.name || '', product?.image_path || ''), 400);
      return;
    }
  }

  btn.disabled = false;
  btn.innerHTML = _editingReviewId ? '<span>💾</span> Update Review' : '<span>📤</span> Submit Review';

  if (data.success) {
    const box = document.getElementById('sentiment-result-box');
    document.getElementById('review-result-block').style.display = '';
    document.getElementById('result-emoji').textContent      = data.sentiment === 'Positive' ? '😊' : '😞';
    document.getElementById('result-sentiment').textContent  = `Sentiment: ${data.sentiment}`;
    document.getElementById('result-confidence').textContent = `Confidence: ${data.confidence}%`;
    box.style.background  = data.sentiment === 'Positive' ? 'var(--positive-bg)' : 'var(--negative-bg)';
    box.style.borderColor = data.sentiment === 'Positive' ? 'rgba(34,201,138,0.3)' : 'rgba(255,83,112,0.3)';
    showToast(_editingReviewId ? 'Review updated!' : 'Review submitted! Thank you.', 'success');
    loadUserProducts();
    setTimeout(() => closeModal('review-modal'), 2800);
  } else {
    showToast(data.error || 'Failed to save review', 'error');
  }
}

// ── View Reviews Modal ─────────────────────────────────────
async function openViewReviewsModal(productId, productName) {
  document.getElementById('vr-product-name').textContent = productName;
  document.getElementById('vr-reviews-list').innerHTML =
    `<div style="text-align:center;padding:20px"><span class="loader"></span></div>`;
  openModal('view-reviews-modal');

  const data = await apiFetch(`/api/reviews/${productId}`);
  if (!data.success) {
    document.getElementById('vr-reviews-list').innerHTML =
      `<p style="color:var(--negative);padding:16px">Failed to load reviews.</p>`;
    return;
  }
  const reviews = data.reviews;
  if (!reviews.length) {
    document.getElementById('vr-reviews-list').innerHTML = `
      <div class="empty-state"><div class="empty-icon">💬</div><p>No reviews yet — be the first!</p></div>`;
    return;
  }
  document.getElementById('vr-reviews-list').innerHTML =
    `<div class="review-list">${reviews.map(r => `
      <div class="review-item">
        <div class="review-item-header">
          <div class="review-stars">${renderStars(r.rating)}</div>
          ${sentimentBadge(r.sentiment)}
          ${r.username ? `<span class="text-sm text-muted">👤 ${r.username}</span>` : ''}
          <span class="text-sm text-muted">${fmtDate(r.created_at)}</span>
        </div>
        <div class="review-text">${r.review_text}</div>
      </div>`).join('')}
    </div>`;
}
