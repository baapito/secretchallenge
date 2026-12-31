/**
 * BAAPITO SECRET CHALLENGE — Unified Backend API Client
 * ----------------------------------------------------------------------------
 * Supports BOTH:
 *   1. `mode: 'local'`    -> talks to local Node server `/api/*`
 *   2. `mode: 'firebase'` -> talks to Firebase Cloud Functions v2 + App Check + Auth
 *
 * Notice:
 *   - Stores ONLY the opaque server-issued `sessionToken` in sessionStorage
 *     (never stores answers, completion flags, or prize status as trusted truth!).
 *   - Even if a user edits sessionStorage manually, the backend rejects any
 *     request whose server-side progression record is incomplete.
 */

const SESSION_KEY = 'baapito_session_token';
const LOCAL_ADMIN_KEY = 'baapito_local_admin_key';
const ADMIN_SESSION_KEY = 'baapito_admin_session_token';

export function getAdminSessionToken() {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminSessionToken(token) {
  try {
    if (token) sessionStorage.setItem(ADMIN_SESSION_KEY, token);
    else sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getSessionToken() {
  try {
    return sessionStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setSessionToken(token) {
  try {
    if (token) sessionStorage.setItem(SESSION_KEY, token);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getLocalAdminKey() {
  try {
    return sessionStorage.getItem(LOCAL_ADMIN_KEY) || '';
  } catch {
    return '';
  }
}

export function setLocalAdminKey(key) {
  try {
    if (key) sessionStorage.setItem(LOCAL_ADMIN_KEY, key);
    else sessionStorage.removeItem(LOCAL_ADMIN_KEY);
  } catch {
    // ignore
  }
}

export function getMode() {
  return window.BAAPITO_CONFIG?.mode === 'firebase' ? 'firebase' : 'local';
}

// -------------------- Local HTTP Transport --------------------

async function localFetch(path, { method = 'GET', body = null, admin = false } = {}) {
  const base = window.BAAPITO_CONFIG?.localApiBase || '/api';
  const headers = { 'Accept': 'application/json' };
  const token = getSessionToken();
  if (token) headers['X-Session-Token'] = token;
  if (admin) {
    const k = getLocalAdminKey();
    if (k) headers['X-Admin-Key'] = k;
  }
  if (body !== null) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('Export failed.');
    return await res.text();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.redirect = data.redirect || null;
    throw err;
  }
  return data;
}

// -------------------- Firebase SDK Lazy Loader (CDN v13.5.1) --------------------

let fbPromise = null;
const FB_VER = '13.5.1';

async function loadFirebase() {
  if (fbPromise) return fbPromise;
  fbPromise = (async () => {
    const cfg = window.BAAPITO_CONFIG;
    const [appMod, fnsMod, authMod, appCheckMod] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-functions.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app-check.js`),
    ]);

    const app = appMod.initializeApp(cfg.firebase);

    if (cfg.recaptchaSiteKey) {
      appCheckMod.initializeAppCheck(app, {
        provider: new appCheckMod.ReCaptchaV3Provider(cfg.recaptchaSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }

    const functions = fnsMod.getFunctions(app, cfg.functionsRegion || 'asia-south1');
    const auth = authMod.getAuth(app);
    return { functions, auth, authMod, httpsCallable: fnsMod.httpsCallable };
  })();
  return fbPromise;
}

async function fbCall(name, payload = {}) {
  const { functions, httpsCallable } = await loadFirebase();
  const fn = httpsCallable(functions, name);
  const res = await fn(payload);
  return res.data;
}

// -------------------- Unified Public API --------------------

export const api = {
  async getCompetitionInfo() {
    return getMode() === 'firebase' ? fbCall('getCompetitionInfo') : localFetch('/status');
  },

  async getLeaderboard() {
    return getMode() === 'firebase' ? fbCall('getLeaderboard') : localFetch('/leaderboard');
  },

  async startSession(acceptedRules) {
    const data = getMode() === 'firebase'
      ? await fbCall('startSession', { acceptedRules })
      : await localFetch('/session/start', { method: 'POST', body: { acceptedRules } });
    if (data.sessionToken) setSessionToken(data.sessionToken);
    return data;
  },

  async getSessionState() {
    return getMode() === 'firebase'
      ? fbCall('getSessionState', { sessionToken: getSessionToken() })
      : localFetch('/session/state');
  },

  async getLevelQuestions(level) {
    return getMode() === 'firebase'
      ? fbCall('getLevelQuestions', { sessionToken: getSessionToken(), level })
      : localFetch(`/questions/${encodeURIComponent(level)}`);
  },

  async verifyLevelAnswers(level, answers) {
    return getMode() === 'firebase'
      ? fbCall('verifyLevelAnswers', { sessionToken: getSessionToken(), level, answers })
      : localFetch(`/verify/${encodeURIComponent(level)}`, { method: 'POST', body: { answers } });
  },

  async submitReview(review) {
    return getMode() === 'firebase'
      ? fbCall('submitReview', { sessionToken: getSessionToken(), review })
      : localFetch('/review', { method: 'POST', body: { review } });
  },

  async submitRegistration(payload) {
    return getMode() === 'firebase'
      ? fbCall('submitRegistration', { sessionToken: getSessionToken(), ...payload })
      : localFetch('/register', { method: 'POST', body: payload });
  },

  async getSessionResult() {
    return getMode() === 'firebase'
      ? fbCall('getSessionResult', { sessionToken: getSessionToken() })
      : localFetch('/session/result');
  },

  async lookupResultByEmail(email) {
    return getMode() === 'firebase'
      ? fbCall('lookupResultByEmail', { email })
      : localFetch('/result/lookup', { method: 'POST', body: { email } });
  },

  // -------------------- Admin API (Firestore 6-Digit OTP) --------------------

  async adminRequestOtp() {
    return fbCall('adminRequestOtp');
  },

  async adminVerifyOtp(code) {
    const data = await fbCall('adminVerifyOtp', { code });
    if (data.adminSessionToken) setAdminSessionToken(data.adminSessionToken);
    return data;
  },

  async adminSignOutFirebase() {
    if (getMode() === 'firebase') {
      const tok = getAdminSessionToken();
      if (tok) {
        try { await fbCall('adminLogout', { adminSessionToken: tok }); } catch {}
      }
      setAdminSessionToken('');
    } else {
      setLocalAdminKey('');
    }
  },

  async adminGetOverview() {
    return getMode() === 'firebase'
      ? fbCall('adminGetOverview', { adminSessionToken: getAdminSessionToken() })
      : localFetch('/admin/overview', { admin: true });
  },

  async adminSaveQuestion(questionPayload) {
    return getMode() === 'firebase'
      ? fbCall('adminSaveQuestion', { ...questionPayload, adminSessionToken: getAdminSessionToken() })
      : localFetch('/admin/questions', { method: 'POST', body: questionPayload, admin: true });
  },

  async adminDeleteQuestion(id, level) {
    return getMode() === 'firebase'
      ? fbCall('adminDeleteQuestion', { id, level, adminSessionToken: getAdminSessionToken() })
      : localFetch(`/admin/questions/${encodeURIComponent(id)}`, { method: 'DELETE', admin: true });
  },

  async adminToggleQuestion(id, level, enabled) {
    return getMode() === 'firebase'
      ? fbCall('adminToggleQuestion', { id, level, enabled, adminSessionToken: getAdminSessionToken() })
      : localFetch(`/admin/questions/${encodeURIComponent(id)}/toggle`, { method: 'POST', admin: true });
  },

  async adminUpdateSettings(settingsPayload) {
    return getMode() === 'firebase'
      ? fbCall('adminUpdateSettings', { ...settingsPayload, adminSessionToken: getAdminSessionToken() })
      : localFetch('/admin/settings', { method: 'POST', body: settingsPayload, admin: true });
  },

  async adminExportParticipants() {
    if (getMode() === 'firebase') {
      return fbCall('adminExportParticipants', { adminSessionToken: getAdminSessionToken() });
    }
    const csv = await localFetch('/admin/export', { admin: true });
    return { csv, filename: 'baapito-participants.csv' };
  },

  async adminResetDemoLocal() {
    if (getMode() !== 'local') throw new Error('Reset is only available in local demo mode.');
    return localFetch('/admin/reset-demo', { method: 'POST', admin: true });
  },
};
