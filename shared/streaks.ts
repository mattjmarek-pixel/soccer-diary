const DAY_MS = 24 * 60 * 60 * 1000;

function dayNumber(dateKey: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;

  const [year, month, day] = dateKey.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return Math.floor(timestamp / DAY_MS);
}

export function longestStreak(dateKeys: readonly string[]): number {
  const days = [...new Set(dateKeys.map(dayNumber).filter((day): day is number => day !== null))]
    .sort((a, b) => a - b);

  let best = 0;
  let run = 0;
  let previous: number | null = null;

  for (const day of days) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }

  return best;
}

export function hasStreakBadge(
  dateKeys: readonly string[],
  requiredDays: number,
): boolean {
  return requiredDays > 0 && longestStreak(dateKeys) >= requiredDays;
}
