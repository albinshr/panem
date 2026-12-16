import type { EvidenceBasis, RecordSource } from '../types/schema';

// These keys identify original illustrations, not official character emblems.
export type CharacterMotif =
  | 'pin' | 'bread' | 'flowers' | 'song' | 'goat' | 'clock'
  | 'fishhook' | 'sugar-cube' | 'flag' | 'goose' | 'rose' | 'dress';

export interface CharacterArt {
  readonly motif: CharacterMotif;
  readonly label: string;
  readonly reason: string;
  // The basis and citation support the association, not the drawing itself.
  readonly basis: EvidenceBasis;
  readonly source: Readonly<RecordSource>;
}

function book(motif: CharacterMotif, label: string, reason: string, title: string, revisionId: number): CharacterArt {
  return { motif, label, reason, basis: 'book', source: {
    title, revisionId, url: `https://thehungergames.fandom.com/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
  } };
}

// Canonical person IDs, or the exact tribute ID if there is no linked person.
// Never resolve these against a fan-continuity character by matching a name.
export const characterArt = {
  'katniss-everdeen': book('pin', 'Mockingjay pin',
    'After the reaping, Madge gives Katniss her gold pin to wear in the arena.', 'Mockingjay pin', 968092),
  'peeta-mellark': book('bread', 'Burnt bread',
    'Long before their reaping, Peeta gives Katniss burnt loaves from his family’s bakery when her family has nothing to eat.', 'Peeta Mellark', 975376),
  '074-rue': book('flowers', 'Wildflowers',
    'Katniss gathers flowers in the arena and lays them around Rue after she dies.', '74th Hunger Games', 975989),
  'lucy-gray-baird': book('song', 'Reaping song',
    'When the Covey start singing in the reaping crowd, Lucy Gray joins in from the stage.', 'Lucy Gray Baird', 976264),
  'primrose-everdeen': book('goat', 'Lady the goat',
    'Prim and her mother nurse an injured goat back to health. Prim names her Lady and trades her cheese at the Hob.', 'Primrose Everdeen', 976013),
  'wiress': book('clock', 'Clock face',
    'Wiress recognizes the pattern in the third Quell: the dangers in the jungle keep time like a clock.', 'Wiress', 975557),
  'mags-flanagan': book('fishhook', 'Fishing hook',
    'During training for the third Quell, Katniss watches Mags make fishhooks from whatever she can find.', 'Mags Flanagan', 976336),
  'finnick-odair': book('sugar-cube', 'Sugar cube',
    'While the chariots wait for the third Quell’s opening ceremony, Finnick offers Katniss a sugar cube.', 'Finnick Odair', 976281),
  '010-reaper-ash': book('flag', 'Torn flag',
    'Reaper gathers the dead in the Capitol Arena and covers them with pieces of Panem’s flag.', 'Reaper Ash', 976093),
  'haymitch-abernathy': book('goose', 'Goose',
    'After the war, Katniss brings Haymitch goose eggs. Peeta builds an incubator, and Haymitch raises the birds.', 'Haymitch Abernathy', 975799),
  'coriolanus-snow': book('rose', 'White rose',
    'Snow wears a rose in his lapel. Katniss recognizes its perfume even when he is nowhere in sight.', 'Coriolanus Snow', 976212),
  'cinna': book('dress', 'Mockingjay dress',
    'Cinna alters Katniss’s wedding dress for her Quell interview. When she spins, it turns into a mockingjay’s plumage.', 'Cinna', 973882),
} as const satisfies Readonly<Record<string, CharacterArt>>;

export function characterArtFor(recordId: string): CharacterArt | undefined {
  return Object.hasOwn(characterArt, recordId) ? characterArt[recordId as keyof typeof characterArt] : undefined;
}
