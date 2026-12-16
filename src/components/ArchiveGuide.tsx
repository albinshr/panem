import { useRef } from 'react';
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
      <div className="guide-mast"><span>Panem Archives</span><form method="dialog"><button autoFocus aria-label="Close archive guide">Close ×</button></form></div>
      <h2 id="guide-title">About the archive</h2>
      <p>This fan-made guide to Suzanne Collins’s Hunger Games was built with help from AI. It contains spoilers for all five novels. It has no affiliation with Collins, Scholastic, or Lionsgate.</p>
      <h3>Reading the records</h3>
      <p>Some Games fill a novel. Others survive as a name or a passing reference. A missing name means the archive has no entry for it. It doesn’t mean nobody won.</p>
      <p>Book canon means the novels establish a detail. Adaptation records draw on films or companion materials. A question mark marks a detail the books do not confirm. These records cite the <a href="https://thehungergames.fandom.com/wiki/The_Hunger_Games_Wiki">Hunger Games Wiki</a>. The separate <a href="https://the-hunger-games-archives.fandom.com/wiki/1st_Hunger_Games">Hunger Games Archives Wiki</a> tells a fan-written history, including named victors for years the novels leave blank. Open “Fan account” on a Games page to read that version. It never contributes to the book records or quiz. Both wikis credit their contributors under <a href="https://www.fandom.com/licensing">Fandom’s community license</a>.</p>
      <h3>Why two maps?</h3>
      <p>The district map shows contiguous territories. The geographic view places settlements, farms, and rail lines on a map of North America. Neither gives surveyed borders. Readers disagree even about what lies between districts: compare the discussions of <a href="https://www.reddit.com/r/Hungergames/comments/1y6lkz3/why_are_the_borders_like_that/">district borders</a> and <a href="https://www.reddit.com/r/Hungergames/comments/1yiq01d/map_i_made_of_panem/">settlements in the wilderness</a>.</p>
      <h3>Found a mistake?</h3>
      <p><a href="https://github.com/albinshr/panem/issues/new">Suggest a correction</a> with the record link and, if you have it, a book chapter or source page.</p>
      <p><small>Display lettering: Science Gothic, <a href="/licenses/science-gothic.txt">SIL Open Font License</a>.</small></p>
    </dialog>
  </>;
}
