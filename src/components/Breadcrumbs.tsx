import { navigateTo } from '../features/archive/selection';

type Crumb = { label: string; href?: string; onClick?: () => void };

const indexHrefs: Record<string, string> = { Districts: '/districts', Games: '/games', People: '/people' };

// Crumbs are real links (crawlable, open-in-new-tab); plain clicks go through the in-app router.
export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((raw, index) => {
          const indexHref = raw.href ? undefined : indexHrefs[raw.label];
          const item = indexHref ? { ...raw, href: indexHref, onClick: () => navigateTo(indexHref) } : raw;
          const last = index === items.length - 1;
          return (
            <li key={`${index}-${item.label}`}>
              {item.href && !last ? (
                <a
                  href={item.href}
                  onClick={(event) => {
                    if (!item.onClick || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                    event.preventDefault();
                    item.onClick();
                  }}
                >
                  {item.label}
                </a>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
