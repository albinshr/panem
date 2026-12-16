import RecordLink from '../../components/RecordLink';
import { type ArchiveSelection } from '../archive/selection';
import plate from './district-12-plate.svg';

const route: { year: number; title: string; selection: ArchiveSelection }[] = [
  { year: 10, title: 'Lucy Gray Baird', selection: { type: 'person', id: 'lucy-gray-baird' } },
  { year: 50, title: 'Haymitch Abernathy', selection: { type: 'person', id: 'haymitch-abernathy' } },
  { year: 74, title: 'Two victors from Twelve', selection: { type: 'game', id: 74 } },
];

export default function DistrictFeature({ onOpen }: { onOpen: (selection: ArchiveSelection) => void }) {
  return (
    <>
      <div className="folio-line"><span>From the archive</span><span>District file · 12</span></div>
      <figure className="district-plate">
        <img src={plate} width="600" height="235" alt="An illustrated mine headframe above rail wagons in the Appalachian hills." />
        <figcaption><span>Appalachian coalfields</span><span>Fig. 12</span></figcaption>
      </figure>
      <h2 className="feature-heading">Coal country</h2>
      <p className="feature-intro">The miners of District 12 live in the Seam, on the edge of the woods. Katniss Everdeen grew up there. So did her hunting partner, Gale Hawthorne.</p>
      <RecordLink className="record-cta" selection={{ type: 'district', id: '12' }} onOpen={onOpen}>Open District 12 <span aria-hidden="true">→</span></RecordLink>
      <section className="reading-route" aria-labelledby="route-heading">
        <h2 id="route-heading" className="section-title">District 12 in the Games</h2>
        <ol>{route.map(({ year, title, selection }) => (
          <li key={year}><RecordLink selection={selection} onOpen={onOpen}><span className="route-year">Games {String(year).padStart(2, '0')}</span><span>{title}</span><span className="route-arrow" aria-hidden="true">↗</span></RecordLink></li>
        ))}</ol>
      </section>
    </>
  );
}
