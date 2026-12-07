import { useEffect, useState } from 'react';

const HOVER_MEDIA_QUERY =
  '(hover: hover) and (pointer: fine) and (min-width: 768px)';

/**
 * Returns true only on desktop/fine-pointer devices at md+ widths (>= 768px).
 * On mobile viewports (< 768px) or touch devices, returns false so tap replaces hover.
 */
export function useCanHover(): boolean {
  const [canHover, setCanHover] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia(HOVER_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(HOVER_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setCanHover(event.matches);
    };
    setCanHover(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return canHover;
}
