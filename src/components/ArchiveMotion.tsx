import { useLayoutEffect, useRef, type RefObject } from 'react';

// Trigger on committed navigation, never on first paint or a data refresh. The
// browser owns the animation; nothing waits for it to finish before taking input.
function useEntry(key: string, plate?: RefObject<SVGSVGElement | null>) {
  const previous = useRef(key);
  useLayoutEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    const target = plate ? plate.current : document.getElementById('panel-heading');
    if (!target?.animate) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) return;

    // Do not transform the map itself: its geometry and gesture hit targets
    // must remain registered to the pointer throughout an edition change.
    const frames = plate
      ? [{ opacity: 0.48 }, { opacity: 1 }]
      : [{ opacity: 0.68, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }];
    const ink = target.animate(frames, {
      duration: plate ? 230 : 210,
      easing: 'cubic-bezier(.22,.72,.25,1)',
    });
    const cancel = () => ink.cancel();
    preference.addEventListener('change', cancel);
    return () => {
      preference.removeEventListener('change', cancel);
      cancel();
    };
  }, [key, plate]);
}

export function usePlateEntry(edition: string, plate: RefObject<SVGSVGElement | null>) {
  useEntry(edition, plate);
}

export function useRecordEntry(path: string) {
  useEntry(path);
}
