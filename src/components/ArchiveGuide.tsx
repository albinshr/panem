import { SITE_NAME, FAN_WIKI_FIRST_GAMES_URL } from '../config/site';
import { useRef } from 'react';
import SourceKey from './SourceKey';
import './archive-guide.scss';

export default function ArchiveGuide() {
  const modal = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="about-trigger" aria-haspopup="dialog" onClick={() => modal.current?.showModal()}>About</button>
    <dialog className="archive-guide" ref={modal} aria-labelledby="guide-title" onCancel={event => event.stopPropagation()} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.current?.close();
    }}>
      <div className="guide-mast"><span>{SITE_NAME}</span><form method="dialog"><button autoFocus aria-label="Close archive guide">Close ×</button></form></div>
      <h2 id="guide-title">About the archive</h2>
      <p>This fan-made guide to Suzanne Collins’s Hunger Games was built with help from AI. It contains spoilers for all five novels. It has no affiliation with Collins, Scholastic, or Lionsgate.</p>
      <h3>Reading the records</h3>
      <p>Some Games fill a novel. Others survive as a name or a passing reference. A missing name means the archive has no entry for it. It doesn’t mean nobody won.</p>
      <SourceKey />
      <p>The <a href="https://thehungergames.fandom.com/wiki/The_Hunger_Games_Wiki">Hunger Games Wiki</a> documents the novels and adaptations. The separate <a href={FAN_WIKI_FIRST_GAMES_URL}>Hunger Games Archives Wiki</a> tells its own stories. Open “Fan account” on a Games page to read its version. Its victors never count toward book records or quiz answers. Both wikis publish under <a href="https://www.fandom.com/licensing">Fandom’s community license</a>.</p>
      <h3>Why two maps?</h3>
      <p>The district map shows contiguous territories. The geographic view places settlements, farms, and rail lines on a map of North America. Neither gives surveyed borders. Readers disagree even about what lies between districts: compare the discussions of <a href="https://www.reddit.com/r/Hungergames/comments/1y6lkz3/why_are_the_borders_like_that/">district borders</a> and <a href="https://www.reddit.com/r/Hungergames/comments/1yiq01d/map_i_made_of_panem/">settlements in the wilderness</a>.</p>
      <h3>Found a mistake?</h3>
      <p><a href="https://github.com/albinshr/panem/issues/new">Suggest a correction</a> with the record link and, if you have it, a book chapter or source page.</p>
      <p><small>Display lettering: Science Gothic, <a href="/licenses/science-gothic.txt">SIL Open Font License</a>.</small></p>
    </dialog>
  </>;
}
