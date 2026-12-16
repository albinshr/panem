import { plainClick } from '../../components/RecordLink';
import SourceKey from '../../components/SourceKey';
import { navigateTo } from '../archive/selection';
import { mapInsights } from './map-insights';

export default function MapInsights() {
  return (
    <section aria-labelledby="map-guide-heading">
      <h3 className="section-title" id="map-guide-heading">Reading the map</h3>
      {mapInsights.map((insight) => (
        <details className="map-explainer" key={insight.title}>
          <summary>{insight.title}</summary>
          <p>{insight.body}</p>
        </details>
      ))}
      <SourceKey />
      <a className="field-notes-link" href="/field-notes/" onClick={(event) => {
        if (!plainClick(event)) return;
        event.preventDefault();
        navigateTo('/field-notes/');
      }}>Browse the fan archive <span aria-hidden="true">↗</span></a>
    </section>
  );
}
