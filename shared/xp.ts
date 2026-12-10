export function computeEntryXp(entry: {
  duration: number;
  reflection?: string | null;
  mediaType?: string | null;
}): number {
  let xp = 20;
  xp += Math.min(entry.duration, 60);
  if (entry.reflection && entry.reflection.length > 50) xp += 15;
  if (entry.mediaType === "video") xp += 20;
  return xp;
}
