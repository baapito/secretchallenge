import { api, getMode, getLocalAdminKey, setLocalAdminKey, getAdminSessionToken } from './api.js?v=v16';
import { renderHeader, renderFooter, escapeHtml, formatDateTime, showToast } from './ui.js?v=v16';

// Helpers to convert UTC ISO <-> easy typed IST text ("YYYY-MM-DD HH:MM")
function isoToIstLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
}

function isoToIstTyped(iso) {
  const local = isoToIstLocal(iso);
  return local ? local.replace('T', ' ') : '';
}

/**
 * Parse flexibly typed IST date/time strings into UTC ISO:
 *   - "2027-01-01 00:00" or "2027-01-01T00:00"
 *   - "2027-01-05 11:59 PM" / "2027-01-05 6:30 am"
 *   - "01/01/2027 00:00" or "05-01-2027 11:59 PM" (DD/MM/YYYY)
 *   - "2027-01-01" (defaults to 00:00 IST)
 */
function istLocalToIso(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';

  // Already full ISO with timezone? Keep directly
  if (/[zZ]|[+\-]\d{2}:\d{2}$/.test(s)) {
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }

  let year, month, day, hour = 0, minute = 0, ampm = '';

  // Match YYYY-MM-DD [HH:MM[:SS]] [AM|PM]
  let m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?)?$/i);
  if (m) {
    year = Number(m[1]); month = Number(m[2]); day = Number(m[3]);
    if (m[4] !== undefined) { hour = Number(m[4]); minute = Number(m[5]); }
    ampm = (m[6] || '').toUpperCase();
  } else {
    // Match DD/MM/YYYY or DD-MM-YYYY [HH:MM[:SS]] [AM|PM]
    m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[T\s]+(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?)?$/i);
    if (!m) return '';
    day = Number(m[1]); month = Number(m[2]); year = Number(m[3]);
    if (m[4] !== undefined) { hour = Number(m[4]); minute = Number(m[5]); }
    ampm = (m[6] || '').toUpperCase();
  }

  if (ampm === 'PM' && hour < 12) hour += 12;
  if (ampm === 'AM' && hour === 12) hour = 0;

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return '';
  }

  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date(`${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00+05:30`);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

const loginSection = document.getElementById('login-section');
const dashboardSection = document.getElementById('dashboard-section');
const localLoginForm = document.getElementById('local-login-form');
const fbLoginForm = document.getElementById('firebase-login-form');
const loginError = document.getElementById('login-error');
const adminAlert = document.getElementById('admin-alert');
const resetDemoBtn = document.getElementById('reset-demo-btn');

let cachedOverview = null;

function showAdminAlert(type, msg) {
  adminAlert.className = `alert ${type}`;
  adminAlert.textContent = msg;
  adminAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => adminAlert.classList.add('hidden'), 6000);
}

function toggleTypeFields() {
  const isMcq = document.getElementById('q-type').value === 'mcq';
  document.getElementById('mcq-options-group').classList.toggle('hidden', !isMcq);
  document.getElementById('alt-group').classList.toggle('hidden', isMcq);
  document.getElementById('typo-group').classList.toggle('hidden', isMcq);
}

function getNextOrderForLevel(level) {
  const list = (cachedOverview?.questions || []).filter((q) => q.level === level);
  if (list.length === 0) return 1;
  const maxOrder = list.reduce((max, q) => Math.max(max, Number(q.order) || 0), 0);
  return maxOrder + 1;
}

function resetQuestionForm(keepLevel = true) {
  const levelEl = document.getElementById('q-level');
  const selectedLevel = keepLevel ? levelEl.value : 'level1';
  document.getElementById('q-form-title').textContent = 'Add / Edit Question & Private Answer Key';
  document.getElementById('q-id').value = '';
  levelEl.value = selectedLevel;
  document.getElementById('q-prompt').value = '';
  document.getElementById('q-hint').value = '';
  document.getElementById('q-options').value = '';
  document.getElementById('q-answer').value = '';
  document.getElementById('q-alternatives').value = '';
  document.getElementById('q-order').value = String(getNextOrderForLevel(selectedLevel));
  document.getElementById('q-enabled').value = 'true';
  document.getElementById('q-allow-typo').checked = true;
  document.getElementById('q-max-typo').value = '1';
  toggleTypeFields();
}

function renderQuestionsTable() {
  const tbody = document.getElementById('questions-tbody');
  const filter = document.getElementById('filter-level').value;
  const list = (cachedOverview?.questions || []).filter((q) => filter === 'all' || q.level === filter);

  tbody.innerHTML = list.map((q) => `
    <tr>
      <td class="mono">${escapeHtml(q.level)} #${escapeHtml(q.order)}</td>
      <td><span class="tag">${escapeHtml(q.type)}</span></td>
      <td>
        <div>${escapeHtml(q.prompt)}</div>
        ${q.hint ? `<div class="form-help">Hint: ${escapeHtml(q.hint)}</div>` : ''}
      </td>
      <td class="mono">
        <strong>${escapeHtml(q.answerKey?.answer || '—')}</strong>
        ${q.answerKey?.alternatives?.length ? `<div class="form-help">Alt: ${escapeHtml(q.answerKey.alternatives.join(', '))}</div>` : ''}
      </td>
      <td><span class="tag ${q.enabled ? 'green' : 'red'}">${q.enabled ? 'Active' : 'Hidden'}</span></td>
      <td style="white-space:nowrap;">
        <button class="btn btn-secondary btn-sm" data-toggle="${escapeHtml(q.id)}" data-level="${escapeHtml(q.level)}" data-enabled="${q.enabled ? 'true' : 'false'}">${q.enabled ? 'Hide' : 'Show'}</button>
        <button class="btn btn-secondary btn-sm" data-edit="${escapeHtml(q.id)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-del="${escapeHtml(q.id)}" data-level="${escapeHtml(q.level)}">Del</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="6" class="text-muted text-center">No questions found.</td></tr>';

  tbody.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = cachedOverview.questions.find((item) => item.id === btn.dataset.edit);
      if (!q) return;
      document.getElementById('q-form-title').textContent = `Editing Question: ${q.id}`;
      document.getElementById('q-id').value = q.id;
      document.getElementById('q-level').value = q.level;
      document.getElementById('q-type').value = q.type;
      document.getElementById('q-order').value = q.order ?? 1;
      document.getElementById('q-enabled').value = q.enabled ? 'true' : 'false';
      document.getElementById('q-prompt').value = q.prompt || '';
      document.getElementById('q-hint').value = q.hint || '';
      document.getElementById('q-options').value = (q.options || []).map((o) => `${o.id}: ${o.label}`).join('\n');
      document.getElementById('q-answer').value = q.answerKey?.answer || '';
      document.getElementById('q-alternatives').value = (q.answerKey?.alternatives || []).join(', ');
      document.getElementById('q-allow-typo').checked = Boolean(q.answerKey?.allowTypo);
      document.getElementById('q-max-typo').value = String(q.answerKey?.maxTypoDistance ?? 1);
      toggleTypeFields();
      document.getElementById('q-form-title').scrollIntoView({ behavior: 'smooth' });
    });
  });

  tbody.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const nextEnabled = btn.dataset.enabled !== 'true';
        await api.adminToggleQuestion(btn.dataset.toggle, btn.dataset.level, nextEnabled);
        showToast(nextEnabled ? 'Question is now live!' : 'Question hidden');
        await loadDashboard();
      } catch (err) {
        showAdminAlert('error', err.message);
      }
    });
  });

  tbody.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm(`Delete question "${btn.dataset.del}" and its private answer key?`)) return;
      try {
        await api.adminDeleteQuestion(btn.dataset.del, btn.dataset.level);
        showToast('Question deleted');
        await loadDashboard();
      } catch (err) {
        showAdminAlert('error', err.message);
      }
    });
  });
}

function renderOverview(data) {
  cachedOverview = data;
  const s = data.settings;
  const st = data.stats;

  document.getElementById('stats-grid').innerHTML = `
    <div class="stat-card">
      <div class="label">Competition Status</div>
      <div class="value" style="font-size:1.35rem;text-transform:uppercase;color:${s.competitionStatus === 'active' ? 'var(--green)' : 'var(--red)'};">${escapeHtml(s.competitionStatus)}</div>
    </div>
    <div class="stat-card">
      <div class="label">Main Prize</div>
      <div class="value" style="font-size:1.35rem;color:${s.prizeClaimed ? '#b45309' : 'var(--teal)'};">${s.prizeClaimed ? 'CLAIMED' : 'UNCLAIMED'}</div>
    </div>
    <div class="stat-card">
      <div class="label">Total Finishers</div>
      <div class="value">${st.totalParticipants}</div>
    </div>
    <div class="stat-card">
      <div class="label">Eligible Finalists</div>
      <div class="value">${st.finalistCount}</div>
    </div>
    <div class="stat-card">
      <div class="label">Active Questions</div>
      <div class="value">${st.questionCounts.level1 + st.questionCounts.level2 + st.questionCounts.level3}</div>
    </div>
  `;

  const wBox = document.getElementById('winner-box');
  if (data.winner) {
    const w = data.winner;
    wBox.innerHTML = `
      <div class="meta-strip" style="margin:12px 0;">
        <div class="meta-item"><span class="k">Name</span><span class="v">${escapeHtml(w.fullName)}</span></div>
        <div class="meta-item"><span class="k">State</span><span class="v">${escapeHtml(w.state || '—')}</span></div>
        <div class="meta-item"><span class="k">Email</span><span class="v">${escapeHtml(w.email)}</span></div>
        <div class="meta-item"><span class="k">Mobile</span><span class="v">${escapeHtml(w.mobile)}</span></div>
        <div class="meta-item"><span class="k">UPI ID</span><span class="v mono">${escapeHtml(w.upiId || 'Not provided')}</span></div>
      </div>
      ${w.review ? `<div class="alert info"><strong>Winner Review:</strong> ${escapeHtml(w.review)}</div>` : ''}
      <div class="form-help">Participant ID: <span class="mono">${escapeHtml(w.id)}</span> • Server Timestamp: ${escapeHtml(formatDateTime(w.registeredAt))}</div>
    `;
  } else {
    wBox.innerHTML = '<p class="text-muted">No winner yet. The ₹500 main prize is still unclaimed.</p>';
  }

  // Finalists
  const fBody = document.getElementById('finalists-tbody');
  fBody.innerHTML = (data.finalists || []).map((p) => `
    <tr>
      <td class="mono"><span class="tag winner">${p.finalistNumber ? '#' + escapeHtml(p.finalistNumber) : '—'}</span></td>
      <td class="mono">${escapeHtml(p.id)}</td>
      <td>${escapeHtml(p.fullName)}</td>
      <td>${escapeHtml(p.state || '—')}</td>
      <td>${escapeHtml(p.email)}</td>
      <td>${escapeHtml(p.mobile)}</td>
      <td class="mono">${escapeHtml(p.upiId || '—')}</td>
      <td style="max-width:220px;white-space:normal;">${escapeHtml(p.review || '—')}</td>
      <td>${escapeHtml(formatDateTime(p.registeredAt))}</td>
    </tr>
  `).join('') || '<tr><td colspan="9" class="text-muted text-center">No finalists registered yet.</td></tr>';

  // Settings form — show exact typed text if saved, else IST formatted date
  document.getElementById('s-status').value = s.competitionStatus || 'active';
  document.getElementById('s-max-attempts').value = String(s.maxAttemptsPerLevel ?? 15);
  document.getElementById('s-start').value = s.startDateText || isoToIstTyped(s.startDate);
  document.getElementById('s-end').value = s.endDateText || isoToIstTyped(s.endDate);
  document.getElementById('s-fin-text').value = s.finalistRewardText || '';
  document.getElementById('s-demo-notice').checked = Boolean(s.demoNotice);

  // Audit logs
  document.getElementById('audit-tbody').innerHTML = (data.auditLogs || []).map((l) => {
    const { id, action, timestamp, ...rest } = l;
    return `
      <tr>
        <td class="mono" style="white-space:nowrap;">${escapeHtml(formatDateTime(timestamp))}</td>
        <td><span class="tag">${escapeHtml(action)}</span></td>
        <td class="mono" style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(JSON.stringify(rest))}</td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="3" class="text-muted text-center">No audit events recorded yet.</td></tr>';

  renderQuestionsTable();
  // Auto-suggest next Display Order when creating a new question (not editing)
  if (!document.getElementById('q-id').value.trim()) {
    document.getElementById('q-order').value = String(
      getNextOrderForLevel(document.getElementById('q-level').value)
    );
  }
}

async function loadDashboard() {
  try {
    const data = await api.adminGetOverview();
    loginSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');
    renderOverview(data);
  } catch (err) {
    dashboardSection.classList.add('hidden');
    loginSection.classList.remove('hidden');
    loginError.classList.remove('hidden');
    loginError.textContent = err.message || 'Authentication failed.';
  }
}

// Tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
  });
});

document.getElementById('q-type').addEventListener('change', toggleTypeFields);
document.getElementById('q-level').addEventListener('change', () => {
  // Only auto-update Display Order when adding a NEW question
  if (!document.getElementById('q-id').value.trim()) {
    document.getElementById('q-order').value = String(
      getNextOrderForLevel(document.getElementById('q-level').value)
    );
  }
});
document.getElementById('filter-level').addEventListener('change', renderQuestionsTable);
document.getElementById('q-reset-form').addEventListener('click', resetQuestionForm);
document.getElementById('refresh-btn').addEventListener('click', loadDashboard);

document.getElementById('logout-btn').addEventListener('click', async () => {
  await api.adminSignOutFirebase();
  window.location.reload();
});

document.getElementById('export-btn').addEventListener('click', async () => {
  try {
    const { csv, filename } = await api.adminExportParticipants();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'baapito-participants.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('CSV exported securely!');
  } catch (err) {
    showAdminAlert('error', err.message);
  }
});

resetDemoBtn.addEventListener('click', async () => {
  if (!confirm('Reset ALL local demo participants, winner lock, and questions back to fresh demo defaults?')) return;
  try {
    await api.adminResetDemoLocal();
    showToast('Local demo state reset!');
    await loadDashboard();
  } catch (err) {
    showAdminAlert('error', err.message);
  }
});

document.getElementById('question-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const type = document.getElementById('q-type').value;
  const options = type === 'mcq'
    ? document.getElementById('q-options').value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const m = line.match(/^([a-zA-Z0-9]+)\s*[:.)]\s*(.+)$/);
          return m ? { id: m[1].toLowerCase(), label: m[2].trim() } : { id: String.fromCharCode(97 + idx), label: line };
        })
    : [];

  const promptText = document.getElementById('q-prompt').value.trim();
  const answerText = document.getElementById('q-answer').value.trim();
  if (!promptText) {
    showAdminAlert('error', 'Please enter Question Text before saving.');
    document.getElementById('q-prompt').focus();
    return;
  }
  if (!answerText) {
    showAdminAlert('error', 'Please enter the Correct Answer before saving.');
    document.getElementById('q-answer').focus();
    return;
  }

  const payload = {
    id: document.getElementById('q-id').value.trim() || undefined,
    level: document.getElementById('q-level').value,
    type,
    order: Number(document.getElementById('q-order').value) || 1,
    enabled: document.getElementById('q-enabled').value === 'true',
    prompt: promptText,
    hint: document.getElementById('q-hint').value.trim(),
    options,
    answerKey: {
      answer: answerText,
      alternatives: document.getElementById('q-alternatives').value.split(',').map((s) => s.trim()).filter(Boolean),
      allowTypo: type === 'text' && document.getElementById('q-allow-typo').checked,
      maxTypoDistance: Number(document.getElementById('q-max-typo').value) || 0,
    },
  };

  try {
    await api.adminSaveQuestion(payload);
    showAdminAlert('success', 'Question and private answer key saved!');
    await loadDashboard();
    resetQuestionForm(true);
  } catch (err) {
    showAdminAlert('error', err.message);
  }
});

document.getElementById('settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const rawStart = document.getElementById('s-start').value.trim();
  const rawEnd = document.getElementById('s-end').value.trim();
  // Save exact typed text unconditionally; also parse into UTC ISO if it's a recognizable date!
  const startIso = rawStart ? istLocalToIso(rawStart) : '';
  const endIso = rawEnd ? istLocalToIso(rawEnd) : '';

  const payload = {
    competitionStatus: document.getElementById('s-status').value,
    maxAttemptsPerLevel: Number(document.getElementById('s-max-attempts').value),
    startDateText: rawStart,
    endDateText: rawEnd,
    finalistRewardText: document.getElementById('s-fin-text').value.trim(),
    demoNotice: document.getElementById('s-demo-notice').checked,
  };
  if (startIso) payload.startDate = startIso;
  if (endIso) payload.endDate = endIso;

  try {
    await api.adminUpdateSettings(payload);
    showAdminAlert('success', 'Competition settings updated!');
    await loadDashboard();
  } catch (err) {
    showAdminAlert('error', err.message);
  }
});

localLoginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.classList.add('hidden');
  setLocalAdminKey(document.getElementById('local-admin-key').value.trim());
  await loadDashboard();
});

const requestOtpBtn = document.getElementById('request-otp-btn');
const otpVerifyForm = document.getElementById('otp-verify-form');
const otpInfo = document.getElementById('otp-info');

if (requestOtpBtn) {
  requestOtpBtn.addEventListener('click', async () => {
    loginError.classList.add('hidden');
    requestOtpBtn.disabled = true;
    requestOtpBtn.textContent = 'Generating New 6-Digit Code...';
    try {
      await api.adminRequestOtp();
      otpInfo.className = 'alert success';
      otpInfo.innerHTML = '<strong>New 6-digit code ready!</strong> Open <strong>Firebase Console → Firestore → <code>admin_settings</code> → <code>login_otp</code></strong> and enter the 6-digit <code>code</code> below within 5 minutes.';
      document.getElementById('otp-code').value = '';
      document.getElementById('otp-code').focus();
    } catch (err) {
      loginError.classList.remove('hidden');
      loginError.textContent = err.message || 'Could not generate code. Please wait a moment and try again.';
    } finally {
      requestOtpBtn.disabled = false;
      requestOtpBtn.textContent = 'Generate New 6-Digit Code in Firestore';
    }
  });
}

if (otpVerifyForm) {
  otpVerifyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    const code = document.getElementById('otp-code').value.trim();
    if (!/^\d{6}$/.test(code)) {
      loginError.classList.remove('hidden');
      loginError.textContent = 'Please enter the exact 6-digit number from Firestore.';
      return;
    }
    const btn = document.getElementById('verify-otp-btn');
    btn.disabled = true;
    btn.textContent = 'Verifying Code...';
    try {
      await api.adminVerifyOtp(code);
      await loadDashboard();
    } catch (err) {
      loginError.classList.remove('hidden');
      loginError.textContent = err.message || 'Invalid or expired 6-digit code.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Unlock Admin Dashboard →';
    }
  });
}

async function init() {
  renderFooter();
  renderHeader(null);
  try { renderHeader(await api.getCompetitionInfo()); } catch {}

  if (getMode() === 'firebase') {
    fbLoginForm.classList.remove('hidden');
    if (getAdminSessionToken()) await loadDashboard();
  } else {
    localLoginForm.classList.remove('hidden');
    resetDemoBtn.classList.remove('hidden');
    if (getLocalAdminKey()) await loadDashboard();
  }
}

init();
