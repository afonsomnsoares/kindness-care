import { useState, useRef } from 'react';

const MIN_FILL_TIME_MS = 3000;

function useAntiSpam() {
  const [honeypot, setHoneypot] = useState('');
  const mountedAt = useRef(Date.now());

  const isHoneypotTriggered = () => honeypot.trim() !== '';
  const isTooFast = () => Date.now() - mountedAt.current < MIN_FILL_TIME_MS;
  const isBot = () => isHoneypotTriggered() || isTooFast();

  return {
    honeypot,
    setHoneypot,
    isBot,
    isHoneypotTriggered,
    isTooFast,
    startedAt: mountedAt.current,
  };
}

export default useAntiSpam;
