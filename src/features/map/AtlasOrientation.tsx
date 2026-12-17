import { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'panem-atlas-orientation-v1';

function rememberDismissal() {
  try {
    window.localStorage.setItem(STORAGE_KEY, 'dismissed');
  } catch {
    // Private browsing can deny storage; the card still closes for this visit.
  }
}

export default function AtlasOrientation({ onShowDistrict }: { onShowDistrict: () => void }) {
  const [visible, setVisible] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const actionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem(STORAGE_KEY) === 'dismissed';
    } catch {
      dismissed = false;
    }
    if (dismissed) return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setVisible(true);
  }, []);

  const restoreFocus = () => {
    window.requestAnimationFrame(() => {
      const previous = previousFocus.current;
      const target = previous && previous !== document.body && previous.isConnected
        ? previous
        : document.querySelector<HTMLElement>('.map-stage');
      target?.focus({ preventScroll: true });
    });
  };

  const dismiss = () => {
    rememberDismissal();
    setVisible(false);
    restoreFocus();
  };

  useEffect(() => {
    if (!visible) return;
    actionRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      dismiss();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  if (!visible) return null;
  return (
    <aside className="atlas-orientation" role="dialog" aria-modal="false" aria-labelledby="atlas-orientation-title" aria-describedby="atlas-orientation-copy">
      <h2 id="atlas-orientation-title">Start with District 12</h2>
      <p id="atlas-orientation-copy">Tap a district. Drag or zoom the drawing. Pick a year below.</p>
      <div className="atlas-orientation-actions">
        <button type="button" ref={actionRef} className="atlas-orientation-primary" onClick={() => {
          rememberDismissal();
          setVisible(false);
          onShowDistrict();
        }}>Show me District 12</button>
        <button type="button" className="atlas-orientation-dismiss" onClick={dismiss}>Got it</button>
      </div>
    </aside>
  );
}
