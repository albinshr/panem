import Badge from '../../components/Badge';
import { mapInsights } from './map-insights';

export default function MapInsights() {
  return (
    <>
      <h2>Read the map</h2>
      <p className="guide-copy">
        Select a district to open its archive record. The default view shows inhabited
        Panem rather than a filled landmass: compact settlements, production hinterlands,
        rail corridors, wilderness, and ruins. Continuous borders belong to a Capitol
        administrative overlay. Exact district placement remains uncertain, and routes are approximate.
      </p>

      <div className="section-title">What the default shows</div>
      <div className="insight-list">
        {mapInsights.map((insight) => (
          <article className="insight" key={insight.id}>
            <div className={`insight-status ${insight.status.replace(/\s/g, '-')}`}>
              {insight.status}
            </div>
            <h3>{insight.title}</h3>
            <p>{insight.body}</p>
          </article>
        ))}
      </div>

      <div className="section-title">Source legend</div>
      <div className="source-legend" aria-label="Source legend">
        <span>
          <Badge source="canon" /> canon
        </span>
        <span>
          <Badge source="fanon" /> fanon
        </span>
        <span>
          <Badge source="theory" /> theory
        </span>
      </div>
      <p className="guide-source">
        Canon is stated in the books. Fanon is community inference. Theory is disputed
        guesswork. Community reading from r/Hungergames informs the placements and routes.
      </p>
    </>
  );
}
