export default function Uncertain() {
  const label = 'Not directly confirmed in the books';
  return <span className="uncertain-mark" title={label} role="img" aria-label={label}>?</span>;
}
