import { api } from './api.js?v=lb1';
import { renderHeader, renderFooter, escapeHtml, formatDateTime } from './ui.js?v=lb1';

const loader = document.getElementById('lb-loader');
const errBox = document.getElementById('lb-error');
const content = document.getElementById('lb-content');
const refreshBtn = document.getElementById('lb-refresh-btn');

async function loadLeaderboard() {
  errBox.classList.add('hidden');
  try {
    const data = await api.getLeaderboard();
    loader.classList.add('hidden');
    content.classList.remove('hidden');

    document.getElementById('lb-prize').textContent = data.prizeAmount ?? 500;
    document.getElementById('lb-total-badge').textContent = `${data.totalFinishers ?? 0} Total Finishers`;

    const wBox = document.getElementById('lb-winner-box');
    if (data.winner) {
      wBox.innerHTML = `
        <div class="meta-strip" style="margin:8px 0 0;">
          <div class="meta-item">
            <span class="k">Rank</span>
            <span class="v" style="color:var(--yellow);">🥇 #1 Winner</span>
          </div>
          <div class="meta-item">
            <span class="k">Name</span>
            <span class="v">${escapeHtml(data.winner.displayName)}</span>
          </div>
          <div class="meta-item">
            <span class="k">State</span>
            <span class="v">${escapeHtml(data.winner.state || '—')}</span>
          </div>
          <div class="meta-item">
            <span class="k">Verified At</span>
            <span class="v" style="font-size:0.86rem;">${escapeHtml(formatDateTime(data.winner.registeredAt))}</span>
          </div>
        </div>
      `;
    } else {
      wBox.innerHTML = `
        <div class="alert info" style="margin:0;">
          <strong>Main ₹${escapeHtml(data.prizeAmount ?? 500)} prize is still UNCLAIMED!</strong>
          Be the first player to crack all 35 questions and register to take #1 spot.
        </div>
      `;
    }

    const tbody = document.getElementById('lb-finalists-tbody');
    const list = data.finalists || [];
    tbody.innerHTML = list.length
      ? list.map((f) => `
          <tr>
            <td><span class="tag winner">#${escapeHtml(f.finalistNumber)}</span></td>
            <td><strong>${escapeHtml(f.displayName)}</strong></td>
            <td>${escapeHtml(f.state || '—')}</td>
            <td class="mono" style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(formatDateTime(f.registeredAt))}</td>
          </tr>
        `).join('')
      : '<tr><td colspan="4" class="text-muted text-center">No finalists registered yet.</td></tr>';
  } catch (err) {
    loader.classList.add('hidden');
    errBox.classList.remove('hidden');
    errBox.textContent = err.message || 'Could not load leaderboard right now. Please try again.';
  }
}

async function init() {
  renderFooter();
  renderHeader(null);
  try {
    renderHeader(await api.getCompetitionInfo());
  } catch {}
  await loadLeaderboard();
}

if (refreshBtn) refreshBtn.addEventListener('click', loadLeaderboard);

init();
