/**
 * Age helper — kept separate from fitness.ts so UI files don't pull the whole
 * calculation module just for a date diff.
 */

export function calculateAge(birthDate: string | null | undefined): number | string {
  if (!birthDate) return '—';
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return '—';
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return Math.max(0, age);
}
