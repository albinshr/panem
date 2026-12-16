import svgText from './panem-map.svg?raw';

// The original drawing is the source of truth. Read its flat path elements in
// both build-time Node and the browser; neither needs an XML DOM.
export const districtPaths = Array.from(svgText.matchAll(/<path\b[^>]*>/g), ([tag]) => {
  const attrs = Object.fromEntries(Array.from(tag.matchAll(/([\w-]+)="([^"]*)"/g), m => [m[1], m[2]]));
  return { id: attrs['data-id'], d: attrs.d, labelX: Number(attrs['data-label-x']), labelY: Number(attrs['data-label-y']) };
}).filter(path => path.id);

export const districtNames: Record<string, string> = {
  '1': 'Luxury goods', '2': 'Masonry', '3': 'Technology', '4': 'Fishing',
  '5': 'Power', '6': 'Transport', '7': 'Lumber', '8': 'Textiles', '9': 'Grain',
  '10': 'Livestock', '11': 'Agriculture', '12': 'Coal', '13': 'Nuclear arms', capitol: 'The Capitol',
};
