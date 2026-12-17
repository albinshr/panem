import type { RecordSource } from '../types/schema';

/** Only book details that apply at the time in `context`. Missing traits are unspecified. */
export interface PortraitNote {
  readonly basis: 'book';
  readonly source: Readonly<RecordSource>;
  readonly context: string;
  readonly lifeStage?: 'child' | 'teen' | 'adult' | 'middle-aged' | 'older-adult';
  readonly genderPresentation?: 'male' | 'female';
  readonly build?: 'slight';
  readonly hairStyle?: 'braid' | 'waves' | 'curls' | 'close-crop' | 'long' | 'straight';
  readonly hairTone?: 'dark' | 'blond' | 'bronze' | 'gray' | 'white';
  readonly skinTone?: 'olive' | 'dark' | 'fair' | 'tan' | 'ashen';
  readonly eyeTone?: 'gray' | 'blue' | 'green' | 'brown';
  readonly accessory?: 'glasses' | 'flowers';
}

type Traits = Omit<PortraitNote, 'context' | 'basis' | 'source'>;
function note(title: string, revisionId: number, context: string, traits: Traits): PortraitNote {
  return { ...traits, context, basis: 'book', source: {
    title, revisionId, url: `https://thehungergames.fandom.com/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
  } };
}

const katniss = note('Katniss Everdeen', 976288, 'Katniss at sixteen, before the 74th Games. She usually wears her black hair in a braid.',
  { lifeStage: 'teen', hairTone: 'dark', hairStyle: 'braid', skinTone: 'olive', eyeTone: 'gray' });
const peeta = note('Peeta Mellark', 975376, 'Peeta at the 74th reaping, age sixteen. His ash-blond hair falls across his forehead in waves.',
  { lifeStage: 'teen', hairTone: 'blond', hairStyle: 'waves', skinTone: 'fair', eyeTone: 'blue' });
const lucyGray = note('Lucy Gray Baird', 976264, 'Lucy Gray at the District 12 reaping, age sixteen. She wears wildflowers in her dark curls.',
  { lifeStage: 'teen', hairTone: 'dark', hairStyle: 'curls', accessory: 'flowers' });
const finnick = note('Finnick Odair', 976281, 'Finnick at the third Quarter Quell, age twenty-four. Katniss describes bronze hair and sea-green eyes.',
  { lifeStage: 'adult', hairTone: 'bronze', skinTone: 'tan', eyeTone: 'green' });
const mags = note('Mags Flanagan', 976336, 'Mags at the third Quarter Quell. Katniss knows her as an elderly woman with gray hair.',
  { lifeStage: 'older-adult', hairTone: 'gray' });
const wiress = note('Wiress', 975557, 'Wiress in training for the third Quarter Quell. Katniss describes her black hair.',
  { lifeStage: 'adult', hairTone: 'dark' });
const beetee = note('Beetee Latier', 975800, 'Beetee at the third Quarter Quell. He is a small, ashen-skinned man with black hair. He is older than Wiress and wears glasses he often looks under.',
  { lifeStage: 'middle-aged', genderPresentation: 'male', build: 'slight', hairTone: 'dark', skinTone: 'ashen', accessory: 'glasses' });

// No lookup by surname, actor, district, or display name. Different appearances of the
// same person have separate entries where time changes the description.
export const portraitNotes = {
  'katniss-everdeen': katniss, '074-katniss-everdeen': katniss,
  '075-katniss-everdeen': note('Katniss Everdeen', 976288, 'Katniss returning to the arena at seventeen.',
    { lifeStage: 'teen', hairTone: 'dark', skinTone: 'olive', eyeTone: 'gray' }),
  'peeta-mellark': peeta, '074-peeta-mellark': peeta,
  '075-peeta-mellark': note('Peeta Mellark', 975376, 'Peeta returning to the arena at seventeen.',
    { lifeStage: 'teen', hairTone: 'blond', skinTone: 'fair', eyeTone: 'blue' }),
  '074-rue': note('Rue', 970857, 'Rue at the 74th Games, age twelve. The book describes dark brown skin and dark brown eyes.',
    { lifeStage: 'child', skinTone: 'dark', eyeTone: 'brown' }),
  'primrose-everdeen': note('Primrose Everdeen', 976013, 'Prim at her first reaping, age twelve. In the book she has fair skin, blond hair and blue eyes.',
    { lifeStage: 'child', hairTone: 'blond', skinTone: 'fair', eyeTone: 'blue' }),
  'lucy-gray-baird': lucyGray, '010-lucy-gray-baird': lucyGray,
  'finnick-odair': finnick, '075-finnick-odair': finnick,
  '065-finnick-odair': note('Finnick Odair', 976281, 'Finnick in his first Games, age fourteen.', { lifeStage: 'teen' }),
  'mags-flanagan': mags, '075-mags-flanagan': mags,
  'wiress': wiress, '075-wiress': wiress,
  'beetee-latier': beetee, '075-beetee-latier': beetee,
  'haymitch-abernathy': note('Haymitch Abernathy', 975799, 'Haymitch as the middle-aged mentor Katniss meets before her first Games.', { lifeStage: 'adult' }),
  '050-haymitch-abernathy': note('Haymitch Abernathy', 975799, 'Haymitch at the second Quarter Quell, age sixteen. His hair is dark and curly; his eyes are gray.',
    { lifeStage: 'teen', hairTone: 'dark', hairStyle: 'curls', eyeTone: 'gray' }),
  'gale-hawthorne': note('Gale Hawthorne', 975932, 'Gale at the time of the 74th reaping, age eighteen. Katniss describes his black hair, olive skin and gray eyes.',
    { lifeStage: 'teen', hairTone: 'dark', skinTone: 'olive', eyeTone: 'gray' }),
  'coriolanus-snow': note('Coriolanus Snow', 976212, 'Snow as president during Katniss’s lifetime, when his hair is white.',
    { lifeStage: 'older-adult', hairTone: 'white' }),
  '010-reaper-ash': note('Reaper Ash', 976093, 'Reaper at the 10th Games. The book describes his skin as dark brown.', { skinTone: 'dark' }),
} as const satisfies Readonly<Record<string, PortraitNote>>;

/** Undefined means the illustration is wholly an AI interpretation, not a book description. */
export function portraitNotesFor(recordId: string): PortraitNote | undefined {
  return Object.hasOwn(portraitNotes, recordId) ? portraitNotes[recordId as keyof typeof portraitNotes] : undefined;
}

/** Use at a UI boundary before stripping namespaces: fan names can repeat canon names. */
export function portraitNotesForKey(recordKey: string): PortraitNote | undefined {
  const match = /^(person|tribute):([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(recordKey);
  if (!match || (match[1] === 'tribute') !== /^\d{3}-/.test(match[2])) return undefined;
  return portraitNotesFor(match[2]);
}
