import { useState, useEffect } from 'react';
import { localDate } from '@/lib/idle';

/**
 * Today's date (YYYY-MM-DD). Re-checks whenever the app is brought back to the
 * front, so an installed window left open for days doesn't show stale counts.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => localDate());

  useEffect(() => {
    const refresh = () => setToday(localDate());
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return today;
}
