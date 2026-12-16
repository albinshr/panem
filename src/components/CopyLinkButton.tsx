import { useEffect, useRef, useState } from 'react';
import { selectionKey, selectionToHash, type ArchiveSelection } from '../features/archive/selection';

export default function CopyLinkButton({ selection }: { selection: ArchiveSelection }) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const key = selectionKey(selection);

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

  if (!('clipboard' in navigator)) return null;

  const copyLink = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}${window.location.search}${selectionToHash(selection)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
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
