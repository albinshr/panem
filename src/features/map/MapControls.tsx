import type { RefObject } from 'react';
import { plainClick } from '../../components/RecordLink';
import { navigateTo } from '../archive/selection';
import type { AtlasLayerKey, AtlasLayerState, AtlasMode } from './atlas-url-state';
export type MapLayerKey = AtlasLayerKey;
export type MapLayerState = AtlasLayerState;
export type { AtlasMode };

interface Props {
  mode: AtlasMode;
  layers: MapLayerState;
  onToggleLayer: (layer: MapLayerKey) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
  scaleBarRef: RefObject<HTMLSpanElement | null>;
  scaleTextRef: RefObject<HTMLSpanElement | null>;
}
const layerButtons: [MapLayerKey, string][] = [
  ['production', 'Production zones'], ['rail', 'Rail corridors'], ['ruins', 'Ruins & routes'], ['admin', 'Capitol claims'],
];
const layerSwatches: Record<MapLayerKey, string> = {
  production: 'swatch-production', rail: 'swatch-rail', ruins: 'swatch-route', admin: 'swatch-admin',
};

function MoreMapNotes() {
  return <a className="legend-notes" href="/reading-room/#map-guide" onClick={(event) => {
    if (!plainClick(event)) return;
    event.preventDefault();
    navigateTo('/reading-room/#map-guide');
    window.setTimeout(() => document.getElementById('map-guide')?.scrollIntoView({ block: 'start' }), 0);
  }}>More map notes</a>;
}

function GeographyLegend() {
  return <div className="map-legend" role="group" aria-label="Map legend">
    <div className="legend-item"><span className="legend-swatch swatch-water" aria-hidden="true"/>Flooded water</div>
    <div className="legend-item"><span className="legend-swatch swatch-poi" aria-hidden="true"><i/><i/><i/></span>Arena and ruin markers</div>
    <div className="legend-item"><span className="legend-swatch swatch-core" aria-hidden="true"/>District core</div>
    <div className="legend-item"><span className="legend-swatch swatch-selected" aria-hidden="true"/>Selected district</div>
    <div className="legend-item"><span className="legend-swatch swatch-visited" aria-hidden="true"/>Visited record</div>
    <MoreMapNotes/>
  </div>;
}

export default function MapControls(p: Props) {
  return <div className="atlas-controls" data-map-ui>
    {p.mode === 'districts' ? <details key="district-legend" className="atlas-layers atlas-legend"><summary>District legend</summary><div className="legend-popover">
      <div className="legend-item"><span className="legend-swatch swatch-boundary" aria-hidden="true"/>District boundary</div>
      <div className="legend-item"><span className="legend-swatch swatch-selected" aria-hidden="true"/>Selected district</div>
      <div className="legend-item"><span className="legend-swatch swatch-visited" aria-hidden="true"/>Visited record</div>
      <MoreMapNotes/>
    </div></details> :
      <details key="layer-menu" className="atlas-layers"><summary>Map layers</summary><fieldset><legend>Show on map</legend>
        {layerButtons.map(([key, name]) => <label key={key}><input type="checkbox" checked={p.layers[key]} onChange={() => p.onToggleLayer(key)}/><span className={`legend-swatch ${layerSwatches[key]}`} aria-hidden="true"/>{name}</label>)}
        <GeographyLegend/>
      </fieldset></details>}
    {p.mode === 'geography' && <span className="atlas-scale"><span ref={p.scaleBarRef}/><span ref={p.scaleTextRef}>≈500 km</span></span>}
    <div className="atlas-zoom" role="group" aria-label="Map zoom">
      <button type="button" aria-label="Zoom out" disabled={!p.canZoomOut} onClick={p.onZoomOut}>−</button>
      <button type="button" aria-label="Zoom in" disabled={!p.canZoomIn} onClick={p.onZoomIn}>+</button>
      <button type="button" onClick={p.onReset} aria-label="Reset map view">Reset</button>
      <details className="atlas-shortcuts"><summary aria-label="Map shortcuts"><span className="shortcut-full">Map shortcuts</span><span className="shortcut-compact" aria-hidden="true">?</span></summary><div className="shortcut-list">
        <p><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> pan when the map is focused</p>
        <p><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move between districts or map features when focused</p>
        <p><kbd>Home</kbd><kbd>End</kbd> first or last item · <kbd>Enter</kbd> open or inspect · <kbd>Esc</kbd> close</p>
        <p><kbd>+</kbd><kbd>−</kbd> zoom · <kbd>0</kbd> reset</p>
        <p>Touch and hold a district to preview it without opening the record.</p>
      </div></details>
    </div>
  </div>;
}
