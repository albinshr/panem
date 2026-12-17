import { plainClick } from '../../components/RecordLink';
import SourceKey from '../../components/SourceKey';
import { navigateTo } from '../archive/selection';
import { mapInsights } from './map-insights';

export default function MapInsights({ fanCanonEnabled }: { fanCanonEnabled: boolean }) {
  return (
    <section id="map-guide" aria-labelledby="map-guide-heading">
      <h2 className="section-title" id="map-guide-heading">Reading the map</h2>
      {mapInsights.map((insight) => (
        <details className="map-explainer" key={insight.title}>
          <summary>{insight.title}</summary>
          <p>{insight.body}</p>
        </details>
      ))}
      <SourceKey />
      {fanCanonEnabled && <a className="field-notes-link" href="/field-notes/" onClick={(event) => {
        if (!plainClick(event)) return;
        event.preventDefault();
        navigateTo('/field-notes/');
      }}>Browse the fan archive <span aria-hidden="true">↗</span></a>}
      <p><a className="field-notes-link" href="/theories/">Read fan theories</a></p>
      <p><a className="field-notes-link" href="/about/">About the archive and its sources</a></p>
    </section>
  );
}
