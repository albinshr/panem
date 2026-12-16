import { useEffect, useRef, useState } from 'react';
import { track } from '../lib/metrics';
import { selectionToPath, type ArchiveSelection } from '../features/archive/selection';

export default function CopyLinkButton({ selection, fanAccount = false }: { selection: ArchiveSelection; fanAccount?: boolean }) {
  const path = selectionToPath(selection) + (fanAccount ? '#fan-chronicle' : '');
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState('');
  const manual = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setCopied(false);
    manual.current?.close();
    setFallback('');
    return () => window.clearTimeout(timer.current);
  }, [path]);

  useEffect(() => {
    if (!fallback) return;
    manual.current?.showModal();
    input.current?.focus();
    input.current?.select();
  }, [fallback]);

  const copy = async () => {
    const url = new URL(path, import.meta.env.VITE_SITE_URL || window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      track('share_copy', { path });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard permission and HTTPS aren't guaranteed, even when the API exists.
      setFallback(url);
    }
  };

  return <>
    <button type="button" className={fanAccount ? "fan-share" : "copy-link"} aria-live="polite" onClick={copy}>{copied ? 'Copied' : fanAccount ? 'Copy fan account link' : 'Copy link'}</button>
    {fallback && <dialog ref={manual} className="archive-guide share-fallback" aria-label="Share this record" onClose={() => setFallback('')}>
      <form method="dialog"><label>Copy this record’s address<input readOnly value={fallback} ref={input} /></label><button>Done</button></form>
    </dialog>}
  </>;
}
