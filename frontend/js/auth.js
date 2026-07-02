/* ── ForgeGuard AI — Auth JavaScript ── */

// ── Toast System ──
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icon = type === 'success'
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
  toast.innerHTML = `${icon}<span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ── Simple in-memory user store (replace with real API) ──
const USERS_KEY = 'fg_users';
const SESSION_KEY = 'fg_session';

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; }
}
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}
function setSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ email: user.email, name: user.name, org: user.org || '' }));
}
function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
}
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// Redirect if already logged in
if (getSession()) {
  window.location.href = 'dashboard.html';
}

// ── Password Eye Toggle ──
function setupEye(eyeId, inputId) {
  const eye = document.getElementById(eyeId);
  const input = document.getElementById(inputId);
  if (!eye || !input) return;
  eye.addEventListener('click', () => {
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    eye.innerHTML = isPass
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  });
}
setupEye('loginEye', 'loginPassword');
setupEye('regEye', 'regPassword');
setupEye('regConfirmEye', 'regConfirm');

// ── Password Strength ──
const regPassword = document.getElementById('regPassword');
if (regPassword) {
  regPassword.addEventListener('input', () => {
    const val = regPassword.value;
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    const fill = document.getElementById('pwFill');
    const text = document.getElementById('pwStrengthText');
    if (!fill || !text) return;

    const levels = [
      { pct: 0, color: 'transparent', label: '' },
      { pct: 25, color: '#ef4444', label: 'Weak' },
      { pct: 50, color: '#f59e0b', label: 'Fair' },
      { pct: 75, color: '#3b82f6', label: 'Good' },
      { pct: 100, color: '#10b981', label: 'Strong 💪' },
    ];
    const lvl = levels[score] || levels[0];
    fill.style.width = lvl.pct + '%';
    fill.style.background = lvl.color;
    text.textContent = lvl.label;
    text.style.color = lvl.color;
  });
}

// ── Login Form ──
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');
    const btnText = document.getElementById('loginBtnText');
    const spinner = document.getElementById('loginSpinner');

    errorEl.classList.remove('show');
    btnText.style.display = 'none';
    spinner.style.display = 'block';
    btn.disabled = true;

    // Simulate network delay
    await new Promise(r => setTimeout(r, 900));

    const users = getUsers();
    const user = users.find(u => u.email === email && u.password === btoa(password));

    if (!user) {
      errorEl.textContent = 'Invalid email or password. Please try again.';
      errorEl.classList.add('show');
      btnText.style.display = 'inline';
      spinner.style.display = 'none';
      btn.disabled = false;
      return;
    }

    setSession(user);
    showToast('Welcome back, ' + user.name.split(' ')[0] + '!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 800);
  });
}

// ── Register Form ──
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const org = document.getElementById('regOrg')?.value.trim() || '';
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regConfirm').value;
    const errorEl = document.getElementById('registerError');
    const successEl = document.getElementById('registerSuccess');
    const btn = document.getElementById('registerBtn');
    const btnText = document.getElementById('registerBtnText');
    const spinner = document.getElementById('registerSpinner');

    errorEl.classList.remove('show');
    successEl.classList.remove('show');

    // Validation
    if (!name || name.length < 2) {
      errorEl.textContent = 'Please enter your full name.';
      return errorEl.classList.add('show');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errorEl.textContent = 'Please enter a valid email address.';
      return errorEl.classList.add('show');
    }
    if (password.length < 8) {
      errorEl.textContent = 'Password must be at least 8 characters.';
      return errorEl.classList.add('show');
    }
    if (password !== confirm) {
      errorEl.textContent = 'Passwords do not match.';
      return errorEl.classList.add('show');
    }

    btnText.style.display = 'none';
    spinner.style.display = 'block';
    btn.disabled = true;

    await new Promise(r => setTimeout(r, 1000));

    const users = getUsers();
    if (users.find(u => u.email === email)) {
      errorEl.textContent = 'An account with this email already exists.';
      errorEl.classList.add('show');
      btnText.style.display = 'inline';
      spinner.style.display = 'none';
      btn.disabled = false;
      return;
    }

    const newUser = { name, email, org, password: btoa(password), createdAt: new Date().toISOString() };
    users.push(newUser);
    saveUsers(users);
    setSession(newUser);

    successEl.textContent = '✓ Account created! Redirecting to your dashboard…';
    successEl.classList.add('show');
    showToast('Account created successfully!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 1200);
  });
}

// ── Social Login (placeholder) ──
function handleSocialLogin(provider) {
  showToast(`${provider} OAuth integration coming soon!`, 'error');
}

function logout() {
  clearSession();
  window.location.href = 'login.html';
}
