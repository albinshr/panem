import { plainClick } from '../../components/RecordLink';
import Badge from '../../components/Badge';
import { navigateTo } from '../archive/selection';
import { mapInsights } from './map-insights';

const sources = [
  ['canon', 'Stated in the books'],
  ['adaptation', 'From a screen adaptation'],
  ['fanon', 'A common fan interpretation'],
  ['theory', 'A disputed reading'],
] as const;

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
      <h3 className="section-title">Source key</h3>
      <dl className="source-key">{sources.map(([source, label]) => (
        <div key={source}><dt><Badge source={source} />{source}</dt><dd>{label}</dd></div>
      ))}</dl>
      <a className="field-notes-link" href="/field-notes/" onClick={(event) => {
        if (!plainClick(event)) return;
        event.preventDefault();
        navigateTo('/field-notes/');
      }}>Browse the fan archive <span aria-hidden="true">↗</span></a>
    </section>
  );
}
