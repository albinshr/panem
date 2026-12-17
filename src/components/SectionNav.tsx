import type { ArchiveSelection, IndexPath } from '../features/archive/selection';
import { plainClick } from './RecordLink';

type SectionKey = 'districts' | 'games' | 'people' | 'reading-room' | 'theories' | 'field-notes';

const sections: { key: SectionKey; title: string; path: string }[] = [
  { key: 'districts', title: 'Districts', path: '/districts/' },
  { key: 'games', title: 'Games', path: '/games/' },
  { key: 'people', title: 'People', path: '/people/' },
  { key: 'reading-room', title: 'Reading room', path: '/reading-room/' },
  { key: 'theories', title: 'Theories', path: '/theories/' },
  { key: 'field-notes', title: 'Fan archive', path: '/field-notes/' },
];

export function sectionForRoute(selection: ArchiveSelection | null, indexPage: IndexPath | null): SectionKey | null {
  if (selection?.type === 'district') return 'districts';
  if (selection?.type === 'game') return 'games';
  if (selection?.type === 'person' || selection?.type === 'tribute') return 'people';
  if (selection?.type === 'fan-tribute') return 'field-notes';
  if (indexPage === 'districts' || indexPage === 'games' || indexPage === 'people' || indexPage === 'reading-room' || indexPage === 'field-notes') return indexPage;
  return null;
}

export default function SectionNav({ active, fanCanonEnabled, onOpen }: {
  active: SectionKey | null;
  fanCanonEnabled: boolean;
  onOpen: (next: IndexPath) => void;
}) {
  return <nav className="section-nav" aria-label="Archive sections">
    {sections.filter(({ key }) => fanCanonEnabled || key !== 'field-notes').map(({ key, title, path }) => {
      const current = active === key;
      return <a key={key} href={path} aria-current={current ? 'page' : undefined} onClick={(event) => {
        if (key === 'theories') return;
        if (!plainClick(event)) return;
        event.preventDefault();
        onOpen(key);
      }}>{title}</a>;
    })}
  </nav>;
}
