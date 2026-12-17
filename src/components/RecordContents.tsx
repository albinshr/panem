import { useEffect, useState, type MouseEvent } from 'react';
import './record-contents.scss';

export interface RecordContentsItem {
  id: string;
  label: string;
}

function idFromHash() {
  try {
    return decodeURIComponent(window.location.hash.replace(/^#/, ''));
  } catch {
    return '';
  }
}

function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!(target instanceof HTMLElement)) return false;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
  return true;
}

export default function RecordContents({ items }: { items: RecordContentsItem[] }) {
  // Empty on server and first client render; effects set the real position after mount.
  const [current, setCurrent] = useState('');
  useEffect(() => {
    let frame = 0;
    const followHash = () => {
      const id = idFromHash();
      if (!items.some((item) => item.id === id)) return;
      setCurrent(id);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => scrollToSection(id));
    };
    followHash();
    window.addEventListener('hashchange', followHash);
    window.addEventListener('popstate', followHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', followHash);
      window.removeEventListener('popstate', followHash);
    };
  }, [items]);

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => section instanceof HTMLElement);
    if (!sections.length) return;
    const panel = sections[0].closest('.panel');
    const root = panel instanceof HTMLElement && /auto|scroll/.test(getComputedStyle(panel).overflowY) ? panel : null;
    let frame = 0;
    const update = () => {
      frame = 0;
      const containerTop = root?.getBoundingClientRect().top ?? 0;
      const readingLine = containerTop + Math.min(120, (root?.clientHeight ?? window.innerHeight) * 0.22);
      let active = '';
      for (const section of sections) {
        if (section.getBoundingClientRect().top > readingLine) break;
        active = section.id;
      }
      const containerBottom = containerTop + (root?.clientHeight ?? window.innerHeight);
      if (!active && sections[0].getBoundingClientRect().top < containerBottom) active = sections[0].id;
      setCurrent(active);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    const scrolling: HTMLElement | Window = root ?? window;
    scrolling.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      scrolling.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [items]);

  if (items.length < 2) return null;

  const openSection = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setCurrent(id);
    requestAnimationFrame(() => scrollToSection(id));
  };

  return <nav className="record-contents" aria-label="Record sections">
    <span className="record-contents-label">Contents</span>
    {items.map((item) => <a
      key={item.id}
      href={`#${encodeURIComponent(item.id)}`}
      aria-current={current === item.id ? 'location' : undefined}
      onClick={(event) => openSection(event, item.id)}
    >{item.label}</a>)}
  </nav>;
}
