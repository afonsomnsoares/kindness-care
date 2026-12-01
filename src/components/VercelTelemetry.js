import { useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import {
  CONSENT_ACCEPTED,
  CONSENT_EVENT,
  CONSENT_KEY,
  CONSENT_META_KEY,
  getConsent,
} from '../utils/consent';

function hasConsent() {
  return getConsent() === CONSENT_ACCEPTED;
}

function VercelTelemetry() {
  const [allowed, setAllowed] = useState(hasConsent);

  useEffect(() => {
    const sync = () => setAllowed(hasConsent());
    const onStorage = (event) => {
      if (event.key === null || event.key === CONSENT_KEY || event.key === CONSENT_META_KEY) {
        sync();
      }
    };
    window.addEventListener(CONSENT_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CONSENT_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const beforeSend = useCallback((event) => (hasConsent() ? event : null), []);

  if (!allowed) return null;

  return (
    <>
      <Analytics beforeSend={beforeSend} />
      <SpeedInsights beforeSend={beforeSend} />
    </>
  );
}

export default VercelTelemetry;
