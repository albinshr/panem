export type MapLayerKey = 'production' | 'rail' | 'ruins' | 'admin';
export type MapLayerState = Record<MapLayerKey, boolean>;

interface MapControlsProps {
  layers: MapLayerState;
  onToggleLayer: (layer: MapLayerKey) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
}

const layerButtons: Array<{ key: MapLayerKey; label: string }> = [
  { key: 'production', label: 'Production zones' },
  { key: 'rail', label: 'Rail' },
  { key: 'ruins', label: 'Ruins + routes' },
  { key: 'admin', label: 'Capitol administrative overlay' },
];

export default function MapControls({
  layers,
  onToggleLayer,
  onZoomIn,
  onZoomOut,
  onReset,
  canZoomIn,
  canZoomOut,
}: MapControlsProps) {
  return (
    <div
      className="map-controls"
      data-map-ui
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="control-cluster zoom-cluster" role="group" aria-label="Map zoom controls">
        <button
          type="button"
          className="map-control-button zoom-button"
          onClick={onZoomIn}
          aria-label="Zoom in"
          disabled={!canZoomIn}
        >
          +
        </button>
        <button
          type="button"
          className="map-control-button zoom-button"
          onClick={onZoomOut}
          aria-label="Zoom out"
          disabled={!canZoomOut}
        >
          −
        </button>
        <button type="button" className="map-control-button reset-button" onClick={onReset}>
          Reset
        </button>
      </div>
      <div className="control-cluster layer-cluster" role="group" aria-label="Map layer controls">
        {layerButtons.map((layer) => (
          <button
            key={layer.key}
            type="button"
            className="map-control-button layer-button"
            aria-pressed={layers[layer.key]}
            onClick={() => onToggleLayer(layer.key)}
          >
            {layer.label}
          </button>
        ))}
      </div>
    </div>
  );
}
