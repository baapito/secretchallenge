import { api, getSessionToken } from './api.js?v=v16';
import { renderHeader, renderFooter, renderStepper } from './ui.js?v=v16';

const loader = document.getElementById('gate-loader');
const gateErr = document.getElementById('gate-error');
const gateErrMsg = document.getElementById('gate-error-msg');
const regCard = document.getElementById('register-card');
const regBanner = document.getElementById('reg-status-banner');
const regErr = document.getElementById('reg-error');
const form = document.getElementById('register-form');
const submitBtn = document.getElementById('register-btn');

async function init() {
  renderFooter();
  renderHeader(null);

  let info = null;
  try {
    info = await api.getCompetitionInfo();
    renderHeader(info);
  } catch {
    // non-fatal
  }

  if (!getSessionToken()) {
    loader.classList.add('hidden');
    gateErr.classList.remove('hidden');
    gateErrMsg.textContent = 'Direct access is blocked. You must start from the welcome page and complete all 30 questions in order.';
    renderStepper('register', []);
    return;
  }

  try {
    const state = await api.getSessionState();
    const completed = state.completedLevels || [];
    const doneSteps = state.reviewSubmitted ? [...completed, 'review'] : completed;
    renderStepper('register', doneSteps);

    if (state.registered) {
      window.location.href = 'result.html';
      return;
    }

    const required = ['level1', 'level2', 'level3'];
    const missing = required.find((l) => !completed.includes(l));
    if (missing) {
      loader.classList.add('hidden');
      gateErr.classList.remove('hidden');
      gateErrMsg.textContent = `Access denied: you have not completed ${missing.toUpperCase()} on the server yet.`;
      return;
    }

    if (!state.reviewSubmitted) {
      window.location.href = 'review.html';
      return;
    }

    loader.classList.add('hidden');
    regCard.classList.remove('hidden');

    if (info?.prizeClaimed) {
      regBanner.className = 'alert info';
      regBanner.innerHTML = '<strong>Note:</strong> The main ₹500 prize has already been claimed. Enter your name, email &amp; mobile number below to lock your <strong>finalist number</strong> and receive a small gift (value decided by finalist position). We contact finalists ONLY from <strong>business.baapito@gmail.com</strong>.';
      submitBtn.textContent = 'Register & Get Finalist Number →';
    }
  } catch (err) {
    loader.classList.add('hidden');
    gateErr.classList.remove('hidden');
    gateErrMsg.textContent = err.message || 'Session validation failed.';
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  regErr.classList.add('hidden');

  const payload = {
    fullName: document.getElementById('fullName').value.trim(),
    state: document.getElementById('state').value.trim(),
    email: document.getElementById('email').value.trim(),
    mobile: document.getElementById('mobile').value.trim(),
    upiId: document.getElementById('upiId').value.trim(),
    consent: document.getElementById('privacy-consent').checked,
  };

  if (payload.fullName.length < 2) {
    regErr.classList.remove('hidden');
    regErr.textContent = 'Please enter your full name.';
    return;
  }
  if (payload.state.length < 2) {
    regErr.classList.remove('hidden');
    regErr.textContent = 'Please enter or select your state.';
    return;
  }
  if (!payload.consent) {
    regErr.classList.remove('hidden');
    regErr.textContent = 'Please check the explicit consent box before submitting.';
    return;
  }

  submitBtn.disabled = true;
  const origText = submitBtn.textContent;
  submitBtn.textContent = 'Locking Atomic Server Transaction...';

  try {
    await api.submitRegistration(payload);
    window.location.href = 'result.html?welcome=1';
  } catch (err) {
    regErr.classList.remove('hidden');
    regErr.textContent = err.message || 'Registration failed. Please check your details and retry.';
    submitBtn.disabled = false;
    submitBtn.textContent = origText;
  }
});

init();
