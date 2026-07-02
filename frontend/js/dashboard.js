/* ── ForgeGuard AI — Dashboard JavaScript ── */

// ── Session guard ──
const SESSION_KEY = 'fg_session';
function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
}
function clearSession() { localStorage.removeItem(SESSION_KEY); }

const session = getSession();
if (!session) {
  window.location.href = 'login.html';
}

// ── Populate user info ──
if (session) {
  const firstName = session.name?.split(' ')[0] || 'Researcher';
  const initials = session.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'DR';
  document.getElementById('dashAvatar')?.setAttribute('data-initials', initials);
  if (document.getElementById('dashAvatar')) document.getElementById('dashAvatar').textContent = initials;
  if (document.getElementById('dashUsername')) document.getElementById('dashUsername').textContent = firstName;
  if (document.getElementById('welcomeName')) document.getElementById('welcomeName').textContent = firstName;
}

// ── Toast ──
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icon = type === 'success'
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
  toast.innerHTML = `${icon}<span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ── State ──
let analysisHistory = [];
let totalAnalyses = 0;
let forgedCount = 0;
let authCount = 0;
let confValues = [];
let currentResult = null;
let apiBase = 'http://localhost:8000';

// ── API URL input ──
const apiUrlInput = document.getElementById('apiUrlInput');
if (apiUrlInput) {
  apiUrlInput.addEventListener('change', () => {
    apiBase = apiUrlInput.value.trim().replace(/\/$/, '');
  });
}

// ── Check API health ──
async function checkApiHealth() {
  const statusEl = document.getElementById('apiStatus');
  if (statusEl) statusEl.innerHTML = 'API: <span style="color:var(--clr-amber)">Checking…</span>';
  try {
    const res = await fetch(`${apiBase}/docs`, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      if (statusEl) statusEl.innerHTML = 'API: <span style="color:var(--clr-green)">● Online</span>';
      showToast('API is reachable!', 'success');
    } else {
      throw new Error('Non-200');
    }
  } catch {
    if (statusEl) statusEl.innerHTML = 'API: <span style="color:var(--clr-red)">● Offline</span>';
    showToast('Could not reach API. Is the server running?', 'error');
  }
}
// Auto-check on load
checkApiHealth();

// ── Upload Zone ──
const uploadZone = document.getElementById('dashUploadZone');
const fileInput = document.getElementById('dashFileInput');
const analysisPanel = document.getElementById('dashAnalysisPanel');

if (uploadZone) {
  uploadZone.addEventListener('click', () => fileInput?.click());
  uploadZone.addEventListener('dragover', e => {
    e.preventDefault();
    uploadZone.classList.add('drag-over');
  });
  uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
  uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) startAnalysis(file);
    else showToast('Please upload a valid image file.', 'error');
  });
}

if (fileInput) {
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) startAnalysis(file);
  });
}

// ── Analysis flow ──
async function startAnalysis(file) {
  if (!uploadZone || !analysisPanel) return;

  // Show preview
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = document.getElementById('dashPreviewImg');
    if (img) img.src = e.target.result;
  };
  reader.readAsDataURL(file);

  uploadZone.style.display = 'none';
  analysisPanel.style.display = 'block';

  const loadingEl = document.getElementById('dashAnalysisLoading');
  const resultEl = document.getElementById('dashResultContent');
  if (loadingEl) loadingEl.style.display = 'flex';
  if (resultEl) resultEl.style.display = 'none';

  try {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${apiBase}/detect-forgery`, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    displayResult(data, file.name);

  } catch (err) {
    // If API is not running, use simulated result for demo purposes
    console.warn('API unavailable, using simulated result:', err.message);
    const simulated = simulateResult(file.name);
    displayResult(simulated, file.name);
    showToast('API offline — showing simulated result', 'error');
  }
}

function simulateResult(filename) {
  const isForged = Math.random() > 0.55;
  const conf = isForged ? +(Math.random() * 0.35 + 0.22).toFixed(4) : +(Math.random() * 0.18).toFixed(4);
  const area = isForged ? Math.floor(Math.random() * 100000 + 300) : Math.floor(Math.random() * 150);
  return {
    status: 'success',
    prediction: isForged ? 'forged' : 'authentic',
    metrics: {
      manipulated_area_pixels: area,
      confidence_mean: conf,
      calculated_threshold: +(Math.random() * 0.1 + 0.18).toFixed(4),
    },
    _simulated: true,
  };
}

function displayResult(data, filename) {
  const loadingEl = document.getElementById('dashAnalysisLoading');
  const resultEl = document.getElementById('dashResultContent');
  if (loadingEl) loadingEl.style.display = 'none';
  if (resultEl) resultEl.style.display = 'block';

  const isForged = data.prediction === 'forged';
  const metrics = data.metrics;

  // Verdict badge
  const badge = document.getElementById('dashVerdictBadge');
  const icon = document.getElementById('dashVerdictIcon');
  const label = document.getElementById('dashVerdictLabel');
  if (badge && icon && label) {
    if (isForged) {
      badge.style.background = 'rgba(220,38,38,0.07)';
      badge.style.border = '1.5px solid rgba(220,38,38,0.2)';
      badge.style.color = '#b91c1c';
      badge.style.borderRadius = '10px';
      badge.style.padding = '12px 18px';
      icon.textContent = '✗';
      label.textContent = 'FORGED IMAGE DETECTED';
    } else {
      badge.style.background = 'rgba(5,150,105,0.07)';
      badge.style.border = '1.5px solid rgba(5,150,105,0.2)';
      badge.style.color = '#047857';
      badge.style.borderRadius = '10px';
      badge.style.padding = '12px 18px';
      icon.textContent = '✓';
      label.textContent = 'Authentic — No Forgery';
    }
  }

  document.getElementById('dashMetricConf').textContent = metrics.confidence_mean;
  document.getElementById('dashMetricArea').textContent = metrics.manipulated_area_pixels.toLocaleString() + ' px';
  document.getElementById('dashMetricThr').textContent = metrics.calculated_threshold;

  currentResult = { filename, ...data };

  // Update stats
  totalAnalyses++;
  if (isForged) forgedCount++;
  else authCount++;
  confValues.push(metrics.confidence_mean);
  const avgConf = (confValues.reduce((a, b) => a + b, 0) / confValues.length).toFixed(3);

  document.getElementById('statTotal').textContent = totalAnalyses;
  document.getElementById('statForged').textContent = forgedCount;
  document.getElementById('statAuth').textContent = authCount;
  document.getElementById('statConf').textContent = avgConf;

  // Add to history
  addToHistory({ filename, prediction: data.prediction, conf: metrics.confidence_mean, time: new Date() });

  showToast(`Analysis complete: ${isForged ? '⚠️ Forged' : '✓ Authentic'}`, isForged ? 'error' : 'success');
}

function addToHistory(item) {
  analysisHistory.unshift(item);
  const list = document.getElementById('dashResultList');
  if (!list) return;

  if (analysisHistory.length === 1) list.innerHTML = '';

  const el = document.createElement('div');
  el.className = 'result-item';
  const isForged = item.prediction === 'forged';
  const timeStr = item.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  el.innerHTML = `
    <div class="result-status-dot ${item.prediction}"></div>
    <span class="result-item-name" title="${item.filename}">${item.filename}</span>
    <span class="result-item-verdict ${item.prediction}">${isForged ? 'Forged' : 'Authentic'}</span>
    <span class="result-item-time">${timeStr}</span>
  `;
  list.insertBefore(el, list.firstChild);
}

function resetDashAnalysis() {
  const uploadZone = document.getElementById('dashUploadZone');
  const analysisPanel = document.getElementById('dashAnalysisPanel');
  if (uploadZone) uploadZone.style.display = '';
  if (analysisPanel) analysisPanel.style.display = 'none';
  const fileInput = document.getElementById('dashFileInput');
  if (fileInput) fileInput.value = '';
  currentResult = null;
}

function exportResult() {
  if (!currentResult) return;
  const blob = new Blob([JSON.stringify(currentResult, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `forgeguard_${currentResult.filename?.replace(/\.[^.]+$/, '') || 'result'}_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Result exported as JSON', 'success');
}

function logout() {
  clearSession();
  showToast('Signed out successfully', 'success');
  setTimeout(() => { window.location.href = 'login.html'; }, 500);
}

// ── Greeting based on time ──
function updateGreeting() {
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const el = document.querySelector('.dash-welcome h1');
  if (el && session) {
    const firstName = session.name?.split(' ')[0] || 'Researcher';
    el.innerHTML = `${greet}, <span class="gradient-text">${firstName}</span> 👋`;
  }
}
updateGreeting();
