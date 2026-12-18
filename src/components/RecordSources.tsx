import type { RecordSource } from '../types/schema';

/** Revision IDs record the versions used by the importer. Links open the current articles: Fandom restricts old revisions. */
export default function RecordSources({ sources, attribution = 'The Hunger Games Wiki contributors' }: { sources: RecordSource[]; attribution?: string }) {
  const unique = [...new Map(sources.map(source => [`${source.url}#${source.revisionId}`, source])).values()];
  if (!unique.length) return null;
  return <section id="record-sources" className="dossier-sources record-section-anchor" tabIndex={-1}>
    <h2 className="section-title">Sources</h2>
    <p>{attribution}, CC BY-SA. Revision numbers record the article versions this record draws on.</p>
    <ul>{unique.map(source => <li key={`${source.url}-${source.revisionId}`}><a href={source.url}>{source.title}</a> <small>rev. {source.revisionId}</small></li>)}</ul>
  </section>;
}
