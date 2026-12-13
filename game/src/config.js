// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, waterY: 300, pierY: 282 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One fishing day lasts this long; when the clock runs out the day is scored. */
export const DAY_SECONDS = 180;

/** Total catch value (Rp) a day must reach to win. */
export const TARGET_VALUE = 100000;

/** Fish species of Danau Senja: name, value in rupiah, spawn weight, fight strength, colour, size. */
export const SPECIES = [
  { id: 'mas', name: 'Ikan Mas', value: 8000, weight: 30, strength: 1.0, color: '#f2b234', belly: '#fbe3a1', size: 34 },
  { id: 'nila', name: 'Ikan Nila', value: 10000, weight: 26, strength: 1.1, color: '#7fb069', belly: '#cfe3b8', size: 36 },
  { id: 'mujair', name: 'Ikan Mujair', value: 12000, weight: 20, strength: 1.25, color: '#8d99ae', belly: '#d9dee8', size: 38 },
  { id: 'lele', name: 'Ikan Lele', value: 15000, weight: 14, strength: 1.5, color: '#4a4e69', belly: '#9a8fa8', size: 44 },
  { id: 'patin', name: 'Ikan Patin', value: 25000, weight: 7, strength: 2.0, color: '#c9ced6', belly: '#ffffff', size: 52 },
  { id: 'arwana', name: 'Arwana Senja', value: 60000, weight: 3, strength: 3.0, color: '#e36414', belly: '#ffb703', size: 60 },
];

/** The little shop between casts: each item is bought once per day with coins earned from catches. */
export const SHOP = [
  { id: 'bait', name: 'Umpan Cacing Emas', price: 15000, desc: 'Gigitan 35% lebih cepat, ikan lebih besar' },
  { id: 'rod', name: 'Joran Bambu Kuat', price: 30000, desc: 'Tali kuat +40%, gulung 25% lebih cepat' },
  { id: 'scent', name: 'Umpan Wangi Melati', price: 20000, desc: 'Arwana Senja lebih sering datang' },
];

export const PALETTE = {
  backdrop: '#1c1030',
  skyTop: '#2b1a4d',
  skyMid: '#7b2d5e',
  skyLow: '#ff7e3d',
  sun: '#ffb347',
  sunCore: '#ffe9a8',
  hill: '#3a2350',
  waterTop: '#2a6a8f',
  waterDeep: '#0b2a44',
  pier: '#8a5a33',
  pierDark: '#6b4226',
  anglerShirt: '#2a9d8f',
  anglerSkin: '#e8b88a',
  anglerHat: '#e9c46a',
  line: '#f4f1de',
  bobber: '#e63946',
  panel: 'rgba(16, 20, 40, 0.82)',
  panelSolid: '#141a2e',
  text: '#f4f1de',
  muted: '#b8bdd4',
  gold: '#f2c94c',
  danger: '#e63946',
  ok: '#7fb069',
};

export const FONT = "'Danau', 'DejaVu Sans', sans-serif";

/** Where the best day value is kept between visits (this browser only). */
export const BEST_KEY = 'danau-senja.best';

/** Format rupiah the Indonesian way: Rp 123.456 */
export function formatRp(value) {
  return 'Rp ' + String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
