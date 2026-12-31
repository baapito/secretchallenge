import { api, getSessionToken } from './api.js?v=res3';
import { renderHeader, renderFooter, escapeHtml, formatDateTime } from './ui.js?v=v10';

const loader = document.getElementById('result-loader');
const lookupCard = document.getElementById('lookup-card');
const lookupForm = document.getElementById('lookup-form');
const lookupErr = document.getElementById('lookup-error');
const lookupBtn = document.getElementById('lookup-btn');
const winnerEl = document.getElementById('result-winner');
const finalistEl = document.getElementById('result-finalist');

function spawnConfetti() {
  const host = document.getElementById('confetti');
  if (!host || host.children.length > 0) return;
  const colors = ['#f7eb18', '#00bfa1', '#e11d74', '#7c3aed', '#dc2626'];
  for (let i = 0; i < 36; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = `${2.6 + Math.random() * 2.6}s`;
    piece.style.animationDelay = `${Math.random() * 1.4}s`;
    host.appendChild(piece);
  }
}

function renderDetailsGrid(targetId, result, isWinner) {
  const box = document.getElementById(targetId);
  if (!box) return;
  const items = [];
  if (!isWinner) {
    items.push({ k: 'Finalist #', v: result.finalistNumber ? `#${result.finalistNumber}` : 'Recorded', style: 'color:var(--teal);' });
  }
  if (result.fullName) items.push({ k: 'Name', v: result.fullName });
  if (result.state) items.push({ k: 'State', v: result.state });
  if (result.maskedEmail) items.push({ k: 'Email', v: result.maskedEmail });
  if (result.maskedMobile) items.push({ k: 'Mobile', v: result.maskedMobile });
  items.push({ k: 'Reference ID', v: result.participantId || '—', mono: true });
  if (result.registeredAt) items.push({ k: 'Verified At', v: formatDateTime(result.registeredAt) });
  if (typeof result.hasUpi === 'boolean') items.push({ k: 'UPI Saved', v: result.hasUpi ? 'Yes' : 'Not added' });
  items.push({ k: 'Status', v: isWinner ? 'MAIN WINNER' : 'FINALIST', style: isWinner ? 'color:#92400e;' : 'color:var(--teal);' });

  box.innerHTML = items.map((it) => `
    <div class="meta-item">
      <span class="k">${escapeHtml(it.k)}</span>
      <span class="v ${it.mono ? 'mono' : ''}" style="${it.style || ''};font-size:0.86rem;word-break:break-word;">${escapeHtml(it.v)}</span>
    </div>
  `).join('');
}

function showResult(result) {
  winnerEl.classList.add('hidden');
  finalistEl.classList.add('hidden');
  lookupCard.classList.add('hidden');

  if (result.role === 'winner') {
    document.getElementById('win-amount').textContent = result.prizeAmount ?? 500;
    renderDetailsGrid('win-details', result, true);
    winnerEl.classList.remove('hidden');
    spawnConfetti();
  } else {
    const rewardBox = document.getElementById('finalist-reward-text');
    const badge = rewardBox?.parentElement?.querySelector('.q-badge');
    if (result.finalistRewardEnabled) {
      if (badge) badge.textContent = 'Finalist Gift • Officially Announced ✓';
      rewardBox.textContent =
        result.finalistRewardText ||
        'All eligible finalists will receive a small gift. Gift value is decided by your finalist number. We contact you only from business.baapito@gmail.com.';
    } else {
      if (badge) badge.textContent = 'Finalist Gift • Not Announced Yet';
      rewardBox.textContent = 'Finalist rewards have not been officially announced yet. Please check the official Baapito YouTube channel for updates.';
    }
    renderDetailsGrid('fin-details', result, false);
    finalistEl.classList.remove('hidden');
  }
}

lookupForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  lookupErr.classList.add('hidden');
  const email = document.getElementById('lookup-email').value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    lookupErr.classList.remove('hidden');
    lookupErr.textContent = 'Please enter a valid email address.';
    return;
  }

  lookupBtn.disabled = true;
  lookupBtn.textContent = 'Searching...';
  try {
    const result = await api.lookupResultByEmail(email);
    showResult(result);
  } catch (err) {
    lookupErr.classList.remove('hidden');
    lookupErr.textContent = err.message || 'Email not found or spelling mistake! Please check your email and try again.';
  } finally {
    lookupBtn.disabled = false;
    lookupBtn.textContent = 'Check My Result';
  }
});

async function init() {
  renderFooter();
  renderHeader(null);
  try { renderHeader(await api.getCompetitionInfo()); } catch {}

  const params = new URLSearchParams(window.location.search);
  const justRegistered = params.get('welcome') === '1';

  // Auto-show the card ONLY right after submitting registration (?welcome=1).
  // Clicking "My Result" from the menu always opens the Email Lookup form first!
  if (justRegistered && getSessionToken()) {
    try {
      const result = await api.getSessionResult();
      loader.classList.add('hidden');
      showResult(result);
      return;
    } catch {
      // Fallback to email lookup form
    }
  }
  loader.classList.add('hidden');
}

init();
