import { api, getSessionToken } from './api.js?v=v16';
import { renderHeader, renderFooter, renderStepper } from './ui.js?v=v16';

const loader = document.getElementById('review-loader');
const lockedCard = document.getElementById('review-locked');
const lockedMsg = document.getElementById('review-locked-msg');
const reviewCard = document.getElementById('review-card');
const reviewForm = document.getElementById('review-form');
const reviewErr = document.getElementById('review-error');
const reviewBtn = document.getElementById('review-btn');

async function init() {
  renderFooter();
  renderHeader(null);
  try { renderHeader(await api.getCompetitionInfo()); } catch {}

  if (!getSessionToken()) {
    loader.classList.add('hidden');
    lockedCard.classList.remove('hidden');
    lockedMsg.textContent = 'Start from the homepage and finish all 3 levels first.';
    renderStepper('review', []);
    return;
  }

  try {
    const state = await api.getSessionState();
    const completed = state.completedLevels || [];
    renderStepper('review', completed);

    if (state.registered) {
      window.location.href = 'result.html?welcome=1';
      return;
    }

    const missing = ['level1', 'level2', 'level3'].find((l) => !completed.includes(l));
    if (missing) {
      loader.classList.add('hidden');
      lockedCard.classList.remove('hidden');
      lockedMsg.textContent = `Complete ${missing.toUpperCase()} first before writing your review.`;
      return;
    }

    if (state.reviewSubmitted) {
      window.location.href = 'register.html';
      return;
    }

    loader.classList.add('hidden');
    reviewCard.classList.remove('hidden');
  } catch (err) {
    loader.classList.add('hidden');
    lockedCard.classList.remove('hidden');
    lockedMsg.textContent = err.message || 'Session expired. Please start from the homepage.';
  }
}

reviewForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  reviewErr.classList.add('hidden');
  const review = document.getElementById('review-text').value.trim();

  if (!review) {
    reviewErr.classList.remove('hidden');
    reviewErr.textContent = 'Please write something (anything you like) to continue.';
    document.getElementById('review-text').focus();
    return;
  }

  reviewBtn.disabled = true;
  reviewBtn.textContent = 'Saving Review...';
  try {
    await api.submitReview(review);
    window.location.href = 'register.html';
  } catch (err) {
    reviewErr.classList.remove('hidden');
    reviewErr.textContent = err.message || 'Could not save review. Please try again.';
    reviewBtn.disabled = false;
    reviewBtn.textContent = 'Submit Review & Go to Claim Page →';
  }
});

init();
