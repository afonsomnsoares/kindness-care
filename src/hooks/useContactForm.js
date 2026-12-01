import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../components/Toast';
import useAntiSpam from './useAntiSpam';

const CONTACT_ENDPOINT = '/api/contact';

/**
 * Shared form state + anti-spam for Contacts.js and PousadasForm.js.
 *
 * Submissions go to our own serverless function, which holds the Web3Forms
 * access key server-side and performs validation / rate limiting. The browser
 * never sees the mail service credentials.
 *
 * @param {object} params
 * @param {object} params.initialData
 * @param {(formData: object) => object} params.buildPayload
 * @param {string} params.successKey
 * @param {string} params.errorKey
 */
function useContactForm({ initialData, buildPayload, successKey, errorKey }) {
  const { t, i18n } = useTranslation();
  const addToast = useToast();
  const initialDataRef = useRef(initialData);

  const [formData, setFormData] = useState(initialData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const {
    honeypot,
    setHoneypot,
    isHoneypotTriggered,
    isTooFast,
  } = useAntiSpam();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prevState) => ({
      ...prevState,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Bots that fill the hidden honeypot: pretend success, do not send.
    if (isHoneypotTriggered()) {
      addToast(t(successKey), 'success');
      setFormData(initialDataRef.current);
      setHoneypot('');
      return;
    }

    // Humans who click too quickly: ask them to wait (do not fake success).
    if (isTooFast()) {
      addToast(t('forms.tooFastToast'), 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = buildPayload(formData);
      const turnstileToken = typeof window !== 'undefined' && window.turnstile
        ? window.turnstile.getResponse?.() || ''
        : '';

      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          ...payload,
          website: honeypot,
          consent: true,
          lang: i18n.language?.startsWith('en') ? 'en' : 'pt',
          'cf-turnstile-response': turnstileToken,
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        addToast(t(successKey), 'success');
        setFormData(initialDataRef.current);
        setHoneypot('');
      } else {
        throw new Error(result.message || 'Erro no envio');
      }
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') {
        console.error('Contact submission failed:', error.message);
      }
      addToast(t(errorKey), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    formData,
    setFormData,
    handleChange,
    handleSubmit,
    isSubmitting,
    honeypot,
    setHoneypot,
  };
}

export default useContactForm;
