import { plainClick } from '../../components/RecordLink';
import { navigateTo } from '../archive/selection';
import { storyTours, tourStartPath } from '../tours/tours';

const links: [string, string][] = [
  ['/districts/capitol/', 'The Capitol'],
  ['/districts/12/', 'District 12'],
  ['/districts/', 'All districts'],
  ['/games/', 'Games by year'],
  ['/people/', 'Characters and victors'],
  ['/arena/', 'Daily arena'],
  ['/reaping/', 'Reaping Sixteen'],
  ['/reading-room/', 'Reading room'],
  ['/field-notes/', 'Fan archive'],
  ['/about/', 'Sources and map notes'],
];

export default function HomeMapGuide() {
  return (
    <section className="atlas-guide" aria-labelledby="home-map-title">
      <div className="atlas-guide-copy">
        <h1 id="home-map-title">Interactive Hunger Games map of Panem</h1>
        <p>
          Explore the Capitol and all 13 districts, then open a district for its industry, map placement, tributes, victors, and Games record.
          The archive follows all 75 Hunger Games, with book canon, film canon, inference, and fan-written history labeled separately.
        </p>
        <p>
          The novels place the Capitol in the Rockies and District 12 in Appalachia, but they do not print official district borders.
          This map marks uncertain geography as interpretation.
        </p>
      </div>
      <nav className="atlas-guide-links" aria-label="Popular archive pages">
        {links.map(([path, label]) => (
          <a key={path} href={path} onClick={(event) => {
            if (!plainClick(event)) return;
            event.preventDefault();
            navigateTo(path);
          }}>{label}</a>
        ))}
      </nav>
      <nav className="atlas-guide-tours" aria-label="Guided story tours">
        <span>Story tours</span>
        {storyTours.map((tour) => {
          const path = tourStartPath(tour);
          return <a key={tour.id} href={path} onClick={(event) => {
            if (!plainClick(event)) return;
            event.preventDefault();
            navigateTo(path);
          }}>{tour.title}</a>;
        })}
      </nav>
    </section>
  );
}
