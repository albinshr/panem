import { useEffect, useMemo, useRef, useState } from 'react';
import Breadcrumbs from '../../components/Breadcrumbs';
import RecordLink from '../../components/RecordLink';
import type { District, GameFile, Person } from '../../types/schema';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import { dateKey } from '../engagement/date';
import { puzzleForDate, tilesForDate } from './puzzles';
import { useReapingSixteen } from './useReapingSixteen';

export interface Props {
  games: GameFile[];
  districts: District[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose?: () => void;
}

export default function ReapingSixteenPanel(props: Props) {
  const { games, people, onOpen, onClose } = props;
  const [todayKey, setTodayKey] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      const now = new Date();
      setTodayKey(dateKey(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime() + 50);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const puzzle = useMemo(() => (todayKey ? puzzleForDate(todayKey, games, people) : null), [todayKey, games, people]);
  const game = useReapingSixteen(puzzle, todayKey ?? '');
  const tiles = useMemo(() => (puzzle && todayKey ? tilesForDate(puzzle, todayKey) : []), [puzzle, todayKey]);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    setCopyFailed(false);
    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = null;
    }
  }, [game.shareText]);

  useEffect(
    () => () => {
      if (copyTimeoutRef.current !== null) window.clearTimeout(copyTimeoutRef.current);
    },
    [],
  );

  const copyResult = async () => {
    if (!game.shareText) return;
    if (typeof navigator === 'undefined' || !('clipboard' in navigator)) {
      setCopyFailed(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(game.shareText);
      setCopied(true);
      if (copyTimeoutRef.current !== null) window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimeoutRef.current = null;
      }, 1600);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };

  const clipboardAvailable = typeof navigator !== 'undefined' && 'clipboard' in navigator;

  const solvedGroupIds = new Set(game.solvedGroupIds);
  const revealAllGroups = game.status === 'won' || game.status === 'lost';
  const visibleGroups = puzzle
    ? puzzle.groups.filter((puzzleGroup) => revealAllGroups || solvedGroupIds.has(puzzleGroup.id))
    : [];
  const torchCount = Math.max(0, game.mistakesRemaining);

  return (
    <aside className="panel reaping-sixteen" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <Breadcrumbs onHome={onClose} current="Reaping Sixteen" />
      <div className="reaping-header">
        <div>
          <p className="reaping-kicker">Daily puzzle</p>
          <h1 id="panel-heading" tabIndex={-1}>Reaping Sixteen</h1>
        </div>
        {onClose && (
          <button type="button" className="panel-close" aria-label="Close Reaping Sixteen" onClick={onClose}>✕</button>
        )}
      </div>

      <p className="reaping-intro">
        Find four groups of four. Select four tiles to submit a guess; each wrong guess puts out one torch. Records come from the book and film archive, never the fan-written chronicle.
      </p>

      {!todayKey && <p className="reaping-loading">Preparing today’s puzzle…</p>}
      {todayKey && !puzzle && (
        <p className="reaping-empty">The archive records needed for today’s puzzle are not available.</p>
      )}

      {puzzle && (
        <>
          <div className="reaping-meta" aria-label="Puzzle date and streak">
            <span>{game.dateKey}</span>
            <span>{game.streak > 0 ? `${game.streak}-day streak` : 'No active streak'}</span>
          </div>

          <div className="torch-row">
            <span className="torch-label">Torches</span>
            <span className="torch-icons" aria-hidden="true">
              {Array.from({ length: 4 }, (_, index) => (
                <span key={index} className={index < torchCount ? 'torch' : 'torch out'} />
              ))}
            </span>
            <span className="torch-count">{torchCount} of 4</span>
          </div>

          {!game.loaded && <p className="reaping-loading">Loading this device’s puzzle state…</p>}

          <div className="tile-grid" role="group" aria-label="Sixteen archive names">
            {tiles.map((tile) => {
              const selected = game.selectedKeys.includes(tile.key);
              const solved = solvedGroupIds.has(tile.groupId);
              return (
                <button
                  type="button"
                  key={tile.key}
                  className={`tile${solved ? ' solved' : ''}`}
                  data-group={solved ? tile.groupIndex : undefined}
                  aria-pressed={selected}
                  disabled={!game.loaded || game.status !== 'playing' || solved}
                  onClick={() => game.toggleTile(tile.key)}
                >
                  <span>{tile.name}</span>
                </button>
              );
            })}
          </div>

          <div className="reaping-actions">
            <button
              type="button"
              className="reaping-submit"
              disabled={!game.loaded || game.status !== 'playing' || game.selectedKeys.length !== 4}
              onClick={game.submitGuess}
            >
              Submit
            </button>
            <button
              type="button"
              className="reaping-clear"
              disabled={game.selectedKeys.length === 0 || game.status !== 'playing'}
              onClick={game.clearSelection}
            >
              Clear
            </button>
          </div>

          <p className="reaping-notice" role="status" aria-live="polite">{game.notice}</p>

          {game.status !== 'playing' && (
            <section className="end-card" aria-labelledby="reaping-end-heading">
              <h2 id="reaping-end-heading">{game.status === 'won' ? 'Solved' : 'No torches left'}</h2>
              <p>{game.status === 'won' ? 'You found all four groups.' : 'The remaining groups are shown below.'}</p>
              {game.shareText && clipboardAvailable && !copyFailed && (
                <button type="button" className="share-copy" onClick={copyResult}>
                  {copied ? 'Copied' : 'Copy result'}
                </button>
              )}
              {game.shareText && (!clipboardAvailable || copyFailed) && (
                <>
                  <p>Clipboard is unavailable. Copy the result below.</p>
                  <textarea
                    className="share-text"
                    readOnly
                    aria-label="Spoiler-safe puzzle result"
                    value={game.shareText}
                    rows={Math.min(10, game.shareText.split('\n').length + 1)}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </>
              )}
            </section>
          )}

          {visibleGroups.length > 0 && (
            <section className="reaping-groups" aria-labelledby="reaping-groups-heading">
              <h2 id="reaping-groups-heading">{game.status === 'lost' ? 'Groups' : 'Solved groups'}</h2>
              <div className="group-list">
                {visibleGroups.map((puzzleGroup) => {
                  const solved = solvedGroupIds.has(puzzleGroup.id);
                  const groupIndex = puzzle.groups.findIndex((candidate) => candidate.id === puzzleGroup.id);
                  return (
                    <article className={`group-card${solved ? '' : ' missed'}`} data-group={groupIndex} key={puzzleGroup.id}>
                      <div className="group-heading-row">
                        <h3>{puzzleGroup.label}</h3>
                        {!solved && <span>Not found</span>}
                      </div>
                      <p>{puzzleGroup.evidence}</p>
                      <ul>
                        {puzzleGroup.items.map((item) => (
                          <li key={selectionKey(item.selection)}>
                            <RecordLink className="group-record-link" selection={item.selection} onOpen={onOpen}>
                              {item.name}
                            </RecordLink>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </aside>
  );
}
