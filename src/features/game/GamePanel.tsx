import { Fragment, type ReactNode } from 'react';
import type { District, EvidenceBasis, GameFile, Person, Placement, Tribute } from '../../types/schema';
import { EvidenceBadge } from '../../components/Badge';
import { evidenceFor } from '../../components/evidence';
import Breadcrumbs from '../../components/Breadcrumbs';
import CopyLinkButton from '../../components/CopyLinkButton';
import CorrectionLink from '../../components/CorrectionLink';
import Uncertain from '../../components/Uncertain';
import RecordSources from '../../components/RecordSources';
import PlayerMark from '../../components/PlayerMark';
import RecordLink from '../../components/RecordLink';
import { placementFor, selectionForTribute, tributeById } from '../archive/derive';
import { gameLabel, placementLabel } from '../archive/format';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import FanChroniclePanel from '../fan-chronicle/FanChroniclePanel';
import './dossier.scss';

type Actions = { onOpen: (s: ArchiveSelection) => void; onClose: () => void };
type Props = Actions & { game: GameFile; districts: District[]; people: Person[] };

function FileHeading({ year, name, onClose, stamp }: { year: number; name: string; onClose: () => void; stamp: ReactNode }) {
  return <>
    <button className="panel-close" onClick={onClose} aria-label={`Close ${name} panel`}>✕</button>
    <CopyLinkButton selection={{ type: 'game', id: year }} />
    <Breadcrumbs onHome={onClose} category="games" current={name} />
    <CorrectionLink selection={{ type: 'game', id: year }} />
    <div className="file-caption"><span>Games register</span><span>No. {String(year).padStart(3, '0')}</span></div>
    <h1 id="panel-heading" tabIndex={-1}>{name}</h1>
    <p className="file-stamp">{stamp}</p>
  </>;
}

function PageTurns({ year, onOpen }: { year: number; onOpen: Actions['onOpen'] }) {
  return <nav aria-label="Adjacent Games" className="file-turns">
    {year > 1 && <RecordLink selection={{ type: 'game', id: year - 1 }} onOpen={onOpen}>‹ Games {year - 1}</RecordLink>}
    {year < 75 && <RecordLink selection={{ type: 'game', id: year + 1 }} onOpen={onOpen}>Games {year + 1} ›</RecordLink>}
  </nav>;
}

export function MissingGamePanel({ year, people, onOpen, onClose }: Actions & { year: number; people: Person[] }) {
  const victors = people.filter(p => p.gamesWon.includes(year));
  return <aside className="panel record-panel game-dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <FileHeading year={year} name={gameLabel(year)} stamp="No game file" onClose={onClose} />
    <p className="file-copy">The archive has no book or adaptation file for these Games.</p>
    {year >= 2 && year <= 7 && <section className="file-section"><h2>The early Games <EvidenceBadge basis="book" /></h2>
      <p>For the first nine Games, the tributes waited in the Peacekeepers’ stables before entering the Capitol Arena. The <a href="https://thehungergames.fandom.com/wiki/List_of_Hunger_Games?oldid=976204">wiki’s chronology</a> describes these years together.</p>
    </section>}
    {victors.length > 0 && <section className="file-section"><h2>Related victor records</h2>
      {victors.map(p => <p key={p.id}><RecordLink selection={{ type: 'person', id: p.id }} onOpen={onOpen}>{p.name}</RecordLink>{' '}
        is listed for this year. <EvidenceBadge basis={evidenceFor(p, 'gamesWon')} />{p.uncertain?.includes('gamesWon') && mark}</p>)}
    </section>}
    <FanChroniclePanel year={year} />
    <PageTurns year={year} onOpen={onOpen} />
  </aside>;
}

function Register({ label, count, basis, children }: { label: string; count: number; basis?: EvidenceBasis; children: ReactNode }) {
  return <details className="file-register"><summary>{label} <span>{count}</span></summary>{basis && <p className="file-note">Source: <EvidenceBadge basis={basis} /></p>}{children}</details>;
}

// The stamp establishes the default; repeat a badge beside a fact only when its source changes.
function different(basis: EvidenceBasis | undefined, inherited: EvidenceBasis | undefined) {
  return <EvidenceBadge basis={basis} unless={inherited} />;
}

const mark = <Uncertain />;

export default function GamePanel({ game, districts, people, onOpen, onClose }: Props) {
  const districtName = (id: string) => districts.find(d => d.id === id)?.name ?? `District ${id}`;
  const peopleById = new Map(people.map(p => [p.id, p]));
  const groups = new Map<string, Tribute[]>();
  for (const t of game.tributes) groups.set(t.districtId, [...(groups.get(t.districtId) ?? []), t]);
  const victors = game.victorIds.map(id => peopleById.get(id)).filter((p): p is Person => !!p);
  const primary = evidenceFor(game);
  const rosterBasis = evidenceFor(game, 'tributes');
  const mentorBasis = evidenceFor(game, 'mentors');
  const placementBasis = evidenceFor(game, 'placements');
  const placementFact = (p: Placement, field: string) => evidenceFor(p, field, placementBasis);
  const rankBadges = (p: Placement | undefined, inherited: EvidenceBasis | undefined) => p && [...new Set(
    ['place', 'placeMin', 'placeMax'].map(field => placementFact(p, field)).filter(b => b && b !== inherited)
  )].map(b => <EvidenceBadge key={b} basis={b} />);
  const rankUncertain = (p?: Placement) => p?.uncertain?.some(f => ['place', 'placeMin', 'placeMax'].includes(f));
  const placements = [...game.placements].sort((a, b) => (a.place ?? a.placeMin ?? Infinity) - (b.place ?? b.placeMin ?? Infinity));
  const sections = [
    ['reaping', 'The reaping', game.reaping],
    ['arenaAccount', 'Inside the arena', game.arenaAccount],
    ['outcome', 'How it ended', game.outcome],
    ['notes', 'File notes', game.notes],
  ] as const;
  return <aside key={game.id} className="panel record-panel game-dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <FileHeading year={game.id} name={game.name} onClose={onClose} stamp={<><EvidenceBadge basis={primary} /> {game.era} {different(evidenceFor(game, 'era'), primary)}{game.uncertain?.includes('era') && mark}</>} />
    <dl className="file-facts">
      <dt>{victors.length > 1 ? 'Victors' : 'Victor'}</dt><dd>
        {victors.length ? victors.map((p, i) => {
          const basis = game.fieldBasis?.victorIds ?? p.fieldBasis?.gamesWon ?? evidenceFor(game, 'victorIds');
          return <Fragment key={p.id}>{i > 0 && ' and '}<RecordLink selection={{ type: 'person', id: p.id }} onOpen={onOpen}>{p.name}</RecordLink> {different(basis, primary)}
            {(game.uncertain?.includes('victorIds') || p.uncertain?.includes('gamesWon')) && mark}</Fragment>;
        }) : game.id === 75 ? 'None. The arena was destroyed.' : 'Not identified in this file.'}
      </dd>
      {game.arena && <><dt>Arena</dt><dd>{game.arena} {different(evidenceFor(game, 'arena'), primary)}{game.uncertain?.includes('arena') && mark}</dd></>}
    </dl>
    {sections.map(([field, label, copy]) => copy && <section className="file-section" key={field}><h2>{label} {different(evidenceFor(game, field), primary)}</h2><p>{copy} {game.uncertain?.includes(field) && mark}</p></section>)}
    {game.theory && <section className="file-section file-theory"><h2>Theory {different(game.fieldBasis?.theory ?? 'theory', primary)}</h2><p>{game.theory}</p></section>}
    {!!game.versionNotes?.length && <Register label="Book and film differences" count={game.versionNotes.length}>
      <ul className="file-list">{game.versionNotes.map(note => <li key={note.topic}>
        <h3>{note.topic}</h3>
        <p><EvidenceBadge basis="book" /> {note.book}</p>
        <p><EvidenceBadge basis="film" /> {note.film}</p>
        <p><small>Sources: {note.sources.map((source, i) => <Fragment key={`${source.url}-${source.revisionId}`}>
          {i > 0 && '; '}<a href={`${source.url}${source.url.includes('?') ? '&' : '?'}oldid=${source.revisionId}`}>{source.title} (rev. {source.revisionId})</a>
        </Fragment>)}</small></p>
      </li>)}</ul>
    </Register>}
    {game.tributes.length > 0 && <Register label="Tributes by district" basis={rosterBasis !== primary ? rosterBasis : undefined} count={game.tributes.length}>
      {[...groups].sort(([a], [b]) => Number(a) - Number(b)).map(([id, tributes]) => <section key={id} className="file-district">
        <h3><RecordLink selection={{ type: 'district', id }} onOpen={onOpen}>{districtName(id)}</RecordLink></h3>
        {tributes.map(t => {
          const place = placementFor(game, t.id);
          const nameBasis = evidenceFor(t, 'name');
          const entryBasis = evidenceFor(t, 'gameId');
          const districtBasis = t.fieldBasis?.districtId;
          const selection = selectionForTribute(t);
          const person = t.personId ? peopleById.get(t.personId) : undefined;
          return <RecordLink key={t.id} className="file-tribute" selection={selection} onOpen={onOpen}>
            <span className="file-tribute-mark" aria-hidden="true">
              <PlayerMark recordKey={selectionKey(selection)} name={person?.name ?? t.name}
                districtId={person?.districtId ?? t.districtId} gameId={t.personId ? undefined : t.gameId} />
            </span>
            <span className="file-tribute-name">{t.name} {different(nameBasis, rosterBasis)}{t.uncertain?.includes('name') && mark}
              {!nameBasis && entryBasis && entryBasis !== rosterBasis && <small> Entry: <EvidenceBadge basis={entryBasis} /></small>}
              {districtBasis && districtBasis !== nameBasis && districtBasis !== rosterBasis && <small> District: <EvidenceBadge basis={districtBasis} /></small>}
            </span>
            <small>{placementLabel(place)} {rankBadges(place, rosterBasis)}{rankUncertain(place) && mark}</small>
          </RecordLink>;
        })}
      </section>)}
    </Register>}
    {!!game.mentors?.length && <Register label="Mentors" basis={mentorBasis !== primary ? mentorBasis : undefined} count={game.mentors.length}>
      <ul className="file-list">{game.mentors.map((m, i) => <li key={`${m.districtId}-${i}`}>
        <div>{m.personId ? <RecordLink selection={{ type: 'person', id: m.personId }} onOpen={onOpen}>{m.name}</RecordLink> : m.name} {different(m.basis, mentorBasis)}{m.uncertain && mark}</div>
        <small>Mentored <RecordLink selection={{ type: 'district', id: m.districtId }} onOpen={onOpen}>{districtName(m.districtId)}</RecordLink></small>
      </li>)}</ul>
    </Register>}
    {placements.length > 0 && <Register label="Placements and fates" basis={placementBasis !== primary ? placementBasis : undefined} count={placements.length}>
      <ol className="file-list">{placements.map(p => {
        const t = tributeById(game, p.tributeId); if (!t) return null;
        const killer = p.killedBy ? tributeById(game, p.killedBy) : undefined;
        return <li key={p.tributeId}><div><strong>{placementLabel(p)}</strong> {rankBadges(p, placementBasis)}{rankUncertain(p) && mark} <RecordLink selection={selectionForTribute(t)} onOpen={onOpen}>{t.name}</RecordLink> {different(evidenceFor(t, 'name'), placementBasis)}</div>
          {p.causeOfDeath && <p>{p.causeOfDeath} {different(placementFact(p, 'causeOfDeath'), placementBasis)}{p.uncertain?.includes('causeOfDeath') && mark}</p>}
          {killer && <small>Killed by <RecordLink selection={selectionForTribute(killer)} onOpen={onOpen}>{killer.name}</RecordLink> {different(placementFact(p, 'killedBy'), placementBasis)}{p.uncertain?.includes('killedBy') && mark}</small>}
        </li>;
      })}</ol>
    </Register>}
    {groups.size === 0 && <p className="file-note">No individual tribute records are on file for these Games.</p>}
    <RecordSources sources={game.sources ?? []} />
    <FanChroniclePanel year={game.id} />
    <PageTurns year={game.id} onOpen={onOpen} />
  </aside>;
}
