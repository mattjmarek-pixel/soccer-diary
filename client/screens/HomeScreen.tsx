import React, { useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, Platform } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle } from "react-native-svg";
import Animated, { FadeInDown } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { Colors, Gradients, SkillCategories, SkillCategory } from "@/constants/theme";
import { useDiary, DiaryEntry } from "@/contexts/DiaryContext";
import { useAuth } from "@/contexts/AuthContext";
import { useXP } from "@/contexts/XPContext";
import { parseDateKey, toDateKey } from "@/lib/dates";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_GOAL = 30;
const MOOD_NAMES: Record<number, string> = { 1: "Rough", 2: "Low", 3: "Okay", 4: "Good", 5: "Great" };
const formatMins = (value: number) => `${value}`;

function startOfMonday(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
}

function weekOfYear(date: Date) {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  target.setUTCDate(target.getUTCDate() + 4 - (target.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil((((target.getTime() - yearStart.getTime()) / DAY_MS) + 1) / 7);
}

function getGreeting(hour: number) {
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

function Ring({ progress, full, minutes }: { progress: number; full: boolean; minutes: number }) {
  const size = 92;
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = full ? 1 : Math.min(progress, 1);
  return (
    <View style={styles.ringWrap}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(255,255,255,0.16)" strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={Colors.dark.primary}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.ringCopy}>
        <ThemedText style={styles.ringValue}>{formatMins(minutes)}</ThemedText>
        <ThemedText style={styles.ringLabel}>of 30 min</ThemedText>
      </View>
    </View>
  );
}

function SectionLabel({ children }: { children: string }) {
  return <ThemedText style={styles.sectionLabel}>{children}</ThemedText>;
}

function EntryRow({ entry, number, onPress }: { entry: DiaryEntry; number: number; onPress: () => void }) {
  const skill = entry.skills[0]?.category;
  const date = parseDateKey(entry.date);
  const dayLabel = date.toLocaleDateString("en-US", { weekday: "short" });
  const title = entry.reflection.trim().split("\n")[0] || `${skill ?? "Training"} session`;
  const subtitle = [dayLabel, skill, MOOD_NAMES[entry.mood] ?? "Session"].filter(Boolean).join(" · ");
  return (
    <Pressable onPress={onPress} style={styles.recentRow} testID={`home-recent-${entry.id}`}>
      <ThemedText style={styles.entryNumber}>{number}</ThemedText>
      <View style={styles.recentInfo}>
        <ThemedText style={styles.recentTitle} numberOfLines={1}>{title}</ThemedText>
        <ThemedText style={styles.recentMeta} numberOfLines={1}>{subtitle}</ThemedText>
      </View>
      <ThemedText style={styles.duration}>{formatMins(entry.duration)}m</ThemedText>
    </Pressable>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { entries, stats, isLoading, isError, refreshEntries } = useDiary();
  const { user } = useAuth();
  const { getLevelInfo } = useXP();
  const level = getLevelInfo();
  const today = new Date();
  const todayKey = toDateKey(today);
  const currentWeekStart = startOfMonday(today);
  const previousWeekStart = new Date(currentWeekStart.getTime() - 7 * DAY_MS);
  const currentWeekKey = toDateKey(currentWeekStart);
  const previousWeekKey = toDateKey(previousWeekStart);
  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => parseDateKey(b.date).getTime() - parseDateKey(a.date).getTime()),
    [entries],
  );
  const weeklyMinutes = useMemo(() => entries.reduce((sum, entry) => {
    const key = toDateKey(parseDateKey(entry.date));
    return key >= currentWeekKey && key <= todayKey ? sum + entry.duration : sum;
  }, 0), [entries, currentWeekKey, todayKey]);
  const previousMinutes = useMemo(() => entries.reduce((sum, entry) => {
    const key = toDateKey(parseDateKey(entry.date));
    return key >= previousWeekKey && key < currentWeekKey ? sum + entry.duration : sum;
  }, 0), [entries, previousWeekKey, currentWeekKey]);
  const weekDelta = weeklyMinutes - previousMinutes;
  const trainedDates = useMemo(() => new Set(entries.map((entry) => toDateKey(parseDateKey(entry.date)))), [entries]);
  const todayMinutes = entries.reduce((sum, entry) => sum + (toDateKey(parseDateKey(entry.date)) === todayKey ? entry.duration : 0), 0);
  const skillCounts = useMemo(() => {
    const counts = Object.fromEntries(SkillCategories.map((skill) => [skill, 0])) as Record<SkillCategory, number>;
    entries.forEach((entry) => entry.skills.forEach(({ category }) => { counts[category] += 1; }));
    return counts;
  }, [entries]);
  const rankedSkills = [...SkillCategories].sort((a, b) => skillCounts[a] - skillCounts[b]);
  const lowestSkill = rankedSkills[0];
  const topSkill = [...SkillCategories].sort((a, b) => skillCounts[b] - skillCounts[a])[0];
  const hasSkillData = entries.some((entry) => entry.skills.length > 0);
  const maxSkillCount = Math.max(1, ...Object.values(skillCounts));
  const ratings = SkillCategories.map((skill) => entries.length ? Math.round((skillCounts[skill] / entries.length) * 100) : 0);
  const overall = ratings.length ? Math.round(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) : 0;
  const todayEntries = entries
    .filter((entry) => toDateKey(parseDateKey(entry.date)) === todayKey)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const latestToday = todayEntries[0];
  const formDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return { date, key: toDateKey(date), label: date.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 2) };
  });
  const openNewEntry = () => navigation.getParent()?.getParent()?.navigate("NewEntry");
  const openTimeline = () => navigation.getParent()?.navigate("TimelineTab");
  const openCard = () => navigation.getParent()?.navigate("CardTab");
  const openEntry = (entryId: string) => navigation.getParent()?.getParent()?.navigate("DiaryDetail", { entryId });

  if (isLoading) {
    return (
      <View style={[styles.loadingScreen, { paddingTop: Platform.OS === "web" ? 67 : insets.top + 30 }]}>
        <View style={styles.skeletonHeading} />
        <View style={styles.skeletonCard} />
        <View style={styles.skeletonMetric} />
        <View style={styles.skeletonCard} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <LinearGradient colors={Gradients.screen} locations={[0, 0.52, 1]} style={StyleSheet.absoluteFill} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Platform.OS === "web" ? 67 : insets.top + 16,
            paddingBottom: Math.max(insets.bottom, Platform.OS === "web" ? 34 : 12) + 112,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(420)} style={styles.header}>
          <View style={styles.headerText}>
            <ThemedText style={styles.matchweek}>{today.toLocaleDateString("en-US", { weekday: "long" })} · Matchweek {weekOfYear(today)}</ThemedText>
            <ThemedText style={styles.greeting}>{getGreeting(today.getHours())}, {(user?.name || "Player").trim().split(/\s+/)[0]}</ThemedText>
          </View>
          <View style={styles.streakPill}>
            <Ionicons name="flame" size={17} color={Colors.dark.primary} />
            <ThemedText style={styles.streakNumber}>{stats.currentStreak}</ThemedText>
          </View>
        </Animated.View>

        {isError ? (
          <Pressable style={styles.errorPanel} onPress={() => refreshEntries()} testID="home-retry">
            <Feather name="refresh-cw" size={18} color={Colors.dark.primary} />
            <ThemedText style={styles.errorCopy}>Your diary could not load. Tap to try again.</ThemedText>
          </Pressable>
        ) : null}

        <Animated.View entering={FadeInDown.delay(70).duration(450)}>
          <View style={styles.kickoffCard}>
            <LinearGradient colors={Gradients.kickoff} style={StyleSheet.absoluteFill} />
            <View style={styles.pitchHalfLine} />
            <View style={styles.pitchBox} />
            <View style={styles.kickoffText}>
              <ThemedText style={styles.kickoffLabel}>{stats.hasLoggedToday ? "FULL TIME" : today.getHours() < 17 ? "KICKOFF TODAY" : "KICKOFF TONIGHT"}</ThemedText>
              <ThemedText style={styles.kickoffTitle} numberOfLines={2}>
                {stats.hasLoggedToday ? (latestToday?.reflection.trim().split("\n")[0] || `${latestToday?.skills[0]?.category ?? "Training"} session`) : hasSkillData ? `${lowestSkill} focus` : "First session"}
              </ThemedText>
              <ThemedText style={styles.lowestSkill}>{hasSkillData ? `Lowest skill: ${lowestSkill}` : "Log sessions to find your focus"}</ThemedText>
              {!stats.hasLoggedToday ? (
                <Pressable style={styles.kickoffButton} onPress={openNewEntry} testID="home-kickoff">
                  <ThemedText style={styles.kickoffButtonText}>Kick off</ThemedText>
                  <Feather name="arrow-up-right" size={16} color={Colors.dark.buttonText} />
                </Pressable>
              ) : (
                <ThemedText style={styles.doneText}>Your work is in. See you next session.</ThemedText>
              )}
            </View>
            <View style={styles.kickoffRing}>
              <Ring progress={todayMinutes / DAILY_GOAL} full={stats.hasLoggedToday} minutes={todayMinutes} />
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(450)} style={styles.weekSection}>
          <SectionLabel>Minutes this week</SectionLabel>
          <View style={styles.weekMetric}>
            <ThemedText style={styles.weekNumber}>{formatMins(weeklyMinutes)}</ThemedText>
            <View style={styles.weekDelta}>
              <ThemedText style={[styles.deltaValue, weekDelta < 0 && styles.deltaNegative]}>
                {weekDelta > 0 ? "+" : ""}{weekDelta}
              </ThemedText>
              <ThemedText style={styles.deltaLabel}>vs last week</ThemedText>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(210).duration(450)} style={styles.glassCard}>
          {Platform.OS === "ios" ? <BlurView intensity={16} tint="dark" style={StyleSheet.absoluteFill} /> : null}
          <View style={styles.formHeader}>
            <ThemedText style={styles.cardTitle}>Form</ThemedText>
            <ThemedText style={styles.formStreak}>{stats.currentStreak} in a row</ThemedText>
          </View>
          <View style={styles.formDays}>
            {formDays.map(({ key, label }) => {
              const trained = trainedDates.has(key);
              return (
                <View key={key} style={styles.formDay}>
                  <View style={[styles.formCircle, trained && styles.formCircleTrained, !trained && styles.formCircleRest]}>
                    {trained ? <Feather name="check" size={15} color={Colors.dark.buttonText} /> : null}
                  </View>
                  <ThemedText style={styles.dayLabel}>{label}</ThemedText>
                </View>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(270).duration(450)}>
          <Pressable style={styles.levelCard} onPress={openCard} testID="home-level-card">
            {Platform.OS === "ios" ? <BlurView intensity={12} tint="dark" style={StyleSheet.absoluteFill} /> : null}
            <LinearGradient colors={Gradients.levelCard} style={StyleSheet.absoluteFill} />
            <View style={styles.shield}>
              <Feather name="shield" size={58} color={Colors.dark.primary} />
              <View style={styles.ovrCopy}>
                <ThemedText style={styles.ovrNumber}>{overall}</ThemedText>
                <ThemedText style={styles.ovrLabel}>OVR</ThemedText>
              </View>
            </View>
            <View style={styles.levelInfo}>
              <ThemedText style={styles.levelName}>{level.current.name}</ThemedText>
              <ThemedText style={styles.levelXp}>
                {level.xpInLevel.toLocaleString()} / {level.xpForNext ? level.xpForNext.toLocaleString() : level.totalXp.toLocaleString()} XP
              </ThemedText>
              <View style={styles.xpTrack}><View style={[styles.xpFill, { width: `${level.progress * 100}%` }]} /></View>
              <ThemedText style={styles.topSkill}>
                {hasSkillData ? `Top skill: ${topSkill} ${Math.round((skillCounts[topSkill] / maxSkillCount) * 100)}` : "Top skill: not tracked yet"}
              </ThemedText>
            </View>
            <Feather name="chevron-right" size={18} color={Colors.dark.muted} />
          </Pressable>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(330).duration(450)} style={styles.recentCard}>
          {Platform.OS === "ios" ? <BlurView intensity={16} tint="dark" style={StyleSheet.absoluteFill} /> : null}
          <View style={styles.recentHeader}>
            <ThemedText style={styles.cardTitle}>Recent sessions</ThemedText>
            <Pressable onPress={openTimeline} hitSlop={8} testID="home-see-all">
              <ThemedText style={styles.seeAll}>See all <Feather name="arrow-right" size={12} color={Colors.dark.primary} /></ThemedText>
            </Pressable>
          </View>
          {sortedEntries.slice(0, 2).length ? sortedEntries.slice(0, 2).map((entry, index) => (
            <EntryRow key={entry.id} entry={entry} number={entries.length - index} onPress={() => openEntry(entry.id)} />
          )) : (
            <View style={styles.emptyRecent}>
              <View style={styles.emptyIcon}><Feather name="book-open" size={18} color={Colors.dark.primary} /></View>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.emptyTitle}>Your first session starts here</ThemedText>
                <ThemedText style={styles.recentMeta}>Log a real training session to build your player record.</ThemedText>
              </View>
              <Pressable onPress={openNewEntry} style={styles.emptyAction}><Feather name="plus" size={18} color={Colors.dark.buttonText} /></Pressable>
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.dark.backgroundRoot },
  content: { paddingHorizontal: 20, gap: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 3 },
  headerText: { flex: 1, marginRight: 10 },
  matchweek: { fontSize: 13, color: Colors.dark.muted, fontFamily: "Manrope_600SemiBold" },
  greeting: { color: Colors.dark.text, fontSize: 28, lineHeight: 35, fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.8, marginTop: 2 },
  streakPill: { height: 40, minWidth: 66, paddingHorizontal: 12, borderRadius: 22, backgroundColor: "rgba(255,200,61,0.14)", borderWidth: 1, borderColor: "rgba(255,200,61,0.4)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  streakNumber: { color: Colors.dark.primary, fontFamily: "Manrope_800ExtraBold", fontSize: 16 },
  kickoffCard: { minHeight: 168, borderRadius: 26, padding: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", overflow: "hidden", flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.04)", shadowColor: "#000000", shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 7 },
  kickoffText: { flex: 1, zIndex: 2, paddingRight: 4 },
  kickoffLabel: { color: Colors.dark.primary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5, fontFamily: "Manrope_700Bold" },
  kickoffTitle: { color: Colors.dark.text, fontSize: 19, fontFamily: "Manrope_800ExtraBold", lineHeight: 24, marginTop: 6, maxWidth: 205 },
  lowestSkill: { fontSize: 12, color: Colors.dark.textSecondary, marginTop: 4, fontFamily: "Manrope_400Regular" },
  kickoffButton: { height: 44, minWidth: 120, alignSelf: "flex-start", paddingHorizontal: 16, backgroundColor: Colors.dark.primary, borderRadius: 24, marginTop: 13, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
  kickoffButtonText: { color: Colors.dark.buttonText, fontSize: 14, fontFamily: "Manrope_800ExtraBold" },
  doneText: { color: Colors.dark.muted, fontSize: 11, fontFamily: "Manrope_600SemiBold", marginTop: 12 },
  kickoffRing: { zIndex: 2, marginLeft: 2 },
  ringWrap: { width: 92, height: 92, alignItems: "center", justifyContent: "center" },
  ringCopy: { position: "absolute", alignItems: "center" },
  ringValue: { color: Colors.dark.text, fontSize: 23, fontFamily: "Manrope_300Light", letterSpacing: -1.2, lineHeight: 26 },
  ringLabel: { color: Colors.dark.muted, fontSize: 9, fontFamily: "Manrope_600SemiBold", marginTop: 1 },
  pitchHalfLine: { position: "absolute", width: 1, height: "120%", left: "65%", top: "-10%", backgroundColor: Colors.dark.pitchLine },
  pitchBox: { position: "absolute", left: -2, top: "28%", width: 25, height: "44%", borderWidth: 1, borderColor: Colors.dark.pitchLine, borderLeftWidth: 0 },
  weekSection: { paddingTop: 1, paddingBottom: 1 },
  sectionLabel: { color: Colors.dark.muted, fontSize: 12, fontWeight: "700", letterSpacing: 1.5, textTransform: "uppercase", fontFamily: "Manrope_700Bold" },
  weekMetric: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: -1 },
  weekNumber: { color: Colors.dark.text, fontSize: 76, lineHeight: 82, letterSpacing: -5, fontFamily: "Manrope_200ExtraLight" },
  weekDelta: { alignItems: "flex-end", paddingRight: 5 },
  deltaValue: { color: Colors.dark.primary, fontSize: 22, fontFamily: "Manrope_700Bold" },
  deltaNegative: { color: Colors.dark.muted },
  deltaLabel: { fontSize: 10, color: Colors.dark.muted, fontFamily: "Manrope_600SemiBold", marginTop: 1 },
  glassCard: { backgroundColor: Colors.dark.backgroundDefault, borderColor: Colors.dark.border, borderWidth: 1, borderRadius: 24, padding: 16, overflow: "hidden" },
  formHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  cardTitle: { color: Colors.dark.text, fontSize: 17, fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.3 },
  formStreak: { color: Colors.dark.primary, fontSize: 12, fontFamily: "Manrope_700Bold" },
  formDays: { flexDirection: "row", justifyContent: "space-between" },
  formDay: { alignItems: "center", gap: 7 },
  formCircle: { width: 31, height: 31, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  formCircleTrained: { backgroundColor: Colors.dark.primary, shadowColor: Colors.dark.primary, shadowOpacity: 0.36, shadowRadius: 8, elevation: 3 },
  formCircleRest: { borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.3)" },
  dayLabel: { color: Colors.dark.muted, fontSize: 10, fontFamily: "Manrope_600SemiBold" },
  levelCard: { minHeight: 111, paddingHorizontal: 15, paddingVertical: 14, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,200,61,0.3)", backgroundColor: "rgba(255,200,61,0.06)", flexDirection: "row", alignItems: "center", gap: 12 },
  shield: { width: 62, height: 68, alignItems: "center", justifyContent: "center" },
  ovrCopy: { position: "absolute", alignItems: "center", top: 16 },
  ovrNumber: { fontSize: 22, lineHeight: 25, fontFamily: "Manrope_800ExtraBold", color: Colors.dark.primary },
  ovrLabel: { fontSize: 8, color: Colors.dark.primary, fontFamily: "Manrope_700Bold", letterSpacing: 1 },
  levelInfo: { flex: 1 },
  levelName: { color: Colors.dark.text, fontSize: 16, fontFamily: "Manrope_800ExtraBold" },
  levelXp: { color: Colors.dark.textSecondary, fontSize: 11, fontFamily: "Manrope_600SemiBold", marginTop: 2 },
  xpTrack: { height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.14)", overflow: "hidden", marginTop: 8, marginBottom: 7 },
  xpFill: { height: "100%", borderRadius: 2, backgroundColor: Colors.dark.primary },
  topSkill: { color: Colors.dark.muted, fontSize: 10, fontFamily: "Manrope_600SemiBold" },
  recentCard: { backgroundColor: Colors.dark.backgroundDefault, borderColor: Colors.dark.border, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, paddingTop: 15, paddingBottom: 4, marginBottom: 6, overflow: "hidden" },
  recentHeader: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 7 },
  seeAll: { color: Colors.dark.primary, fontSize: 11, fontFamily: "Manrope_700Bold" },
  recentRow: { minHeight: 62, flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)", gap: 12 },
  entryNumber: { width: 29, color: Colors.dark.primary, fontSize: 21, fontFamily: "Manrope_800ExtraBold", textAlign: "center" },
  recentInfo: { flex: 1 },
  recentTitle: { color: Colors.dark.text, fontSize: 13, fontFamily: "Manrope_700Bold" },
  recentMeta: { color: Colors.dark.muted, fontSize: 10, fontFamily: "Manrope_600SemiBold", marginTop: 3 },
  duration: { color: Colors.dark.text, fontSize: 17, fontFamily: "Manrope_300Light" },
  emptyRecent: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)", minHeight: 76, flexDirection: "row", alignItems: "center", gap: 11 },
  emptyIcon: { width: 36, height: 36, borderRadius: 13, backgroundColor: "rgba(255,200,61,0.12)", alignItems: "center", justifyContent: "center" },
  emptyTitle: { color: Colors.dark.text, fontSize: 12, fontFamily: "Manrope_700Bold", marginBottom: 3 },
  emptyAction: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.dark.primary, alignItems: "center", justifyContent: "center" },
  errorPanel: { minHeight: 48, padding: 12, borderRadius: 14, borderColor: Colors.dark.border, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  errorCopy: { color: Colors.dark.textSecondary, flex: 1, fontSize: 12, fontFamily: "Manrope_600SemiBold" },
  loadingScreen: { flex: 1, backgroundColor: Colors.dark.backgroundRoot, paddingHorizontal: 20, gap: 18 },
  skeletonHeading: { height: 52, width: "78%", borderRadius: 16, backgroundColor: "rgba(255,255,255,0.08)" },
  skeletonCard: { height: 165, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.07)" },
  skeletonMetric: { height: 78, width: "65%", borderRadius: 14, backgroundColor: "rgba(255,255,255,0.07)" },
});
