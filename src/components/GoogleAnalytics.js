import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  CONSENT_ACCEPTED,
  CONSENT_EVENT,
  clearAnalyticsCookies,
  getConsent,
} from '../utils/consent';

const GA_MEASUREMENT_ID = process.env.REACT_APP_GA_MEASUREMENT_ID;

function installGaStub() {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
  }
}

function loadGa() {
  if (!GA_MEASUREMENT_ID || document.getElementById('ga-script-src')) return;

  installGaStub();
  const script = document.createElement('script');
  script.id = 'ga-script-src';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
  script.async = true;
  document.head.appendChild(script);

  window.gtag('config', GA_MEASUREMENT_ID, {
    page_path: window.location.pathname,
  });
}

function GoogleAnalytics() {
  const location = useLocation();

  useEffect(() => {
    if (!GA_MEASUREMENT_ID) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[GoogleAnalytics] REACT_APP_GA_MEASUREMENT_ID não configurado: o Google Analytics não será carregado.');
      }
      return undefined;
    }

    const disableKey = `ga-disable-${GA_MEASUREMENT_ID}`;
    let loaded = false;

    const applyConsent = () => {
      if (getConsent() === CONSENT_ACCEPTED) {
        window[disableKey] = false;
        if (!loaded) {
          loadGa();
          loaded = true;
        }
      } else {
        window[disableKey] = true;
        clearAnalyticsCookies();
      }
    };

    applyConsent();
    window.addEventListener(CONSENT_EVENT, applyConsent);

    return () => window.removeEventListener(CONSENT_EVENT, applyConsent);
  }, []);

  useEffect(() => {
    if (!GA_MEASUREMENT_ID || getConsent() !== CONSENT_ACCEPTED) return;
    if (typeof window.gtag === 'function') {
      window.gtag('config', GA_MEASUREMENT_ID, {
        page_path: location.pathname,
      });
    }
  }, [location.pathname]);

  return null;
}

export default GoogleAnalytics;
