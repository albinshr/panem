import { selectionToPath, type ArchiveSelection } from '../features/archive/selection';

export default function CorrectionLink({ selection }: { selection: ArchiveSelection }) {
  const path = selectionToPath(selection);
  const record = `${selection.type} ${path}`;
  const params = new URLSearchParams({
    template: 'data-correction.yml',
    title: `[Data]: ${record}`,
    record,
  });
  return <a className="correction-link" href={`https://github.com/albinshr/panem/issues/new?${params}`} target="_blank" rel="noreferrer">Suggest a correction</a>;
}
