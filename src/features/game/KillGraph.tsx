import { useId } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { EvidenceBadge } from '../../components/Badge';
import { evidenceFor } from '../../components/evidence';
import RecordLink from '../../components/RecordLink';
import Uncertain from '../../components/Uncertain';
import type { GameFile, Tribute } from '../../types/schema';
import { selectionForTribute } from '../archive/derive';
import type { ArchiveSelection } from '../archive/selection';
import { killEdges, type KillEdge } from './kill-graph';
import './kill-graph.scss';

const NODE_WIDTH = 112;
const NODE_HEIGHT = 32;
const COLUMN_GAP = 16;
const ROW_GAP = 72;
const MARGIN = 18;

interface NodeLayout {
  id: string;
  tribute: Tribute;
  x: number;
  y: number;
}

function layoutNodes(game: GameFile, edges: KillEdge[]) {
  const involved = new Set(edges.flatMap((edge) => [edge.killer.id, edge.victim.id]));
  const ids = game.tributes.map((tribute) => tribute.id).filter((id) => involved.has(id));
  const order = new Map(ids.map((id, index) => [id, index]));
  const tributeNodes = new Map(game.tributes.filter((tribute) => involved.has(tribute.id)).map((tribute) => [tribute.id, tribute]));
  const outgoing = new Map<string, KillEdge[]>();
  const remainingIncoming = new Map(ids.map((id) => [id, 0]));
  for (const edge of edges) {
    outgoing.set(edge.killer.id, [...(outgoing.get(edge.killer.id) ?? []), edge]);
    remainingIncoming.set(edge.victim.id, (remainingIncoming.get(edge.victim.id) ?? 0) + 1);
  }

  const depth = new Map<string, number>();
  const queue = ids.filter((id) => (remainingIncoming.get(id) ?? 0) === 0);
  for (const id of queue) depth.set(id, 0);
  const processed = new Set<string>();
  while (queue.length) {
    const id = queue.shift()!;
    if (processed.has(id)) continue;
    processed.add(id);
    for (const edge of outgoing.get(id) ?? []) {
      const target = edge.victim.id;
      depth.set(target, Math.max(depth.get(target) ?? 0, (depth.get(id) ?? 0) + 1));
      const remaining = (remainingIncoming.get(target) ?? 0) - 1;
      remainingIncoming.set(target, remaining);
      if (remaining === 0) queue.push(target);
    }
  }
  const cycleDepth = Math.max(0, ...depth.values()) + 1;
  for (const id of ids) if (!processed.has(id) && !depth.has(id)) depth.set(id, cycleDepth);

  const layers = new Map<number, string[]>();
  for (const id of ids) {
    const level = depth.get(id) ?? 0;
    layers.set(level, [...(layers.get(level) ?? []), id].sort((a, b) =>
      (outgoing.get(b)?.length ?? 0) - (outgoing.get(a)?.length ?? 0) || (order.get(a) ?? 0) - (order.get(b) ?? 0)
    ));
  }
  const sortedLayers = [...layers.entries()].sort(([a], [b]) => a - b);
  const widest = Math.max(...sortedLayers.map(([, layer]) => layer.length));
  const width = Math.max(336, widest * (NODE_WIDTH + COLUMN_GAP) - COLUMN_GAP + MARGIN * 2);
  const height = (sortedLayers.length - 1) * ROW_GAP + NODE_HEIGHT + MARGIN * 2;
  const nodes = new Map<string, NodeLayout>();
  sortedLayers.forEach(([, layer], levelIndex) => {
    layer.forEach((id, column) => {
      nodes.set(id, {
        id,
        tribute: tributeNodes.get(id)!,
        x: width / 2 + (column - (layer.length - 1) / 2) * (NODE_WIDTH + COLUMN_GAP),
        y: MARGIN + NODE_HEIGHT / 2 + levelIndex * ROW_GAP,
      });
    });
  });
  return { nodes, width, height };
}

export default function KillGraph({ game, onOpen }: { game: GameFile; onOpen: (selection: ArchiveSelection) => void }) {
  const edges = killEdges(game);
  if (!edges.length) return null;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const inherited = evidenceFor(game, 'placements') ?? evidenceFor(game);
  const layout = layoutNodes(game, edges);
  const showGraph = edges.length > 1 && layout.nodes.size <= 14;

  const openNode = (tribute: Tribute) => onOpen(selectionForTribute(tribute));
  const nodeKeyDown = (event: ReactKeyboardEvent<SVGGElement>, tribute: Tribute) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openNode(tribute);
  };

  return <section className="kill-graph-study record-section-anchor" id="record-kill-graph" tabIndex={-1} aria-labelledby="kill-graph-heading">
    <h2 id="kill-graph-heading">Kill relationships <EvidenceBadge basis={inherited} /></h2>
    <p className="kill-graph-note">Arrows point from killer to victim. Dashed arrows are uncertain; the text list gives the same relationships in reading order.</p>
    {showGraph && <div className="kill-graph-scroll">
      <svg className="kill-graph" width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`} role="group" aria-label="Interactive killer-to-victim graph">
        <defs>
          <marker id={`${uid}-kill-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L8 4 L0 8 Z" />
          </marker>
        </defs>
        {edges.map((edge) => {
          const killer = layout.nodes.get(edge.killer.id)!;
          const victim = layout.nodes.get(edge.victim.id)!;
          const y1 = killer.y + NODE_HEIGHT / 2;
          const y2 = victim.y - NODE_HEIGHT / 2;
          const middle = (y1 + y2) / 2;
          return <path
            key={`${edge.killer.id}-${edge.victim.id}`}
            className={`kill-edge${edge.uncertain ? ' uncertain' : ''}`}
            d={`M${killer.x} ${y1} C${killer.x} ${middle}, ${victim.x} ${middle}, ${victim.x} ${y2}`}
            markerEnd={`url(#${uid}-kill-arrow)`}
          />;
        })}
        {[...layout.nodes.values()].map((node) => {
          const compressed = node.tribute.name.length > 17;
          return <g
            key={node.id}
            className="kill-node"
            transform={`translate(${node.x} ${node.y})`}
            role="button"
            tabIndex={0}
            aria-label={`${node.tribute.name}. Open tribute record`}
            onClick={() => openNode(node.tribute)}
            onKeyDown={(event) => nodeKeyDown(event, node.tribute)}
          >
            <rect x={-NODE_WIDTH / 2} y={-NODE_HEIGHT / 2} width={NODE_WIDTH} height={NODE_HEIGHT} rx="3" />
            <text y="4" {...(compressed ? { textLength: NODE_WIDTH - 14, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{node.tribute.name}</text>
          </g>;
        })}
      </svg>
    </div>}
    <ol className="kill-edge-list">
      {edges.map((edge) => {
        const basis = evidenceFor(edge.placement, 'killedBy', inherited);
        return <li key={`${edge.placement.tributeId}-${edge.killer.id}`}>
          <RecordLink selection={selectionForTribute(edge.killer)} onOpen={onOpen}>{edge.killer.name}</RecordLink>
          {' killed '}
          <RecordLink selection={selectionForTribute(edge.victim)} onOpen={onOpen}>{edge.victim.name}</RecordLink>
          {' '}<EvidenceBadge basis={basis} unless={inherited} />{edge.uncertain && <Uncertain />}
        </li>;
      })}
    </ol>
  </section>;
}
