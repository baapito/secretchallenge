/**
 * BAAPITO SECRET CHALLENGE — Shared UI & Security Helpers
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(iso) {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' IST';
}

export function showToast(message, duration = 3200) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), duration);
}

export function renderHeader(statusInfo = null) {
  const target = document.getElementById('site-header');
  if (!target) return;

  let pillClass = '';
  let pillText = 'Loading';
  if (statusInfo) {
    if (statusInfo.competitionStatus !== 'active') {
      pillClass = 'closed';
      pillText = statusInfo.competitionStatus === 'upcoming' ? 'Upcoming' : 'Closed';
    } else if (statusInfo.prizeClaimed) {
      pillClass = 'claimed';
      pillText = 'Main Prize Claimed';
    } else {
      pillClass = 'live';
      pillText = 'Live • ₹500 Open';
    }
  }

  target.innerHTML = `
    ${statusInfo?.demoNotice ? `
      <div class="demo-banner">
        <strong>DEMO MODE:</strong> Placeholder Baapito questions are active for local testing.
        Update them anytime in the <a href="admin.html" style="text-decoration:underline;color:#fff;">Admin Dashboard</a>.
      </div>
    ` : ''}
    <header class="site-header">
      <div class="header-inner">
        <a href="index.html" class="brand-logo" aria-label="Baapito Secret Challenge Home">
          <img src="assets/baapito-logo.jpg" alt="Baapito official YouTube logo" class="brand-logo-img" />
          <span class="brand-text">
            <span class="brand-name">B<span class="dot-y">a</span><span class="dot-p">a</span>pit<span class="dot-v">o</span></span>
            <span class="brand-sub">Secret Challenge</span>
          </span>
        </a>
        <nav class="header-nav" aria-label="Primary navigation">
          <a href="leaderboard.html">Leaderboard</a>
          <a href="https://www.youtube.com/@Baapito" target="_blank" rel="noopener">YouTube</a>
          <a href="rules.html">Rules</a>
          <a href="contact.html">Contact</a>
          <span class="status-pill ${pillClass}">
            <span class="dot"></span>
            <span>${escapeHtml(pillText)}</span>
          </span>
        </nav>
      </div>
    </header>
  `;
}

export function renderFooter() {
  const target = document.getElementById('site-footer');
  if (!target) return;
  target.innerHTML = `
    <footer class="site-footer">
      <div class="footer-links">
        <a href="index.html">Home</a>
        <a href="leaderboard.html">Leaderboard</a>
        <a href="https://www.youtube.com/@Baapito" target="_blank" rel="noopener">Baapito YouTube</a>
        <a href="rules.html">Official Rules</a>
        <a href="privacy.html">Privacy Policy</a>
        <a href="terms.html">Terms &amp; Conditions</a>
        <a href="contact.html">Contact Us</a>
        <a href="admin.html">Admin</a>
      </div>
      <div>© ${new Date().getFullYear()} <strong>Baapito</strong> • “Let’s Do Incredible Things...” • <a href="mailto:business.baapito@gmail.com">business.baapito@gmail.com</a></div>
      <p class="footer-disclaimer">
        Independent community challenge organised solely by Baapito. YouTube is not affiliated with, sponsoring, endorsing, or administering this competition. Participation is completely free.
      </p>
    </footer>
  `;
}

export function renderStepper(activeStep, completedLevels = []) {
  const el = document.getElementById('stepper');
  if (!el) return;
  const steps = [
    { id: 'level1', label: '01 • Video' },
    { id: 'level2', label: '02 • GK' },
    { id: 'level3', label: '03 • Hunt' },
    { id: 'register', label: '04 • Claim' },
  ];
  el.innerHTML = steps.map((s) => {
    const cls = s.id === activeStep
      ? 'active'
      : completedLevels.includes(s.id)
        ? 'done'
        : '';
    const icon = completedLevels.includes(s.id) && s.id !== activeStep ? '✓ ' : '';
    return `<div class="step-pill ${cls}">${icon}${s.label}</div>`;
  }).join('');
}
