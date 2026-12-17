import { useCallback, useEffect, useState } from 'react';

const key = 'panem:fan-canon';

export function useFanCanonPreference(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabledState] = useState(true);

  useEffect(() => {
    const read = () => setEnabledState(localStorage.getItem(key) !== 'off');
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    localStorage.setItem(key, next ? 'on' : 'off');
  }, []);

  return [enabled, setEnabled];
}
