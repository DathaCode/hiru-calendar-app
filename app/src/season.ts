/**
 * The Avurudu tab is shown from 1 March to 30 April.
 * Phase 3 can move these dates into the published content so staff control them.
 */
export function isAvuruduSeason(date: Date): boolean {
  const month = date.getMonth(); // 0-based: 2 = March, 3 = April
  return month === 2 || month === 3;
}
