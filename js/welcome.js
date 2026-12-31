import { api, getSessionToken } from './api.js';
import { renderHeader, renderFooter, formatDate, escapeHtml } from './ui.js';

const acceptBox = document.getElementById('accept-rules');
const startBtn = document.getElementById('start-btn');
const startErr = document.getElementById('start-error');

renderFooter();
renderHeader(null);

let competitionOpen = true;

async function init() {
  try {
    const info = await api.getCompetitionInfo();
    renderHeader(info);

    document.getElementById('prize-value').textContent = info.prizeAmount ?? 500;
    document.getElementById('start-date').textContent = `${formatDate(info.startDate)} • 12 AM IST`;
    document.getElementById('end-date').textContent = `${formatDate(info.endDate)} • 11:59 PM IST`;

    if (info.levelCounts) {
      document.getElementById('count-l1').textContent = `${info.levelCounts.level1} Questions`;
      document.getElementById('count-l2').textContent = `${info.levelCounts.level2} Questions`;
      document.getElementById('count-l3').textContent = `${info.levelCounts.level3} Questions`;
    }

    const prizeText = document.getElementById('prize-status-text');
    const alertEl = document.getElementById('status-alert');

    if (info.competitionStatus !== 'active') {
      competitionOpen = false;
      prizeText.textContent = info.competitionStatus === 'upcoming'
        ? 'Opening soon — stay tuned to Baapito!'
        : 'Competition is currently closed';
      alertEl.className = 'alert error';
      alertEl.textContent = info.competitionStatus === 'upcoming'
        ? 'This competition has not opened yet. Please check back on the start date.'
        : 'This competition has closed. Thank you for participating with Baapito!';
      startBtn.textContent = 'Competition Unavailable';
      startBtn.disabled = true;
    } else if (info.prizeClaimed) {
      prizeText.textContent = 'Main prize claimed — finalist slots still open!';
      alertEl.className = 'alert info';
      alertEl.innerHTML = `<strong>Main ₹${escapeHtml(info.prizeAmount)} prize has already been claimed</strong> — you can still play all 3 levels to qualify as an eligible finalist!`;
    } else {
      prizeText.textContent = `UNCLAIMED • First of ${info.totalQuestions ?? 35} questions wins ₹${info.prizeAmount ?? 500}!`;
    }

    // Check if returning user already has a valid server session
    if (getSessionToken() && competitionOpen) {
      try {
        const state = await api.getSessionState();
        if (state.registered) {
          startBtn.textContent = 'View Your Official Result →';
          startBtn.disabled = false;
          acceptBox.checked = true;
          startBtn.dataset.resume = 'result.html';
        } else if (state.nextLevel && state.nextLevel !== 'level1') {
          const map = { level2: 'level2.html', level3: 'level3.html', register: 'register.html' };
          if (map[state.nextLevel]) {
            startBtn.textContent = `Resume Challenge (${state.nextLevel.toUpperCase()}) →`;
            startBtn.dataset.resume = map[state.nextLevel];
          }
        }
      } catch {
        // Stale token — ignore silently
      }
    }
  } catch (err) {
    document.getElementById('prize-status-text').textContent = 'Unable to connect to server';
    startErr.classList.remove('hidden');
    startErr.textContent = 'Could not reach the competition backend. Make sure the local server is running (`npm start`).';
    competitionOpen = false;
  }
}

acceptBox.addEventListener('change', () => {
  if (!competitionOpen) {
    startBtn.disabled = true;
    return;
  }
  startBtn.disabled = !acceptBox.checked;
});

startBtn.addEventListener('click', async () => {
  startErr.classList.add('hidden');
  if (startBtn.dataset.resume) {
    window.location.href = startBtn.dataset.resume;
    return;
  }
  if (!acceptBox.checked) {
    startErr.classList.remove('hidden');
    startErr.textContent = 'Please accept the official rules and privacy policy first.';
    return;
  }

  startBtn.disabled = true;
  const origText = startBtn.textContent;
  startBtn.textContent = 'Creating Secure Session...';

  try {
    await api.startSession(true);
    window.location.href = 'level1.html';
  } catch (err) {
    startErr.classList.remove('hidden');
    startErr.textContent = err.message || 'Could not start session. Please try again.';
    startBtn.disabled = false;
    startBtn.textContent = origText;
  }
});

init();
