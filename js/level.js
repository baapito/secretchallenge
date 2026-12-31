import { api, getSessionToken } from './api.js?v=v16';
import { renderHeader, renderFooter, renderStepper, escapeHtml, showToast } from './ui.js?v=v16';

const level = document.body.dataset.level; // level1 | level2 | level3
const nextPage = document.body.dataset.next; // level2.html | level3.html | register.html

const container = document.getElementById('questions-container');
const submitBar = document.getElementById('submit-bar');
const submitBtn = document.getElementById('submit-btn');
const alertEl = document.getElementById('level-alert');
const attemptChip = document.getElementById('attempt-chip');
const form = document.getElementById('level-form');

let questions = [];
let completedLevels = [];
const draftKey = `baapito_draft_${level}`;

function saveDraft() {
  try {
    const draft = {};
    for (const q of questions) {
      if (q.type === 'mcq') {
        const checked = form.querySelector(`input[name="q_${CSS.escape(q.id)}"]:checked`);
        if (checked) draft[q.id] = checked.value;
      } else {
        const input = form.querySelector(`input[name="q_${CSS.escape(q.id)}"]`);
        if (input && input.value) draft[q.id] = input.value;
      }
    }
    sessionStorage.setItem(draftKey, JSON.stringify(draft));
  } catch {
    // ignore storage errors
  }
}

function loadDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey) || '{}');
  } catch {
    return {};
  }
}

function clearDraft() {
  try { sessionStorage.removeItem(draftKey); } catch {}
}

function showAlert(type, htmlMsg) {
  alertEl.className = `alert ${type}`;
  alertEl.innerHTML = htmlMsg;
}

function renderQuestions(list) {
  const draft = loadDraft();
  container.innerHTML = list.map((q, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const savedVal = draft[q.id] || '';
    const hintHtml = q.hint ? `<div class="q-hint">Hint: ${escapeHtml(q.hint)}</div>` : '';

    if (q.type === 'mcq') {
      const optsHtml = (q.options || []).map((opt) => {
        const checked = savedVal === opt.id ? 'checked' : '';
        return `
          <label class="option-label">
            <input type="radio" name="q_${escapeHtml(q.id)}" value="${escapeHtml(opt.id)}" ${checked} />
            <span>${escapeHtml(opt.label)}</span>
          </label>
        `;
      }).join('');

      return `
        <article class="question-card" id="card_${escapeHtml(q.id)}">
          <div class="q-top">
            <span class="q-badge">Question ${num} / ${list.length} • Multiple Choice</span>
            <span class="q-result-badge hidden" id="badge_${escapeHtml(q.id)}"></span>
          </div>
          <p class="q-prompt">${escapeHtml(q.prompt)}</p>
          ${hintHtml}
          <div class="options-grid">${optsHtml}</div>
        </article>
      `;
    }

    return `
      <article class="question-card" id="card_${escapeHtml(q.id)}">
        <div class="q-top">
          <span class="q-badge">Question ${num} / ${list.length} • Secret Answer</span>
          <span class="q-result-badge hidden" id="badge_${escapeHtml(q.id)}"></span>
        </div>
        <p class="q-prompt">${escapeHtml(q.prompt)}</p>
        ${hintHtml}
        <input
          type="text"
          class="form-input"
          name="q_${escapeHtml(q.id)}"
          value="${escapeHtml(savedVal)}"
          placeholder="Type your answer..."
          autocomplete="off"
          maxlength="120"
        />
      </article>
    `;
  }).join('');

  submitBar.classList.remove('hidden');
  form.addEventListener('input', saveDraft);
  form.addEventListener('change', saveDraft);
}

async function init() {
  renderFooter();
  renderHeader(null);

  try {
    const info = await api.getCompetitionInfo();
    renderHeader(info);
  } catch {
    // non-fatal for header
  }

  if (!getSessionToken()) {
    container.innerHTML = '';
    showAlert('error', 'No active session found. Please accept the official rules on the <a href="index.html" style="text-decoration:underline;color:#fff;">home page</a> to start.');
    attemptChip.textContent = 'Locked';
    renderStepper(level, []);
    return;
  }

  try {
    const state = await api.getSessionState();
    completedLevels = state.completedLevels || [];
    if (state.reviewSubmitted) completedLevels.push('review');
    renderStepper(level, completedLevels);

    if (state.registered) {
      window.location.href = 'result.html';
      return;
    }

    const data = await api.getLevelQuestions(level);
    questions = data.questions || [];
    const remaining = Math.max(0, (data.maxAttempts ?? 15) - (data.attemptsUsed ?? 0));
    attemptChip.textContent = `Attempts left: ${remaining}`;

    if (data.alreadyCompleted) {
      showAlert('success', `You have already cleared this level! <a href="${escapeHtml(nextPage)}" style="text-decoration:underline;color:#fff;font-weight:600;">Continue to next stage →</a>`);
    }

    if (questions.length === 0) {
      container.innerHTML = '<div class="alert error">No active questions are configured for this level yet.</div>';
      return;
    }

    renderQuestions(questions);
  } catch (err) {
    container.innerHTML = '';
    attemptChip.textContent = 'Access Denied';
    const dest = err.redirect || 'index.html';
    showAlert('error', `${escapeHtml(err.message)} <br/><a href="${escapeHtml(dest)}" class="btn btn-secondary btn-sm mt-2">Go to Required Step →</a>`);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  alertEl.classList.add('hidden');

  const answers = {};
  let missingCount = 0;

  for (const q of questions) {
    let val = '';
    if (q.type === 'mcq') {
      const checked = form.querySelector(`input[name="q_${CSS.escape(q.id)}"]:checked`);
      val = checked ? checked.value : '';
    } else {
      const input = form.querySelector(`input[name="q_${CSS.escape(q.id)}"]`);
      val = input ? input.value.trim() : '';
    }
    if (!val) missingCount++;
    answers[q.id] = val;
  }

  if (missingCount > 0) {
    showAlert('error', `Please answer all questions before submitting (${missingCount} unanswered).`);
    return;
  }

  submitBtn.disabled = true;
  const origText = submitBtn.textContent;
  submitBtn.textContent = 'Verifying on Secure Server...';

  try {
    const res = await api.verifyLevelAnswers(level, answers);
    attemptChip.textContent = `Attempts left: ${res.attemptsRemaining}`;

    let firstWrongEl = null;
    for (const item of res.results || []) {
      const card = document.getElementById(`card_${item.questionId}`);
      const badge = document.getElementById(`badge_${item.questionId}`);
      if (!card || !badge) continue;
      card.classList.remove('is-correct', 'is-incorrect');
      badge.classList.remove('hidden', 'correct', 'incorrect');

      if (item.status === 'correct') {
        card.classList.add('is-correct');
        badge.classList.add('correct');
        badge.textContent = 'Correct';
      } else {
        card.classList.add('is-incorrect');
        badge.classList.add('incorrect');
        badge.textContent = 'Incorrect';
        if (!firstWrongEl) firstWrongEl = card;
      }
    }

    if (res.levelCompleted) {
      clearDraft();
      showAlert('success', `<strong>LEVEL COMPLETED!</strong> All ${res.totalCount} answers verified on the server. Unlocking next stage...`);
      showToast('Level cleared! Moving ahead...');
      setTimeout(() => {
        window.location.href = nextPage;
      }, 950);
    } else {
      showAlert(
        'error',
        `<strong>${res.correctCount} / ${res.totalCount} correct.</strong> Please fix the highlighted incorrect answers and try again. (${res.attemptsRemaining} attempts remaining)`
      );
      if (firstWrongEl) firstWrongEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      submitBtn.disabled = false;
      submitBtn.textContent = origText;
    }
  } catch (err) {
    showAlert('error', escapeHtml(err.message || 'Verification failed. Please retry.'));
    submitBtn.disabled = false;
    submitBtn.textContent = origText;
  }
});

init();
