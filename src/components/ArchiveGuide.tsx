import { useEffect, useRef, useState } from 'react';
import { SITE_NAME, FAN_WIKI_FIRST_GAMES_URL } from '../config/site';
import Breadcrumbs from './Breadcrumbs';
import SourceKey from './SourceKey';
import './archive-guide.scss';

function GuideContents({ inDialog = false }: { inDialog?: boolean }) {
  const Heading = inDialog ? 'h3' : 'h2';
  return <div className="archive-guide-copy">
    <p>{SITE_NAME} is an independent, fan-made guide to Suzanne Collins’s Hunger Games. It was built with help from AI and has no affiliation with Collins, Scholastic, or Lionsgate. Expect spoilers for all five novels.</p>
    <Heading>How we choose sources</Heading>
    <p>The novels are the starting point for book records. When a name, age, or victory year comes from a film, a companion guide, or an early screenplay, a tag identifies that source. A missing victor means the archive has no name to give, not that nobody won.</p>
    <SourceKey />
    <p>The <a href="https://thehungergames.fandom.com/wiki/The_Hunger_Games_Wiki">Hunger Games Wiki</a> collects references from the novels and adaptations. Source links in the records open the wiki articles; revision numbers record the versions used here.</p>
    <Heading>How to read the character art</Heading>
    <p>The same illustrated portrait follows each character through the archive. Where a book describes someone’s appearance, the portrait caption cites the source. Other features are imagined. Fan-written players have their own portraits. When a character has a documented story object, open it beneath the portrait to see the drawing and its source.</p>
    <Heading>A separate fan history</Heading>
    <p>The <a href={FAN_WIKI_FIRST_GAMES_URL}>Hunger Games Archives Wiki</a> tells its own stories. Each Games page prints that version under a fan-canon label, alongside any book or adaptation record. Its victors never count toward book records or quiz answers. Use the Fan canon switch beside search to show or hide these accounts. Both wikis publish their community text under <a href="https://www.fandom.com/licensing">CC BY-SA 3.0</a>.</p>
    <Heading>Why two maps?</Heading>
    <p>The district map shows contiguous territories. The geographic view places settlements, farms, and rail lines on a map of North America. Neither gives surveyed borders. Readers disagree even about what lies between districts: compare the discussions of <a href="https://www.reddit.com/r/Hungergames/comments/1y6lkz3/why_are_the_borders_like_that/">district borders</a> and <a href="https://www.reddit.com/r/Hungergames/comments/1yiq01d/map_i_made_of_panem/">settlements in the wilderness</a>.</p>
    <Heading>Maps of individual Games</Heading>
    <p>A Games page can show a diagram of its arena or a study of its setting. These are original illustrations based on the cited account, not official surveys. Where the source leaves the arena unknown, the national map stays in place. An elimination list follows recorded placements; a shared range does not tell us which tribute died first.</p>
    <Heading>Found a mistake?</Heading>
    <p><a href="https://github.com/albinshr/panem/issues/new">Suggest a correction</a> with the record link and, if you have it, a book chapter or source page.</p>
    <p><small>Display lettering: Science Gothic, <a href="/licenses/science-gothic.txt">SIL Open Font License</a>.</small></p>
  </div>;
}

export function AboutPanel({ onClose }: { onClose: () => void }) {
  return <aside id="archive-panel" className="panel about-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button type="button" className="panel-close" onClick={onClose} aria-label="Close About page">✕</button>
    <Breadcrumbs current="About" onHome={onClose} />
    <h1 id="panel-heading" tabIndex={-1}>About the archive</h1>
    <GuideContents />
  </aside>;
}

export default function ArchiveGuide() {
  const [open, setOpen] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open && !modal.current?.open) modal.current?.showModal(); }, [open]);
  return <>
    <button type="button" className="about-trigger" aria-haspopup="dialog" aria-label="Quick guide about the archive" onClick={() => setOpen(true)}>Quick guide</button>
    {open && <dialog className="archive-guide" ref={modal} aria-labelledby="guide-title" onClose={() => setOpen(false)} onCancel={event => event.stopPropagation()} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.current?.close();
    }}>
      <div className="guide-mast"><span>{SITE_NAME}</span><form method="dialog"><button autoFocus aria-label="Close archive guide">Close ×</button></form></div>
      <h2 id="guide-title">About the archive</h2>
      <GuideContents inDialog />
    </dialog>}
  </>;
}
