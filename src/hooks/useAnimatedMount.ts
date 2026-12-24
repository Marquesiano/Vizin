import { useEffect, useState } from 'react';

export function useAnimatedMount(isOpen: boolean, durationMs = 220) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
      return;
    }

    if (!shouldRender) return;

    setIsClosing(true);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
      setIsClosing(false);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [isOpen, durationMs, shouldRender]);

  return { shouldRender, isClosing };
}
