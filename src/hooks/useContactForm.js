import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../components/Toast';
import useAntiSpam from './useAntiSpam';

const WEB3FORMS_URL = 'https://api.web3forms.com/submit';

/**
 * Shared form state + anti-spam for Contacts.js and PousadasForm.js.
 * Submits to Web3Forms (https://api.web3forms.com/submit).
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

    const accessKey = process.env.REACT_APP_WEB3FORMS_ACCESS_KEY || '';
    if (!accessKey) {
      console.error('REACT_APP_WEB3FORMS_ACCESS_KEY is not configured.');
      addToast(t(errorKey), 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = buildPayload(formData);
      const isPousadas = payload._type === 'pousadas';
      const subject = isPousadas
        ? `Pedido Pousadas de Portugal - ${payload.nome || ''}`.trim()
        : `Novo Contacto Website - ${payload.nome || ''}${
            payload.assunto ? ` (${payload.assunto})` : ''
          }`.trim();

      const response = await fetch(WEB3FORMS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: accessKey,
          subject,
          from_name: 'Kindness & Care',
          replyto: payload.email,
          email: payload.email,
          botcheck: false,
          lang: i18n.language?.startsWith('en') ? 'en' : 'pt',
          ...payload,
        }),
      });

      const result = await response.json();

      if (result.success) {
        addToast(t(successKey), 'success');
        setFormData(initialDataRef.current);
        setHoneypot('');
      } else {
        throw new Error(result.message || 'Erro no envio');
      }
    } catch (error) {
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
