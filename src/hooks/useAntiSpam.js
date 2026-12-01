import { useState, useRef } from 'react';

const MIN_FILL_TIME_MS = 3000;

function useAntiSpam() {
  const [honeypot, setHoneypot] = useState('');
  const mountedAt = useRef(Date.now());

  const isHoneypotTriggered = () => honeypot.trim() !== '';
  const isTooFast = () => Date.now() - mountedAt.current < MIN_FILL_TIME_MS;

  return {
    honeypot,
    setHoneypot,
    isHoneypotTriggered,
    isTooFast,
  };
}

export default useAntiSpam;
