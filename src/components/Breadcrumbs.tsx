import type { MouseEvent } from 'react';
import { plainClick } from './RecordLink';
import { SITE_NAME } from '../config/site';
import { navigateTo } from '../features/archive/selection';

const categories = { games: 'Games', districts: 'Districts', people: 'People', 'field-notes': 'Fan archive', theories: 'Theories' } as const;

// The final crumb is text. Both ancestors remain useful links in the prerendered page.
export default function Breadcrumbs({ category, current, onHome }: {
  category?: keyof typeof categories;
  current: string;
  onHome?: () => void;
}) {
  const follow = (event: MouseEvent<HTMLAnchorElement>, path: string, action?: () => void) => {
    if (!plainClick(event)) return;
    event.preventDefault();
    if (action) action(); else navigateTo(path);
  };
  return <nav className="breadcrumbs" aria-label="Breadcrumb"><ol>
    <li><a href="/" onClick={e => follow(e, '/', onHome)}>{SITE_NAME}</a></li>
    {category && <li><a href={`/${category}/`} onClick={e => follow(e, `/${category}/`)}>{categories[category]}</a></li>}
    <li title={current}><span aria-current="page">{current}</span></li>
  </ol></nav>;
}
