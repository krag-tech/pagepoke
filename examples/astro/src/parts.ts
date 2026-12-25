// The parts a page can have, and where each one is on the page (its #anchor). The editor reads the same file.
import settings from '../pagepoke.json';
export const parts = settings.parts;
export type Part = keyof typeof parts;
