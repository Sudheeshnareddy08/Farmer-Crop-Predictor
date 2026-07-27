/* ============================================================
   common.js  –  Shared utilities (toast, fetch, stars, modal)
   ============================================================ */

// ── Toast ────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100px)';
    toast.style.transition = '0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ── API fetch wrapper ─────────────────────────────────────
async function apiFetch(url, opts = {}) {
  try {
    const res  = await fetch(url, opts);
    const data = await res.json();
    return data;
  } catch (e) {
    console.error('API Error:', e);
    return { success: false, error: e.message };
  }
}

// ── Stars renderer ────────────────────────────────────────
function renderStars(rating, total = 5) {
  let html = '';
  for (let i = 1; i <= total; i++) {
    html += `<span class="s ${i <= rating ? 'on' : ''}">★</span>`;
  }
  return html;
}

// ── Sentiment badge ───────────────────────────────────────
function sentimentBadge(s) {
  if (s === 'Positive') return `<span class="badge badge-positive">✅ Positive</span>`;
  if (s === 'Negative') return `<span class="badge badge-negative">❌ Negative</span>`;
  return `<span class="badge badge-neutral">— Pending</span>`;
}

// ── Date formatter ────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
}

// ── Modal helpers ─────────────────────────────────────────
function openModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add('open');
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.remove('open');
}
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) e.target.classList.remove('open');
});

// ── Star rating input ─────────────────────────────────────
function setupStarInput(container, hiddenInput) {
  if (!container) return;
  const stars = container.querySelectorAll('.r-star');
  let selected = 0;
  stars.forEach((star, idx) => {
    star.addEventListener('mouseenter', () =>
      stars.forEach((s, i) => s.classList.toggle('hover', i <= idx)));
    star.addEventListener('mouseleave', () =>
      stars.forEach((s, i) => { s.classList.remove('hover'); s.classList.toggle('on', i < selected); }));
    star.addEventListener('click', () => {
      selected = idx + 1;
      if (hiddenInput) hiddenInput.value = selected;
      stars.forEach((s, i) => s.classList.toggle('on', i < selected));
    });
  });
}

// ── Image upload zone ─────────────────────────────────────
function setupImageUpload(zone) {
  if (!zone || zone._uploadSetup) return;
  zone._uploadSetup = true;
  const input       = zone.querySelector('input[type="file"]');
  const preview     = zone.querySelector('.upload-preview');
  const previewWrap = zone.querySelector('.upload-preview-wrap');
  const icon        = zone.querySelector('.upload-icon');
  const text        = zone.querySelector('.upload-text');

  zone.addEventListener('click', e => { if (e.target !== input) input.click(); });
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      if (preview)     preview.src = ev.target.result;
      if (previewWrap) previewWrap.classList.add('visible');
      if (icon)        icon.style.display = 'none';
      if (text)        text.textContent   = file.name;
    };
    reader.readAsDataURL(file);
  });
  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.style.borderColor = 'var(--accent)'; });
  zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.style.borderColor = '';
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
      input.dispatchEvent(new Event('change'));
    }
  });
}
