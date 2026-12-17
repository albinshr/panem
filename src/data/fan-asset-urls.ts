// Production only. Vite rewrites these imports into same-origin hashed URLs;
// ?no-inline keeps even single-row editions out of JavaScript.
export default import.meta.glob<string>('./fan-chronicle/*.json', {
  eager: true, import: 'default', query: '?url&no-inline',
});
