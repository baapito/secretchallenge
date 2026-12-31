/**
 * BAAPITO SECRET CHALLENGE — Public Frontend Configuration
 * ============================================================================
 * IMPORTANT SECURITY NOTE:
 *   - NEVER put private keys, service account JSON, admin passwords, or
 *     competition answer keys in this file!
 *   - Public Firebase web config values below are safe to publish once you
 *     enable strict Firestore Security Rules + App Check.
 *   - `mode: 'local'` runs against the local Node server (`npm start`).
 *   - Switch to `mode: 'firebase'` when deploying to GitHub Pages with your
 *     Firebase project!
 * ============================================================================
 */

const IS_LOCAL_DEV =
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname === 'localhost';

window.BAAPITO_CONFIG = {
  // Auto-selects 'local' on your computer and 'firebase' on GitHub Pages!
  mode: IS_LOCAL_DEV ? 'local' : 'firebase',

  // Local Node server API base path (same origin)
  localApiBase: '/api',

  // Production Firebase Web App Config (public client config — safe to publish!)
  firebase: {
    apiKey: 'AIzaSyCJsKmlCLNFZr5o-dgveHKY_rz_eQpXfqg',
    authDomain: 'baapito-secret-challenge.firebaseapp.com',
    projectId: 'baapito-secret-challenge',
    storageBucket: 'baapito-secret-challenge.firebasestorage.app',
    messagingSenderId: '911475625327',
    appId: '1:911475625327:web:21f02ed6b701da69ecec9a',
    measurementId: 'G-H4RDGFXNXK',
  },

  // Cloud Functions region (must match functions/index.js)
  functionsRegion: 'asia-south1',

  // Firebase App Check reCAPTCHA v3 site key (PUBLIC site key only!)
  // Paste your Site Key here after creating reCAPTCHA v3 for baapito.github.io
  recaptchaSiteKey: '',

  // Organiser branding
  competitionName: 'BAAPITO SECRET CHALLENGE',
  organiser: 'Baapito',
  contactEmail: 'business.baapito@gmail.com',
};
