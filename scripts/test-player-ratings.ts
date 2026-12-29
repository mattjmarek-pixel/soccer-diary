import assert from "node:assert/strict";

import {
  calculateOverallRating,
  calculateSkillRatings,
  type RatingEntry,
} from "../shared/ratings";
import { hasStreakBadge, longestStreak } from "../shared/streaks";

const categories = [
  "Dribbling",
  "Shooting",
  "Passing",
  "First Touch",
  "Fitness",
  "Tactics",
] as const;

function expectedRating(minutes: number) {
  return Math.min(99, 45 + Math.round(54 * (1 - Math.exp(-minutes / 900))));
}

const noTrainingRatings = calculateSkillRatings([], categories);
assert.ok(noTrainingRatings.every((skill) => skill.rating === 45));
assert.equal(calculateOverallRating(noTrainingRatings), 45);

const cappedAndDistinct = calculateSkillRatings(
  [{
    duration: 120,
    skills: [
      { category: "Shooting" },
      { category: "Shooting" },
      { category: "Passing" },
    ],
  }],
  categories,
);
assert.equal(cappedAndDistinct.find((skill) => skill.category === "Shooting")?.rating, expectedRating(45));
assert.equal(cappedAndDistinct.find((skill) => skill.category === "Passing")?.rating, expectedRating(45));

let seed = 20261229;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
}

const entries: RatingEntry[] = [];
let previousRatings = calculateSkillRatings(entries, categories);
let previousOverall = calculateOverallRating(previousRatings);

for (let session = 0; session < 200; session += 1) {
  const selectedCategories = categories.filter(() => random() < 0.48);
  if (selectedCategories.length === 0) {
    selectedCategories.push(categories[Math.floor(random() * categories.length)]);
  }

  entries.push({
    duration: 1 + Math.floor(random() * 300),
    skills: selectedCategories.map((category) => ({ category })),
  });

  const nextRatings = calculateSkillRatings(entries, categories);
  const nextOverall = calculateOverallRating(nextRatings);

  for (let index = 0; index < categories.length; index += 1) {
    assert.ok(
      nextRatings[index].rating >= previousRatings[index].rating,
      `${nextRatings[index].category} rating dropped at session ${session + 1}`,
    );
  }
  assert.ok(nextOverall >= previousOverall, `Overall rating dropped at session ${session + 1}`);

  previousRatings = nextRatings;
  previousOverall = nextOverall;
}

function dateKeys(startKey: string, count: number): string[] {
  const [year, month, day] = startKey.split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, day + index));
    return [
      date.getUTCFullYear().toString().padStart(4, "0"),
      (date.getUTCMonth() + 1).toString().padStart(2, "0"),
      date.getUTCDate().toString().padStart(2, "0"),
    ].join("-");
  });
}

const endedWeekStreak = [...dateKeys("2026-01-01", 7), "2026-01-10"];
assert.equal(longestStreak(endedWeekStreak), 7);
assert.equal(hasStreakBadge(endedWeekStreak, 7), true);

const endedMonthStreak = [...dateKeys("2026-01-01", 30), "2026-02-01"];
assert.equal(longestStreak(endedMonthStreak), 30);
assert.equal(hasStreakBadge(endedMonthStreak, 30), true);

console.log("Player rating monotonicity and ended streak badge checks passed.");
