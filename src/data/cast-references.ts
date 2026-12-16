// Cast credits from the film's cast list; photographs are from a public panel, not film stills.
export const CAST_SOURCE = 'https://en.wikipedia.org/w/index.php?title=The_Hunger_Games_(film)&oldid=1390500598#Cast';
export const PHOTO_LICENSE = { name: 'CC BY-SA 2.0', url: 'https://creativecommons.org/licenses/by-sa/2.0' };

interface CastPhoto {
  actor: string;
  character: string;
  image: string;
  width: number;
  height: number;
  photographer: string;
  photographerUrl: string;
  commonsRevision: number;
}
const skidmore = { photographer: 'Gage Skidmore', photographerUrl: 'https://www.flickr.com/people/22007612@N05' };

export const castByPerson: Readonly<Partial<Record<string, CastPhoto>>> = {
  'katniss-everdeen': {
    actor: 'Jennifer Lawrence', character: 'Katniss Everdeen', image: 'jennifer-lawrence.jpg', width: 266, height: 400,
    photographer: 'Dominick D', photographerUrl: 'https://www.flickr.com/photos/idominick/', commonsRevision: 1249735371,
  },
  'peeta-mellark': {
    actor: 'Josh Hutcherson', character: 'Peeta Mellark', image: 'josh-hutcherson.jpg', width: 400, height: 266,
    ...skidmore, commonsRevision: 1107987502,
  },
  'gale-hawthorne': {
    actor: 'Liam Hemsworth', character: 'Gale Hawthorne', image: 'liam-hemsworth.jpg', width: 400, height: 266,
    ...skidmore, commonsRevision: 1281194969,
  },
};
