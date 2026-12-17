import { useEffect, useRef, useState } from 'react';
import { track } from '../lib/metrics';
import { selectionToPath, type ArchiveSelection } from '../features/archive/selection';

export default function CopyLinkButton({ selection, fanAccount = false }: { selection: ArchiveSelection; fanAccount?: boolean }) {
  const path = selectionToPath(selection) + (fanAccount ? '#fan-chronicle' : '');
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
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

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && 'share' in navigator);
  }, []);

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

  const share = async () => {
    const url = new URL(path, import.meta.env.VITE_SITE_URL || window.location.origin).href;
    try {
      await navigator.share({ title: document.title, url });
      track('share_native', { path });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy();
    }
  };

  const copyButton = <button type="button" className={fanAccount ? "fan-share" : "copy-link"} aria-live="polite" onClick={copy}>{copied ? 'Copied' : fanAccount ? 'Copy fan account link' : 'Copy link'}</button>;
  const fallbackDialog = fallback && <dialog ref={manual} className="archive-guide share-fallback" aria-label="Share this record" onClose={() => setFallback('')}>
    <form method="dialog"><label>Copy this record’s address<input readOnly value={fallback} ref={input} /></label><button>Done</button></form>
  </dialog>;

  if (fanAccount) return <>{copyButton}{fallbackDialog}</>;
  return <span className="record-share-actions">
    {canShare && <button type="button" className="share-link" onClick={share}>Share</button>}
    {copyButton}
    {fallbackDialog}
  </span>;
}
