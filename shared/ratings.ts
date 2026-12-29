export interface RatingEntry {
  duration: number;
  skills: readonly { category: string }[];
}

export interface SkillRating<Category extends string = string> {
  category: Category;
  rating: number;
}

const MAX_ENTRY_MINUTES = 90;
const STARTING_RATING = 45;
const MAX_RATING = 99;

export function calculateSkillRatings<Category extends string>(
  entries: readonly RatingEntry[],
  categories: readonly Category[],
): SkillRating<Category>[] {
  const minutesByCategory = new Map<Category, number>(
    categories.map((category) => [category, 0]),
  );

  for (const entry of entries) {
    const duration = Number.isFinite(entry.duration)
      ? Math.max(0, Math.min(entry.duration, MAX_ENTRY_MINUTES))
      : 0;
    const distinctCategories = [...new Set(entry.skills.map((skill) => skill.category))]
      .filter((category): category is Category => minutesByCategory.has(category as Category));

    if (distinctCategories.length === 0) continue;

    const minutesPerSkill = duration / distinctCategories.length;
    for (const category of distinctCategories) {
      minutesByCategory.set(
        category,
        (minutesByCategory.get(category) ?? 0) + minutesPerSkill,
      );
    }
  }

  return categories.map((category) => {
    const minutes = minutesByCategory.get(category) ?? 0;
    return {
      category,
      rating: Math.min(
        MAX_RATING,
        STARTING_RATING + Math.round(54 * (1 - Math.exp(-minutes / 900))),
      ),
    };
  });
}

export function calculateOverallRating(
  ratings: readonly { rating: number }[],
): number {
  if (ratings.length === 0) return STARTING_RATING;
  const total = ratings.reduce((sum, skill) => sum + skill.rating, 0);
  return Math.round(total / ratings.length);
}
