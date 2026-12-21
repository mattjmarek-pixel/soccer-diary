import { Platform } from "react-native";
import { computeEntryXp } from "../../shared/xp";

export { computeEntryXp };

export const Colors = {
  light: {
    text: "#FFFFFF",
    textSecondary: "#C7D0FF",
    muted: "#9FB0FF",
    buttonText: "#081033",
    tabIconDefault: "#9FB0FF",
    tabIconSelected: "#FFC83D",
    link: "#FFC83D",
    primary: "#FFC83D",
    accent: "#FFC83D",
    error: "#FF8585",
    success: "#5CE0B0",
    backgroundRoot: "transparent",
    backgroundDefault: "rgba(255,255,255,0.06)",
    backgroundSecondary: "rgba(255,255,255,0.09)",
    backgroundTertiary: "rgba(255,255,255,0.12)",
    border: "rgba(255,255,255,0.12)",
    pitchLine: "rgba(255,255,255,0.14)",
    goldSoft: "rgba(255,200,61,0.14)",
  },
  dark: {
    text: "#FFFFFF",
    textSecondary: "#C7D0FF",
    muted: "#9FB0FF",
    buttonText: "#081033",
    tabIconDefault: "#9FB0FF",
    tabIconSelected: "#FFC83D",
    link: "#FFC83D",
    primary: "#FFC83D",
    accent: "#FFC83D",
    error: "#FF8585",
    success: "#5CE0B0",
    backgroundRoot: "transparent",
    backgroundDefault: "rgba(255,255,255,0.06)",
    backgroundSecondary: "rgba(255,255,255,0.09)",
    backgroundTertiary: "rgba(255,255,255,0.12)",
    border: "rgba(255,255,255,0.12)",
    pitchLine: "rgba(255,255,255,0.14)",
    goldSoft: "rgba(255,200,61,0.14)",
  },
};

export const Gradients = {
  screen: ["#081033", "#12206F", "#1A2C9E"] as const,
  kickoff: ["rgba(255,255,255,0.15)", "rgba(255,255,255,0.04)"] as const,
  levelCard: ["rgba(255,200,61,0.12)", "rgba(255,255,255,0.04)"] as const,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  "5xl": 48,
  inputHeight: 48,
  buttonHeight: 52,
};

export const BorderRadius = {
  xs: 10,
  sm: 24,
  md: 24,
  lg: 24,
  xl: 26,
  "2xl": 32,
  "3xl": 40,
  full: 9999,
};

export const Typography = {
  display: {
    fontSize: 28,
    fontWeight: "700" as const,
    fontFamily: "Manrope_800ExtraBold",
  },
  heading: {
    fontSize: 20,
    fontWeight: "600" as const,
    fontFamily: "Manrope_600SemiBold",
  },
  h1: {
    fontSize: 32,
    fontWeight: "700" as const,
    fontFamily: "Manrope_800ExtraBold",
  },
  h2: {
    fontSize: 28,
    fontWeight: "700" as const,
    fontFamily: "Manrope_800ExtraBold",
  },
  h3: {
    fontSize: 24,
    fontWeight: "600" as const,
    fontFamily: "Manrope_600SemiBold",
  },
  h4: {
    fontSize: 20,
    fontWeight: "600" as const,
    fontFamily: "Manrope_600SemiBold",
  },
  body: {
    fontSize: 16,
    fontWeight: "400" as const,
    fontFamily: "Manrope_400Regular",
  },
  small: {
    fontSize: 14,
    fontWeight: "400" as const,
    fontFamily: "Manrope_400Regular",
  },
  button: {
    fontSize: 16,
    fontWeight: "600" as const,
    fontFamily: "Manrope_600SemiBold",
  },
  link: {
    fontSize: 16,
    fontWeight: "400" as const,
    fontFamily: "Manrope_600SemiBold",
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded:
      "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

export const MoodColors = {
  1: "#FF8585",
  2: "#FFAE62",
  3: "#FFC83D",
  4: "#8FE0B1",
  5: "#5CE0B0",
};

export const SkillCategories = [
  "Dribbling",
  "Shooting",
  "Passing",
  "First Touch",
  "Fitness",
  "Tactics",
] as const;

export type SkillCategory = (typeof SkillCategories)[number];

export const SkillColors: Record<SkillCategory, string> = {
  Dribbling: "#FFC83D",
  Shooting: "#FF8585",
  Passing: "#91D7FF",
  "First Touch": "#FFB56B",
  Fitness: "#BBA3FF",
  Tactics: "#5CE0B0",
};

export const LEVELS = [
  { name: "Rookie", minXp: 0, color: "#C9D4E8" },
  { name: "Prospect", minXp: 200, color: "#7F91AF" },
  { name: "Amateur", minXp: 600, color: "#E0B34A" },
  { name: "Semi-Pro", minXp: 1500, color: "#5CE0B0" },
  { name: "Professional", minXp: 3500, color: "#B48CFF" },
  { name: "Legend", minXp: 7500, color: "#FF6A6A" },
] as const;

export type LevelName = (typeof LEVELS)[number]["name"];

export function getLevelInfo(totalXp: number) {
  let currentIdx = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (totalXp >= LEVELS[i].minXp) {
      currentIdx = i;
      break;
    }
  }
  const current = LEVELS[currentIdx];
  const next = currentIdx < LEVELS.length - 1 ? LEVELS[currentIdx + 1] : null;
  const xpInLevel = totalXp - current.minXp;
  const xpForNext = next ? next.minXp - current.minXp : null;
  const progress = xpForNext ? Math.min(xpInLevel / xpForNext, 1) : 1;
  return { current, next, xpInLevel, xpForNext, progress, totalXp, currentIdx };
}
