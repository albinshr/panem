import Breadcrumbs from '../../components/Breadcrumbs';

interface Props {
  onClose: () => void;
  onEnable: () => void;
}

export default function FanHiddenPanel({ onClose, onEnable }: Props) {
  return <aside className="panel record-panel dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label="Close fan canon notice">✕</button>
    <Breadcrumbs onHome={onClose} current="Fan canon hidden" />
    <div className="record-kicker">Fan-written account</div>
    <h1 id="panel-heading" tabIndex={-1}>Fan canon is hidden</h1>
    <p className="dossier-note">This record is not part of the books or released films. Turn on fan canon to read fan-written accounts.</p>
    <button type="button" className="small-action" onClick={onEnable}>Turn on fan canon</button>
  </aside>;
}
