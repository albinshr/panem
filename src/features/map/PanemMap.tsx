import { useEffect, useRef, useState } from 'react';
import { districtPaths } from './mapData';
import './map.css';

interface Props {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export default function PanemMap({ selectedId, onSelect }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRefs = useRef(new Map<string, SVGPathElement>());
  const [view, setView] = useState({ scale: 1, tx: 0, ty: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const dragRef = useRef<{ startX: number; startY: number; baseTx: number; baseTy: number; moved: boolean } | null>(null);

  const applyFlyTo = (id: string) => {
    const el = pathRefs.current.get(id);
    const svg = svgRef.current;
    const stage = stageRef.current;
    if (!el || !svg || !stage) return;
    const b = el.getBBox();
    const scaleTarget = Math.min(3, Math.max(1.6, 380 / Math.max(b.width, b.height)));
    const ratio = svg.clientWidth / 1000;
    const cx = (b.x + b.width / 2) * ratio;
    const cy = (b.y + b.height / 2) * ratio;
    const stW = stage.clientWidth / 2;
    const stH = stage.clientHeight / 2;
    setView({ scale: scaleTarget, tx: stW - cx * scaleTarget, ty: stH - cy * scaleTarget });
  };

  const resetView = () => setView({ scale: 1, tx: 0, ty: 0 });

  useEffect(() => {
    if (selectedId === null) resetView();
  }, [selectedId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelect(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSelect]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const { scale, tx, ty } = viewRef.current;
      const next = Math.min(5, Math.max(0.7, scale * f));
      if (next === scale) return;
      const rect = stage.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const k = next / scale;
      setView({ scale: next, tx: mx - (mx - tx) * k, ty: my - (my - ty) * k });
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
      if (drag.moved) {
        setView((v) => ({ ...v, tx: drag.baseTx + dx, ty: drag.baseTy + dy }));
      }
    };
    const onUp = () => {
      dragRef.current = null;
      stageRef.current?.classList.remove('dragging');
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    const { tx, ty } = viewRef.current;
    dragRef.current = { startX: e.clientX, startY: e.clientY, baseTx: tx, baseTy: ty, moved: false };
    stageRef.current?.classList.add('dragging');
  };

  const onPathClick = (id: string) => {
    if (dragRef.current?.moved) return;
    onSelect(id);
    applyFlyTo(id);
  };

  const ordered = [
    ...districtPaths.filter((p) => p.id !== selectedId),
    ...districtPaths.filter((p) => p.id === selectedId),
  ];

  return (
    <div
      ref={stageRef}
      className="map-stage"
      onPointerDown={onPointerDown}
    >
      <div className="map-wrap">
        <div
          className="map-inner"
          style={{ transform: `translate(${view.tx}px,${view.ty}px) scale(${view.scale})` }}
        >
          <svg ref={svgRef} viewBox="0 0 1000 744" className={selectedId ? 'dimmed' : ''}>
            {ordered.map((p) => (
              <path
                key={p.id}
                ref={(el) => {
                  if (el) pathRefs.current.set(p.id, el);
                }}
                className={`district${p.id === selectedId ? ' selected' : ''}`}
                d={p.d}
                fill={p.fill}
                onClick={() => onPathClick(p.id)}
              />
            ))}
            {districtPaths.map((p) => (
              <g key={`label-${p.id}`} className={`dlabel${p.id === selectedId ? ' sel' : ''}`}>
                <rect x={p.labelX - 15} y={p.labelY - 13} width="30" height="26" rx="2" />
                <text className="num" x={p.labelX} y={p.labelY + 1}>{p.id === 'capitol' ? 'C' : p.id}</text>
              </g>
            ))}
          </svg>
        </div>
      </div>
      <div className="hint">
        <div className="hint-title">Capitol control map</div>
        <div>Approximate zones · exact borders and settled areas uncertain</div>
        <div>Drag to pan · scroll to zoom · click a district</div>
      </div>
    </div>
  );
}
