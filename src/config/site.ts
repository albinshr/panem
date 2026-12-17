/** Public identity shared by the app, HTML templates and social cards. */
export const SITE_NAME = 'Panem.io';
export const DEFAULT_SITE_ORIGIN = `https://${SITE_NAME.toLowerCase()}`;
export const SITE_DESCRIPTION = 'Explore an interactive Hunger Games map of Panem with the Capitol, all 13 districts, and an archive of all 75 Games, victors, tributes, and characters.';
export const pageTitle = (label?: string) => label ? `${label} — ${SITE_NAME}` : SITE_NAME;

/** External sources keep their own names; they are not the site's brand. */
export const FAN_WIKI_FIRST_GAMES_URL = 'https://the-hunger-games-archives.fandom.com/wiki/1st_Hunger_Games';
