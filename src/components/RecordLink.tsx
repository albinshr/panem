import type { ComponentProps, MouseEvent } from 'react';
import { selectionToPath, type ArchiveSelection } from '../features/archive/selection';

export function plainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return !event.defaultPrevented && event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

export default function RecordLink({ selection, onOpen, children, ...props }: Omit<ComponentProps<'a'>, 'href' | 'onClick'> & {
  selection: ArchiveSelection;
  onOpen: (selection: ArchiveSelection) => void;
}) {
  return <a {...props} href={selectionToPath(selection)} onClick={event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    onOpen(selection);
  }}>{children}</a>;
}
export { RecordLink };
