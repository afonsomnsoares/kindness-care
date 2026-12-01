export const CONSENT_KEY = 'cookieConsent';
export const CONSENT_ACCEPTED = 'accepted';
export const CONSENT_REJECTED = 'rejected';
export const CONSENT_EVENT = 'kindnesscare:consent';

export const CONSENT_META_KEY = 'cookieConsentMeta';
export const CONSENT_VERSION = 1;
const CONSENT_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;

function isConsentValue(value) {
  return value === CONSENT_ACCEPTED || value === CONSENT_REJECTED;
}

function readConsentMeta() {
  try {
    const raw = localStorage.getItem(CONSENT_META_KEY);
    if (!raw) return null;
    const meta = JSON.parse(raw);
    return meta && typeof meta === 'object' ? meta : null;
  } catch {
    return null;
  }
}

export function consentIsStale() {
  const meta = readConsentMeta();
  if (!meta) return false;
  if (meta.version !== CONSENT_VERSION) return true;
  const savedAt = Date.parse(meta.savedAt);
  return !Number.isFinite(savedAt) || Date.now() - savedAt > CONSENT_MAX_AGE_MS;
}

export function getConsent() {
  try {
    if (consentIsStale()) return null;
    const meta = readConsentMeta();
    const value = localStorage.getItem(CONSENT_KEY) || (meta && meta.value);
    return isConsentValue(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveConsent(value) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
    localStorage.setItem(
      CONSENT_META_KEY,
      JSON.stringify({ value, version: CONSENT_VERSION, savedAt: new Date().toISOString() })
    );
  } catch {}
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

export function clearAnalyticsCookies() {
  if (typeof document === 'undefined') return;
  const currentPath = typeof window !== 'undefined' && window.location.pathname
    ? window.location.pathname
    : '/';
  const paths = [...new Set(['/', currentPath])];

  document.cookie.split(';').forEach((entry) => {
    const name = entry.split('=')[0].trim();
    if (name !== '_ga' && !name.startsWith('_ga_')) return;
    paths.forEach((path) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=${path}`;
    });
  });
}
