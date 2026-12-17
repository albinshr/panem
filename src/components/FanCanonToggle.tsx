interface Props {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}

export default function FanCanonToggle({ enabled, onChange }: Props) {
  return <label className="canon-toggle">
    <input
      type="checkbox"
      role="switch"
      checked={enabled}
      aria-label="Show fan-written accounts"
      onChange={event => onChange(event.target.checked)}
    />
    <span className="canon-toggle-track" aria-hidden="true"><span /></span>
    <span className="canon-toggle-text">Fan canon</span>
  </label>;
}
