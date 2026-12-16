import { useEffect, useState } from 'react';
import { selectionKey, selectionToHash, type ArchiveSelection } from '../features/archive/selection';

export default function CopyLinkButton({ selection }: { selection: ArchiveSelection }) {
  const [copied, setCopied] = useState(false);
  const key = selectionKey(selection);

  useEffect(() => {
    setCopied(false);
  }, [key]);

  if (!('clipboard' in navigator)) return null;

  const copyLink = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}${selectionToHash(selection)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button type="button" className="copy-link" onClick={copyLink}>
      {copied ? 'Copied' : 'Copy link'}
    </button>
  );
}
