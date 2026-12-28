/**
 * Original illustrations of the 12 lagnas: maroon line art on a gold medallion, in the style
 * of a traditional zodiac wheel. Drawn for Hiru Calendar (no third-party artwork).
 * Shared by the app and the admin panel; each is a small self-contained SVG.
 */
import type { Lagna } from './content';

const INK = '#7b1e1e';

/** Figures on a 100 × 100 grid, centred on (50, 52). */
const FIGURES: Record<Lagna, string> = {
  // Ram: face with two curled horns
  mesha: `
    <path d="M40 41 Q50 35 60 41 L57 64 Q50 73 43 64 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M40 41 Q50 35 60 41 L57 64 Q50 73 43 64 Z"/>
    <path d="M41 41 C30 28 15 37 20 51 C24 61 37 58 34 49 C32 44 26 46 27 50"/>
    <path d="M59 41 C70 28 85 37 80 51 C76 61 63 58 66 49 C68 44 74 46 73 50"/>
    <circle cx="45.5" cy="50" r="1.8" fill="${INK}" stroke="none"/>
    <circle cx="54.5" cy="50" r="1.8" fill="${INK}" stroke="none"/>
    <path d="M47 64 Q50 66 53 64"/>`,
  // Bull: broad head, upswept horns, ears
  vrushabha: `
    <path d="M35 44 Q50 37 65 44 Q66 61 57 70 Q50 75 43 70 Q34 61 35 44 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M35 44 Q50 37 65 44 Q66 61 57 70 Q50 75 43 70 Q34 61 35 44 Z"/>
    <path d="M36 44 C26 41 20 31 25 21"/>
    <path d="M64 44 C74 41 80 31 75 21"/>
    <path d="M36 49 L25 47 L31 55"/>
    <path d="M64 49 L75 47 L69 55"/>
    <circle cx="44" cy="53" r="1.8" fill="${INK}" stroke="none"/>
    <circle cx="56" cy="53" r="1.8" fill="${INK}" stroke="none"/>
    <ellipse cx="50" cy="65" rx="7" ry="4.5"/>`,
  // Twins: two figures side by side, hands joined
  mithuna: `
    <circle cx="37" cy="29" r="6.5"/>
    <circle cx="63" cy="29" r="6.5"/>
    <path d="M37 37 L37 60 M37 60 L31 79 M37 60 L43 79"/>
    <path d="M63 37 L63 60 M63 60 L57 79 M63 60 L69 79"/>
    <path d="M37 44 L26 54 M63 44 L74 54"/>
    <path d="M37 44 Q50 54 63 44"/>
    <path d="M31 79 L27 79 M69 79 L73 79"/>`,
  // Crab: shell, raised claws, legs
  kataka: `
    <ellipse cx="50" cy="59" rx="17" ry="11" fill="${INK}" fill-opacity=".12"/>
    <ellipse cx="50" cy="59" rx="17" ry="11"/>
    <path d="M38 52 Q28 44 31 33"/>
    <path d="M31 33 Q24 30 26 24 M31 33 Q37 29 34 23"/>
    <path d="M62 52 Q72 44 69 33"/>
    <path d="M69 33 Q76 30 74 24 M69 33 Q63 29 66 23"/>
    <path d="M35 62 L24 67 M36 66 L27 74 M65 62 L76 67 M64 66 L73 74"/>
    <circle cx="45" cy="52" r="1.6" fill="${INK}" stroke="none"/>
    <circle cx="55" cy="52" r="1.6" fill="${INK}" stroke="none"/>`,
  // Lion: maned head
  sinha: `
    <path d="M50 22 L56 28 L64 25 L66 33 L74 35 L71 43 L78 49 L71 55 L74 63 L66 65 L64 73 L56 70 L50 77 L44 70 L36 73 L34 65 L26 63 L29 55 L22 49 L29 43 L26 35 L34 33 L36 25 L44 28 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M50 22 L56 28 L64 25 L66 33 L74 35 L71 43 L78 49 L71 55 L74 63 L66 65 L64 73 L56 70 L50 77 L44 70 L36 73 L34 65 L26 63 L29 55 L22 49 L29 43 L26 35 L34 33 L36 25 L44 28 Z"/>
    <circle cx="50" cy="50" r="14"/>
    <circle cx="45" cy="46" r="1.8" fill="${INK}" stroke="none"/>
    <circle cx="55" cy="46" r="1.8" fill="${INK}" stroke="none"/>
    <path d="M46 53 L50 56 L54 53 M50 56 L50 59 M46 61 Q50 63 54 61"/>`,
  // Maiden: woman holding a stalk of paddy
  kanya: `
    <circle cx="48" cy="27" r="7"/>
    <path d="M41 25 Q38 38 34 42 M55 25 Q58 36 60 40"/>
    <path d="M48 35 L37 79 L59 79 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M48 35 L37 79 L59 79 Z"/>
    <path d="M45 46 L62 52"/>
    <path d="M64 70 L64 30"/>
    <path d="M64 36 Q70 34 72 29 M64 44 Q70 42 72 37 M64 36 Q58 34 57 29"/>`,
  // Scales
  thula: `
    <path d="M50 24 L50 76 M39 77 L61 77"/>
    <path d="M24 37 L76 37"/>
    <circle cx="50" cy="24" r="3"/>
    <path d="M24 37 L16 58 M24 37 L32 58 M76 37 L68 58 M76 37 L84 58"/>
    <path d="M13 58 Q24 70 35 58 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M13 58 Q24 70 35 58 Z"/>
    <path d="M65 58 Q76 70 87 58 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M65 58 Q76 70 87 58 Z"/>`,
  // Scorpion: claws, body and curled tail with sting
  vruschika: `
    <ellipse cx="44" cy="60" rx="12" ry="7" fill="${INK}" fill-opacity=".12"/>
    <ellipse cx="44" cy="60" rx="12" ry="7"/>
    <path d="M56 60 Q68 62 72 52 Q76 40 68 32 Q62 27 58 33"/>
    <path d="M58 33 L53 31 L57 37 Z" fill="${INK}"/>
    <path d="M33 56 Q24 50 26 40 M26 40 Q21 38 21 33 M26 40 Q31 37 30 32"/>
    <path d="M35 64 L26 70 M40 67 L33 75 M48 67 L46 76 M53 64 L58 72"/>`,
  // Archer's bow and arrow
  dhanu: `
    <path d="M33 19 Q78 50 33 81" fill="none"/>
    <path d="M33 19 L46 50 L33 81"/>
    <path d="M22 70 L78 26"/>
    <path d="M78 26 L66 27 M78 26 L74 37"/>
    <path d="M22 70 L20 62 M22 70 L30 72"/>`,
  // Makara: sea-goat with horns and a curled fish tail
  makara: `
    <path d="M34 38 Q46 30 54 40 Q52 50 40 49 Q32 47 34 38 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M34 38 Q46 30 54 40 Q52 50 40 49 Q32 47 34 38 Z"/>
    <path d="M42 33 C36 22 46 16 50 24 M47 33 C46 25 54 21 57 28"/>
    <circle cx="44" cy="40" r="1.6" fill="${INK}" stroke="none"/>
    <path d="M52 46 Q70 54 66 68 Q63 78 52 76 Q46 74 50 68"/>
    <path d="M66 68 Q76 70 80 80 M66 68 Q76 64 82 68"/>
    <path d="M38 49 L34 58 M46 50 L45 59"/>`,
  // Water-bearer's pot pouring waves
  kumbha: `
    <path d="M30 30 Q42 26 54 30 Q60 40 54 50 Q42 56 30 50 Q24 40 30 30 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M30 30 Q42 26 54 30 Q60 40 54 50 Q42 56 30 50 Q24 40 30 30 Z"/>
    <path d="M54 32 L64 28"/>
    <path d="M64 28 Q72 40 70 52"/>
    <path d="M22 64 q7 -6 14 0 t14 0 t14 0 t14 0"/>
    <path d="M22 75 q7 -6 14 0 t14 0 t14 0 t14 0"/>`,
  // Two fish swimming in opposite directions
  meena: `
    <path d="M28 38 Q46 24 66 38 Q46 48 28 38 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M28 38 Q46 24 66 38 Q46 48 28 38 Z"/>
    <path d="M66 38 L76 30 L76 46 Z"/>
    <circle cx="35" cy="36" r="1.6" fill="${INK}" stroke="none"/>
    <path d="M72 64 Q54 50 34 64 Q54 74 72 64 Z" fill="${INK}" fill-opacity=".12"/>
    <path d="M72 64 Q54 50 34 64 Q54 74 72 64 Z"/>
    <path d="M34 64 L24 56 L24 72 Z"/>
    <circle cx="65" cy="62" r="1.6" fill="${INK}" stroke="none"/>
    <path d="M50 45 Q56 50 50 57"/>`,
};

/** A lagna's medallion as SVG markup. */
export function lagnaArtSvg(lagna: Lagna): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <radialGradient id="g" cx="40%" cy="35%" r="70%">
      <stop offset="0" stop-color="#fff6d2"/>
      <stop offset=".55" stop-color="#efc56d"/>
      <stop offset="1" stop-color="#b8792c"/>
    </radialGradient>
  </defs>
  <circle cx="50" cy="50" r="48" fill="url(#g)"/>
  <circle cx="50" cy="50" r="48" fill="none" stroke="#8a4b1c" stroke-width="2" stroke-opacity=".7"/>
  <circle cx="50" cy="50" r="42" fill="none" stroke="#8a4b1c" stroke-width=".8" stroke-opacity=".45"/>
  <g fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">${FIGURES[lagna]}</g>
</svg>`;
}

/** The same, as a data: URL for an <img>. */
export function lagnaArtUrl(lagna: Lagna): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(lagnaArtSvg(lagna))}`;
}
