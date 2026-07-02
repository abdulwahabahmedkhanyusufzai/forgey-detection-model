/* ── ForgeGuard AI — Main JavaScript ── */

// ── Navbar scroll effect ──
const navbar = document.getElementById('navbar');
if (navbar) {
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
  });
}

// ── Mobile hamburger ──
const hamburger = document.getElementById('hamburger');
const navLinks = document.querySelector('.nav-links');
const navActions = document.querySelector('.nav-actions');
if (hamburger) {
  hamburger.addEventListener('click', () => {
    navLinks?.classList.toggle('open');
    navActions?.classList.toggle('open');
  });
}

// ── Particles ──
function initParticles() {
  const container = document.getElementById('particles');
  if (!container) return;
  const count = 30;
  const colors = ['#4f46e5', '#7c3aed', '#0ea5e9', '#a5b4fc'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 5 + 2;
    const color = colors[Math.floor(Math.random() * colors.length)];
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      top: ${Math.random() * 100}%;
      width: ${size}px;
      height: ${size}px;
      animation-duration: ${Math.random() * 10 + 7}s;
      animation-delay: ${Math.random() * 7}s;
      opacity: 0;
      background: ${color};
      box-shadow: 0 0 ${size * 2}px ${color}55;
    `;
    container.appendChild(p);
  }
}
initParticles();


// ── Counter animation ──
function animateCounter(el) {
  const target = parseFloat(el.dataset.target);
  const isFloat = String(target).includes('.');
  const duration = 1800;
  const start = performance.now();
  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = target * eased;
    el.textContent = isFloat ? val.toFixed(1) : Math.floor(val);
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('.stat-num[data-target]').forEach(animateCounter);
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });

document.querySelectorAll('.hero-stats').forEach(el => observer.observe(el));

// ── Scroll reveal ──
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('.feature-card, .step, .pricing-card, .dash-stat-card').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(24px)';
  el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
  revealObserver.observe(el);
});

// ── Demo Section ──
const demoUpload = document.getElementById('demoUpload');
const demoFileInput = document.getElementById('demoFileInput');
const demoResult = document.getElementById('demoResult');

if (demoUpload) {
  demoUpload.addEventListener('click', () => demoFileInput?.click());
  demoUpload.addEventListener('dragover', e => { e.preventDefault(); demoUpload.classList.add('drag-over'); });
  demoUpload.addEventListener('dragleave', () => demoUpload.classList.remove('drag-over'));
  demoUpload.addEventListener('drop', e => {
    e.preventDefault();
    demoUpload.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) runDemoAnalysis(file);
  });
}

if (demoFileInput) {
  demoFileInput.addEventListener('change', () => {
    const file = demoFileInput.files?.[0];
    if (file) runDemoAnalysis(file);
  });
}

function runDemoAnalysis(file) {
  if (!demoUpload || !demoResult) return;
  demoUpload.classList.add('scanning');

  // Simulate analysis (demo mode - no real API call)
  setTimeout(() => {
    demoUpload.classList.remove('scanning');
    demoUpload.hidden = true;
    demoResult.hidden = false;

    // Generate plausible mock result
    const isForged = Math.random() > 0.6;
    const conf = isForged ? (Math.random() * 0.3 + 0.25).toFixed(4) : (Math.random() * 0.15).toFixed(4);
    const area = isForged ? Math.floor(Math.random() * 80000 + 300) : Math.floor(Math.random() * 100);
    const thr = (Math.random() * 0.1 + 0.18).toFixed(4);

    const verdictEl = document.getElementById('resultVerdict');
    const verdictIcon = document.getElementById('verdictIcon');
    const verdictText = document.getElementById('verdictText');

    if (isForged) {
      verdictIcon.textContent = '✗';
      verdictIcon.className = 'verdict-icon forged';
      verdictText.textContent = 'FORGED';
      verdictText.style.color = '#ef4444';
    } else {
      verdictIcon.textContent = '✓';
      verdictIcon.className = 'verdict-icon';
      verdictText.textContent = 'Authentic';
      verdictText.style.color = '#10b981';
    }

    document.getElementById('metricConf').textContent = conf;
    document.getElementById('metricArea').textContent = area.toLocaleString() + ' px';
    document.getElementById('metricThr').textContent = thr;
  }, 2200);
}

function resetDemo() {
  if (!demoUpload || !demoResult) return;
  demoUpload.hidden = false;
  demoResult.hidden = true;
  if (demoFileInput) demoFileInput.value = '';
}

// ── Smooth anchor scroll ──
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});
