import type { Source } from '../types/schema';

export default function Badge({ source }: { source: Source }) {
  return (
    <span className="badge-wrap" title={`${source} source`}>
      <i className={`badge ${source}`} aria-hidden="true" />
      <span className="sr-only">{source} source</span>
    </span>
  );
}
