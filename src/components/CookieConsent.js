import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { languageFromPathname } from '../i18n/language';
import './CookieConsent.css';
import {
  CONSENT_ACCEPTED,
  CONSENT_REJECTED,
  clearAnalyticsCookies,
  getConsent,
  saveConsent,
} from '../utils/consent';

function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [focusNonce, setFocusNonce] = useState(0);
  const acceptRef = useRef(null);
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);
  const inertedRef = useRef([]);
  const location = useLocation();
  const isEnglish = languageFromPathname(location.pathname) === 'en';

  const restoreInert = useCallback(() => {
    inertedRef.current.forEach(({ element, ariaHidden }) => {
      element.inert = false;
      if (ariaHidden === null) element.removeAttribute('aria-hidden');
      else element.setAttribute('aria-hidden', ariaHidden);
    });
    inertedRef.current = [];
  }, []);

  const closeBanner = useCallback((value) => {
    if (value === CONSENT_REJECTED) clearAnalyticsCookies();
    saveConsent(value);
    restoreInert();
    setVisible(false);
    const back = returnFocusRef.current;
    returnFocusRef.current = null;
    if (back instanceof HTMLElement && document.contains(back)) {
      back.focus();
    }
  }, [restoreInert]);

  const accept = useCallback(() => closeBanner(CONSENT_ACCEPTED), [closeBanner]);
  const reject = useCallback(() => closeBanner(CONSENT_REJECTED), [closeBanner]);

  useEffect(() => {
    const open = () => {
      if (getConsent()) return;
      const active = document.activeElement;
      const dialog = dialogRef.current;
      if (active instanceof HTMLElement && !dialog?.contains(active)) {
        returnFocusRef.current = active;
      }
      setVisible(true);
      setFocusNonce((nonce) => nonce + 1);
    };
    window.addEventListener('kc-open-cookies', open);
    // Primeira visita (ou consentimento expirado): pedir decisão ao utilizador.
    const timer = getConsent() ? null : setTimeout(open, 1000);
    return () => {
      window.removeEventListener('kc-open-cookies', open);
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    acceptRef.current?.focus({ preventScroll: true });
    const dialog = dialogRef.current;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        reject();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const items = [...dialog.querySelectorAll('a[href], button:not([disabled])')];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [visible, focusNonce, reject]);

  useEffect(() => {
    document.documentElement.classList.toggle('cookie-open', visible);
    return () => document.documentElement.classList.remove('cookie-open');
  }, [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    const dialog = dialogRef.current;
    const container = dialog?.parentElement;
    if (!container) return undefined;
    const inerted = [...container.children]
      .filter((element) => element !== dialog && !element.contains(dialog))
      .map((element) => ({ element, ariaHidden: element.getAttribute('aria-hidden') }));
    inertedRef.current = inerted;
    inerted.forEach(({ element }) => {
      element.inert = true;
      element.setAttribute('aria-hidden', 'true');
    });
    return restoreInert;
  }, [visible, restoreInert]);

  if (!visible) return null;

  return (
    <div
      ref={dialogRef}
      className="cookie-banner"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-consent-text"
    >
      <div className="cookie-banner-content">
        <p id="cookie-consent-text">
          {isEnglish
            ? 'This site uses essential cookies for its operation and, only with your consent, analytics cookies to understand how the site is used and improve your experience. Read the '
            : 'Este site utiliza cookies essenciais ao seu funcionamento e, somente com o seu consentimento, cookies analíticos para compreender a utilização do site e melhorar a sua experiência. Consulte a '}
          <Link to={isEnglish ? '/en/privacy' : '/privacidade'}>
            {isEnglish ? 'privacy policy' : 'política de privacidade'}
          </Link>
          .
        </p>
        <div className="cookie-banner-actions">
          <button ref={acceptRef} type="button" className="cookie-btn cookie-btn-accept" onClick={accept}>
            {isEnglish ? 'Accept' : 'Aceitar'}
          </button>
          <button type="button" className="cookie-btn cookie-btn-reject" onClick={reject}>
            {isEnglish ? 'Decline' : 'Recusar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CookieConsent;
