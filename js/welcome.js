import { api, getSessionToken, setSessionToken } from './api.js?v=v16';
import { renderHeader, renderFooter, formatDateTime, showToast } from './ui.js?v=v16';

const acceptBox = document.getElementById('accept-rules');
const startBtn = document.getElementById('start-btn');
const startErr = document.getElementById('start-error');
const resetBtn = document.getElementById('reset-session-btn');
const resetMsg = document.getElementById('reset-msg');

function clearSavedParticipantData() {
  // Remove participant session token
  setSessionToken('');
  // Remove saved draft answers & any participant browser state (never log out Admin!)
  const keepKeys = new Set(['baapito_admin_session_token', 'baapito_local_admin_key']);
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('baapito_') && !keepKeys.has(k)) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {}
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith('baapito_') && !keepKeys.has(k)) {
        localStorage.removeItem(k);
      }
    }
  } catch {}
}

renderFooter();
renderHeader(null);

let competitionOpen = true;

async function init() {
  try {
    const info = await api.getCompetitionInfo();
    renderHeader(info);

    document.getElementById('prize-value').textContent = info.prizeAmount ?? 500;
    document.getElementById('start-date').textContent = info.startDateText || formatDateTime(info.startDate);
    document.getElementById('end-date').textContent = info.endDateText || formatDateTime(info.endDate);

    if (info.levelCounts) {
      document.getElementById('count-l1').textContent = `${info.levelCounts.level1} Questions`;
      document.getElementById('count-l2').textContent = `${info.levelCounts.level2} Questions`;
      document.getElementById('count-l3').textContent = `${info.levelCounts.level3} Questions`;
    }

    const prizeText = document.getElementById('prize-status-text');
    const alertEl = document.getElementById('status-alert');

    const unclaimedCallout = document.getElementById('unclaimed-callout');
    const unclaimedPrize = document.getElementById('unclaimed-prize');

    if (info.competitionStatus !== 'active') {
      competitionOpen = false;
      if (unclaimedCallout) unclaimedCallout.classList.add('hidden');
      prizeText.textContent = info.competitionStatus === 'upcoming'
        ? 'Opening soon — stay tuned to Baapito!'
        : 'Competition is currently closed';
      alertEl.className = 'alert error';
      alertEl.textContent = info.competitionStatus === 'upcoming'
        ? 'This competition has not opened yet. Please check back on the start date.'
        : 'This competition has closed. Thank you for participating with Baapito!';
      startBtn.textContent = 'Competition Unavailable';
      startBtn.disabled = true;
    } else {
      prizeText.textContent = `Open • ${info.totalQuestions ?? 35} questions across 3 levels`;
      alertEl.className = 'hidden';
      alertEl.innerHTML = '';
      // Show bold banner ONLY while ₹500 is NOT claimed; hide silently once claimed!
      if (unclaimedCallout) {
        if (!info.prizeClaimed) {
          if (unclaimedPrize) unclaimedPrize.textContent = info.prizeAmount ?? 500;
          unclaimedCallout.classList.remove('hidden');
        } else {
          unclaimedCallout.classList.add('hidden');
        }
      }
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
          const map = { level2: 'level2.html', level3: 'level3.html', review: 'review.html', register: 'register.html' };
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
    startErr.textContent = 'Could not reach the competition server. Please refresh and try again.';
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

if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    const ok = confirm('Clear your saved session and all remembered draft answers on this device, and start fresh from Level 1?');
    if (!ok) return;

    clearSavedParticipantData();
    delete startBtn.dataset.resume;
    startErr.classList.add('hidden');
    acceptBox.checked = false;
    startBtn.textContent = competitionOpen
      ? 'Start Level 1 →'
      : 'Competition Unavailable';
    startBtn.disabled = true;

    resetMsg.classList.remove('hidden');
    resetMsg.textContent = 'Cleared! Your old session and saved answers have been removed. Accept the rules above to start a brand-new session.';
    showToast('Session & saved answers cleared!');
  });
}

init();
