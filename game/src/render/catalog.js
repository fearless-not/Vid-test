/** Every model the game can show. An approved design replaces the earlier one of the same name. */
import { ELEMENTS as BASE } from './elements.js';
import { APPROVED } from './approved.js';

export const ELEMENTS = { ...BASE, ...APPROVED };
