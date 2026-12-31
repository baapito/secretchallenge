import { api, getSessionToken } from './api.js';
import { renderHeader, renderFooter } from './ui.js';

const loader = document.getElementById('result-loader');
const errCard = document.getElementById('result-error');
const errMsg = document.getElementById('result-error-msg');
const winnerEl = document.getElementById('result-winner');
const finalistEl = document.getElementById('result-finalist');

function spawnConfetti() {
  const host = document.getElementById('confetti');
  if (!host) return;
  const colors = ['#f7eb18', '#00e5c3', '#ff2d9b', '#c084fc', '#ff2e44', '#ffffff'];
  for (let i = 0; i < 42; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = `${2.6 + Math.random() * 2.8}s`;
    piece.style.animationDelay = `${Math.random() * 1.8}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    host.appendChild(piece);
  }
}

async function init() {
  renderFooter();
  renderHeader(null);

  try {
    const info = await api.getCompetitionInfo();
    renderHeader(info);
  } catch {
    // non-fatal
  }

  if (!getSessionToken()) {
    loader.classList.add('hidden');
    errCard.classList.remove('hidden');
    return;
  }

  try {
    const result = await api.getSessionResult();
    loader.classList.add('hidden');

    if (result.role === 'winner') {
      document.getElementById('win-amount').textContent = result.prizeAmount ?? 500;
      document.getElementById('win-ref').textContent = result.participantId || '—';
      winnerEl.classList.remove('hidden');
      spawnConfetti();
    } else {
      document.getElementById('fin-ref').textContent = result.participantId || '—';
      const finNumEl = document.getElementById('fin-number');
      if (finNumEl) finNumEl.textContent = result.finalistNumber ? `#${result.finalistNumber}` : 'Recorded';
      const rewardTextEl = document.getElementById('finalist-reward-text');
      rewardTextEl.textContent =
        result.finalistRewardText ||
        'All eligible finalists will receive a small gift. The gift value is decided according to your finalist number. We will contact you ONLY through our official email: business.baapito@gmail.com.';
      finalistEl.classList.remove('hidden');
    }
  } catch (err) {
    loader.classList.add('hidden');
    errCard.classList.remove('hidden');
    errMsg.textContent = err.message || 'No completed registration found for this session.';
  }
}

init();
