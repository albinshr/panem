import { useEffect, useRef, useState } from 'react';
import { track } from '../lib/metrics';
import { selectionKey, selectionToPath, type ArchiveSelection } from '../features/archive/selection';

export default function CopyLinkButton({ selection }: { selection: ArchiveSelection }) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const key = selectionKey(selection);
  const [canCopy, setCanCopy] = useState(false);

  useEffect(() => setCanCopy('clipboard' in navigator), []);

  useEffect(() => {
    setCopied(false);
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, [key]);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  if (!canCopy) return null;

  const copyLink = async () => {
    try {
      const url = `${import.meta.env.VITE_SITE_URL ?? 'https://panem.pages.dev'}${selectionToPath(selection)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      track('share_copy', { path: selectionToPath(selection) });
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => {
        setCopied(false);
        timeoutRef.current = null;
      }, 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button type="button" className="copy-link" aria-live="polite" onClick={copyLink}>
      {copied ? 'Copied' : 'Copy link'}
    </button>
  );
}
