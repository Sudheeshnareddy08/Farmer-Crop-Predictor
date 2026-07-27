/* ============================================================
   auth.js  –  Login & Signup page logic
   ============================================================ */

// ── Signup ────────────────────────────────────────────────
async function handleSignup(e) {
  e.preventDefault();
  const username = document.getElementById('s-username').value.trim();
  const email    = document.getElementById('s-email').value.trim();
  const password = document.getElementById('s-password').value;
  const confirm  = document.getElementById('s-confirm').value;
  const btn      = document.getElementById('signup-btn');
  const errEl    = document.getElementById('signup-error');

  errEl.style.display = 'none';

  if (password !== confirm) {
    errEl.textContent = 'Passwords do not match.';
    errEl.style.display = 'flex';
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span> Creating account…';

  const data = await apiFetch('/api/auth/signup', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ username, email, password }),
  });

  btn.disabled = false;
  btn.innerHTML = '🚀 Create Account';

  if (data.success) {
    showToast(`Welcome, ${data.username}!`, 'success');
    setTimeout(() => window.location.href = '/user', 800);
  } else {
    errEl.textContent = data.error || 'Signup failed.';
    errEl.style.display = 'flex';
  }
}

// ── User Login ────────────────────────────────────────────
async function handleUserLogin(e) {
  e.preventDefault();
  const email    = document.getElementById('l-email').value.trim();
  const password = document.getElementById('l-password').value;
  const btn      = document.getElementById('login-btn');
  const errEl    = document.getElementById('login-error');

  errEl.style.display = 'none';
  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span> Signing in…';

  const data = await apiFetch('/api/auth/login', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ email, password }),
  });

  btn.disabled = false;
  btn.innerHTML = '🔓 Sign In';

  if (data.success) {
    showToast(`Welcome back, ${data.username}!`, 'success');
    setTimeout(() => window.location.href = '/user', 800);
  } else {
    errEl.textContent = data.error || 'Login failed.';
    errEl.style.display = 'flex';
  }
}

// ── Admin Login ───────────────────────────────────────────
async function handleAdminLogin(e) {
  e.preventDefault();
  const username = document.getElementById('a-username').value.trim();
  const password = document.getElementById('a-password').value;
  const btn      = document.getElementById('admin-login-btn');
  const errEl    = document.getElementById('admin-login-error');

  errEl.style.display = 'none';
  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span> Signing in…';

  const data = await apiFetch('/api/auth/admin-login', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ username, password }),
  });

  btn.disabled = false;
  btn.innerHTML = '🔓 Sign In to Admin Panel';

  if (data.success) {
    window.location.href = '/admin';
  } else {
    errEl.textContent = data.error || 'Invalid credentials.';
    errEl.style.display = 'flex';
  }
}

// ── Toggle password visibility ────────────────────────────
function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = '🙈';
  } else {
    input.type = 'password';
    btn.textContent = '👁';
  }
}
