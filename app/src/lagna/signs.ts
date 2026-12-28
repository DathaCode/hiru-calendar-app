import type { Lagna } from '../content/types';

/** Zodiac glyph for each lagna. */
export const LAGNA_SIGN: Record<Lagna, string> = {
  mesha: '♈',
  vrushabha: '♉',
  mithuna: '♊',
  kataka: '♋',
  sinha: '♌',
  kanya: '♍',
  thula: '♎',
  vruschika: '♏',
  dhanu: '♐',
  makara: '♑',
  kumbha: '♒',
  meena: '♓',
};

/** Each sign's element sets its tile colours: fire, earth, air, water. */
const ELEMENT = ['fire', 'earth', 'air', 'water'] as const;
export type Element = (typeof ELEMENT)[number];

const ORDER: Lagna[] = [
  'mesha', 'vrushabha', 'mithuna', 'kataka', 'sinha', 'kanya',
  'thula', 'vruschika', 'dhanu', 'makara', 'kumbha', 'meena',
];

export const elementOf = (lagna: Lagna): Element => ELEMENT[ORDER.indexOf(lagna) % 4];
