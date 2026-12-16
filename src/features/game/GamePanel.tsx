import { Fragment, type ReactNode } from 'react';
import type { District, GameFile, Person, Tribute } from '../../types/schema';
import Breadcrumbs from '../../components/Breadcrumbs';
import CopyLinkButton from '../../components/CopyLinkButton';
import RecordSources from '../../components/RecordSources';
import RecordLink from '../../components/RecordLink';
import { placementFor, selectionForTribute, tributeById } from '../archive/derive';
import { gameLabel, placementLabel } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';
import { confirmedVictor } from './game-register';
import FanChroniclePanel from '../fan-chronicle/FanChroniclePanel';
import './dossier.scss';

type Actions = { onOpen: (s: ArchiveSelection) => void; onClose: () => void };
type Props = Actions & { game: GameFile; districts: District[]; people: Person[] };

function FileHeading({ year, name, onClose, stamp }: { year: number; name: string; onClose: () => void; stamp: string }) {
  return <>
    <button className="panel-close" onClick={onClose} aria-label={`Close ${name} panel`}>✕</button>
    <CopyLinkButton selection={{ type: 'game', id: year }} />
    <Breadcrumbs items={[{ label: 'Panem', href: '/', onClick: onClose }, { label: 'Games' }, { label: name }]} />
    <div className="file-caption"><span>Games register</span><span>No. {String(year).padStart(3, '0')}</span></div>
    <h2 id="panel-heading" tabIndex={-1}>{name}</h2>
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
    {year >= 2 && year <= 7 && <section className="file-section"><h3>The early Games</h3>
      <p>For the first nine Games, the tributes waited in the Peacekeepers’ stables before entering the Capitol Arena. The <a href="https://thehungergames.fandom.com/wiki/List_of_Hunger_Games?oldid=976204">wiki’s chronology</a> describes these years together.</p>
    </section>}
    {victors.length > 0 && <section className="file-section"><h3>Related victor records</h3>
      {victors.map(p => <p key={p.id}><RecordLink selection={{ type: 'person', id: p.id }} onOpen={onOpen}>{p.name}</RecordLink>{' '}
        {p.source === 'canon' && !p.uncertain?.includes('gamesWon') ? 'is listed for this year.' : 'is linked to this year in a secondary account.'}</p>)}
    </section>}
    <FanChroniclePanel year={year} />
    <PageTurns year={year} onOpen={onOpen} />
  </aside>;
}

function Register({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  return <details className="file-register"><summary>{label} <span>{count}</span></summary>{children}</details>;
}

const mark = <small className="file-qualifier">Unconfirmed</small>;

export default function GamePanel({ game, districts, people, onOpen, onClose }: Props) {
  const districtName = (id: string) => districts.find(d => d.id === id)?.name ?? `District ${id}`;
  const groups = new Map<string, Tribute[]>();
  for (const t of game.tributes) groups.set(t.districtId, [...(groups.get(t.districtId) ?? []), t]);
  const victors = game.victorIds.map(id => people.find(p => p.id === id)).filter((p): p is Person => !!p);
  const provisional = game.source === 'canon' && victors.some(p => !confirmedVictor(game, p));
  const placements = [...game.placements].sort((a, b) => (a.place ?? a.placeMin ?? Infinity) - (b.place ?? b.placeMin ?? Infinity));
  const sections = [
    ['reaping', 'The reaping', game.reaping],
    ['arenaAccount', 'Inside the arena', game.arenaAccount],
    ['outcome', 'How it ended', game.outcome],
    ['notes', 'File notes', game.notes],
  ] as const;
  return <aside key={game.id} className="panel record-panel game-dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <FileHeading year={game.id} name={game.name} onClose={onClose} stamp={`${game.source === 'canon' ? 'Book record · ' : ''}${game.era}${game.uncertain?.includes('era') ? ' (unconfirmed)' : ''}`} />
    {game.source !== 'canon' && <p className="file-note">{game.source === 'fanon' ? 'The Hunger Games Wiki reconstructed this record from clues in the books and adaptations.' : game.source === 'adaptation' ? 'Adaptation record. This file draws on the films or promotional material.' : 'Theory. This account is an interpretation of the available evidence.'}</p>}
    <dl className="file-facts">
      <dt>{victors.length > 1 ? 'Victors' : 'Victor'}</dt><dd>
        {victors.length ? victors.map((p, i) => <Fragment key={p.id}>{i > 0 && ' and '}<RecordLink selection={{ type: 'person', id: p.id }} onOpen={onOpen}>{p.name}</RecordLink></Fragment>) : game.id === 75 ? 'None. The arena was destroyed.' : 'Not identified in this file.'}
        {provisional && <small className="file-attribution">The books do not confirm this attribution.</small>}
      </dd>
      {game.arena && <><dt>Arena</dt><dd>{game.arena} {game.uncertain?.includes('arena') && mark}</dd></>}
    </dl>
    {sections.map(([field, label, copy]) => copy && <section className="file-section" key={field}><h3>{label}</h3><p>{copy} {game.uncertain?.includes(field) && mark}</p></section>)}
    {game.theory && <section className="file-section file-theory"><h3>Theory</h3><p>{game.theory}</p></section>}
    {game.tributes.length > 0 && <Register label="Tributes by district" count={game.tributes.length}>
      {[...groups].sort(([a], [b]) => Number(a) - Number(b)).map(([id, tributes]) => <section key={id} className="file-district">
        <h4><RecordLink selection={{ type: 'district', id }} onOpen={onOpen}>{districtName(id)}</RecordLink></h4>
        {tributes.map(t => {
          const place = placementFor(game, t.id);
          return <RecordLink key={t.id} className="file-tribute" selection={selectionForTribute(t)} onOpen={onOpen}>
          <span>{t.name} {t.uncertain?.includes('name') && mark}</span><small>{placementLabel(place)}{place?.uncertain?.some(f => ['place', 'placeMin', 'placeMax'].includes(f)) && ' (unconfirmed)'}</small>
        </RecordLink>; })}
      </section>)}
    </Register>}
    {!!game.mentors?.length && <Register label="Mentors" count={game.mentors.length}>
      <ul className="file-list">{game.mentors.map((m, i) => <li key={`${m.districtId}-${i}`}>
        <div>{m.personId ? <RecordLink selection={{ type: 'person', id: m.personId }} onOpen={onOpen}>{m.name}</RecordLink> : m.name} {m.uncertain && mark}</div>
        <small>Mentored <RecordLink selection={{ type: 'district', id: m.districtId }} onOpen={onOpen}>{districtName(m.districtId)}</RecordLink></small>
      </li>)}</ul>
    </Register>}
    {placements.length > 0 && <Register label="Placements and fates" count={placements.length}>
      <ol className="file-list">{placements.map(p => {
        const t = tributeById(game, p.tributeId); if (!t) return null;
        const killer = p.killedBy ? tributeById(game, p.killedBy) : undefined;
        return <li key={p.tributeId}><div><strong>{placementLabel(p)}</strong> <RecordLink selection={selectionForTribute(t)} onOpen={onOpen}>{t.name}</RecordLink></div>
          {p.causeOfDeath && <p>{p.causeOfDeath}</p>}
          {killer && <small>Killed by <RecordLink selection={selectionForTribute(killer)} onOpen={onOpen}>{killer.name}</RecordLink></small>}
          {!!p.uncertain?.length && mark}
        </li>;
      })}</ol>
    </Register>}
    {groups.size === 0 && <p className="file-note">No individual tribute records are on file for these Games.</p>}
    <RecordSources sources={game.sources ?? []} />
    <FanChroniclePanel year={game.id} />
    <PageTurns year={game.id} onOpen={onOpen} />
  </aside>;
}
