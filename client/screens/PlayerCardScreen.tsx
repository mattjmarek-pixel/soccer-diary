import React, { useMemo, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
  Share,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Polygon } from "react-native-svg";
import Animated, { FadeInDown } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { Colors, Gradients, SkillCategories, SkillColors, SkillCategory, LEVELS } from "@/constants/theme";
import { useDiary } from "@/contexts/DiaryContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useAchievements } from "@/contexts/AchievementContext";
import { ACHIEVEMENTS } from "@/constants/achievements";
import { parseDateKey, toDateKey } from "@/lib/dates";

const MATERIALS: { colors: [string, string, string, string]; ink: string; tag: string }[] = [
  { colors: ["#E9EEF7", "#AFC0DA", "#F4F7FC", "#8FA3C4"], ink: "#0B1434", tag: "ROOKIE CARD" },
  { colors: ["#75839C", "#354563", "#8898B1", "#283650"], ink: "#FFFFFF", tag: "PROSPECT CARD" },
  { colors: ["#F2D987", "#C08D2F", "#F6E4A5", "#B88023"], ink: "#0B1434", tag: "AMATEUR CARD" },
  { colors: ["#A3F3D5", "#47C998", "#B4F4DC", "#31AC7D"], ink: "#0B1434", tag: "SEMI-PRO CARD" },
  { colors: ["#D9C8FF", "#8762D3", "#E7DBFF", "#7446BE"], ink: "#FFFFFF", tag: "PRO CARD" },
  { colors: ["#FFB4AB", "#D54654", "#FF8A82", "#A92741"], ink: "#FFFFFF", tag: "LEGEND CARD" },
];

const SKILL_SHORT: Record<SkillCategory, string> = {
  Dribbling: "DRI",
  Shooting: "SHO",
  Passing: "PAS",
  "First Touch": "CTL",
  Fitness: "FIT",
  Tactics: "DEF",
};
const CARD_SKILL_ORDER: SkillCategory[] = [
  "Shooting",
  "Passing",
  "Dribbling",
  "First Touch",
  "Fitness",
  "Tactics",
];
const BADGE_COLORS = ["#FFC83D", "#5CE0B0", "#91D7FF"];

function getBadgeProgress(
  id: string,
  entriesCount: number,
  totalMinutes: number,
  streak: number,
  entries: ReturnType<typeof useDiary>["entries"],
): [number, number] | null {
  switch (id) {
    case "first-entry": return [Math.min(entriesCount, 1), 1];
    case "week-warrior": return [Math.min(streak, 7), 7];
    case "dedicated-player": return [Math.min(entriesCount, 25), 25];
    case "century": return [Math.min(entriesCount, 100), 100];
    case "marathon-trainer": return [Math.min(totalMinutes, 1000), 1000];
    case "all-rounder": {
      const max = Math.max(0, ...entries.map((entry) => new Set(entry.skills.map((skill) => skill.category)).size));
      return [Math.min(max, SkillCategories.length), SkillCategories.length];
    }
    case "mood-master": return [Math.min(entries.filter((entry) => entry.mood === 5).length, 10), 10];
    case "iron-will": return [Math.min(streak, 30), 30];
    case "10k-minutes": return [Math.min(totalMinutes, 10000), 10000];
    case "video-star": return [Math.min(entries.filter((entry) => entry.videoUri).length, 10), 10];
    default: return null;
  }
}

function longestStreak(dateKeys: string[]) {
  let best = 0;
  let run = 0;
  let previous: Date | null = null;
  for (const key of dateKeys) {
    const date = parseDateKey(key);
    const next = previous ? new Date(previous) : null;
    next?.setDate(next.getDate() + 1);
    if (next && toDateKey(next) === toDateKey(date)) run += 1;
    else run = 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

function SkillStat({ category, rating, color, ink }: { category: SkillCategory; rating: number; color: string; ink: string }) {
  return (
    <View style={styles.skillStat}>
      <ThemedText style={[styles.skillRating, { color: ink }]}>{rating}</ThemedText>
      <View style={[styles.skillDot, { backgroundColor: color }]} />
      <ThemedText style={[styles.skillAbbr, { color: ink }]}>{SKILL_SHORT[category]}</ThemedText>
    </View>
  );
}

function HexBadge({ icon, title, earned, color, progress }: {
  icon: string;
  title: string;
  earned: boolean;
  color: string;
  progress: [number, number] | null;
}) {
  const stroke = earned ? color : "rgba(255,255,255,0.25)";
  return (
    <View style={styles.badgeItem}>
      <View style={styles.hexWrap}>
        <Svg width={44} height={48} viewBox="0 0 44 48">
          <Polygon points="22,1 42,12 42,36 22,47 2,36 2,12" fill={earned ? `${color}35` : "rgba(255,255,255,0.025)"} stroke={stroke} strokeWidth={1.4} />
        </Svg>
        <Feather name={earned ? icon as keyof typeof Feather.glyphMap : "lock"} size={16} color={earned ? color : Colors.dark.muted} />
      </View>
      <ThemedText numberOfLines={1} style={[styles.badgeTitle, !earned && styles.lockedBadgeText]}>{title}</ThemedText>
      {!earned && progress ? (
        <ThemedText style={styles.badgeProgress}>{progress[0]}/{progress[1]}</ThemedText>
      ) : null}
    </View>
  );
}

export default function PlayerCardScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { entries, stats, totalXp, getLevelInfo, isLoading, isError, refreshEntries } = useDiary();
  const { user } = useAuth();
  const { isPremium } = usePremium();
  const { earnedIds } = useAchievements();
  const cardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const levelInfo = getLevelInfo();
  const navState = navigation.getState?.();
  const isModal = navState?.routes?.[navState.index]?.name === "PlayerCardModal";
  const levelIdx = levelInfo.currentIdx;
  const material = MATERIALS[levelIdx] ?? MATERIALS[0];
  const cardInk = material.ink;
  const photoText = Colors.dark.buttonText;

  const skillRatings = useMemo(() => {
    const counts = Object.fromEntries(SkillCategories.map((category) => [category, 0])) as Record<SkillCategory, number>;
    entries.forEach((entry) => entry.skills.forEach(({ category }) => { counts[category] += 1; }));
    return CARD_SKILL_ORDER.map((category) => ({
      category,
      rating: entries.length ? Math.round((counts[category] / entries.length) * 100) : 0,
    }));
  }, [entries]);
  const overall = skillRatings.length ? Math.round(skillRatings.reduce((sum, skill) => sum + skill.rating, 0) / skillRatings.length) : 0;
  const bestSession = Math.max(0, ...entries.map((entry) => entry.duration));
  const uniqueDateKeys = [...new Set(entries.map((entry) => toDateKey(parseDateKey(entry.date))))].sort();
  const bestStreak = longestStreak(uniqueDateKeys);
  const levelProgress = levelInfo.next ? levelInfo.xpInLevel / (levelInfo.xpForNext || 1) : 1;
  const xpToNextCard = levelInfo.next ? Math.max(0, levelInfo.next.minXp - totalXp) : 0;
  const playerName = user?.name?.trim() || "Player";
  const nameParts = playerName.split(/\s+/);
  const cardName = `${nameParts[0]}${nameParts.length > 1 ? ` ${nameParts[nameParts.length - 1].charAt(0)}.` : ""}`.toUpperCase();
  const position = (user?.position || "Player").toUpperCase();
  const positionAbbr = position.includes("MID") ? "MID" : position.includes("FOR") || position.includes("STR") ? "FWD" : position.includes("DEF") ? "DEF" : position.includes("GOAL") ? "GK" : position.slice(0, 3);
  const earnedCount = ACHIEVEMENTS.filter((achievement) => earnedIds.has(achievement.id)).length;
  const bests = [
    { value: `${bestSession}'`, label: "LONGEST SESSION" },
    { value: `${bestStreak}`, label: "BEST STREAK" },
    { value: `${entries.length}`, label: "SESSIONS" },
  ];

  const handleShare = async () => {
    try {
      setSharing(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (await Sharing.isAvailableAsync()) {
        const uri = await captureRef(cardRef, { format: "png", quality: 1 });
        await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share your player card", UTI: "public.png" });
      } else {
        await Share.share({ message: `${cardName} · ${overall} OVR · ${levelInfo.current.name} · Soccer Diary` });
      }
    } catch (error) {
      Alert.alert("Unable to share", "Your player card could not be shared right now.");
    } finally {
      setSharing(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <LinearGradient colors={Gradients.screen} locations={[0, 0.52, 1]} style={StyleSheet.absoluteFill} />
          <View style={[styles.content, { paddingTop: Platform.OS === "web" ? 67 : insets.top + 18 }]}>
          <View style={styles.skeletonTitle} />
          <View style={styles.skeletonTrack} />
          <View style={styles.skeletonCard} />
          <View style={styles.skeletonAction} />
        </View>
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
            paddingTop: Platform.OS === "web" ? 67 : insets.top + 12,
            paddingBottom: Math.max(insets.bottom, Platform.OS === "web" ? 34 : 12) + 100,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(350)} style={styles.titleRow}>
          <View>
            <ThemedText style={styles.pageTitle}>Your card</ThemedText>
            <ThemedText style={styles.pageEyebrow}>A record of your work</ThemedText>
          </View>
          <View style={styles.titleActions}>
            <View style={styles.levelCountPill}>
              <ThemedText style={styles.levelCountText}>Level {levelIdx + 1} of 6</ThemedText>
            </View>
            {isModal ? (
              <Pressable onPress={() => navigation.goBack()} style={styles.closeButton} testID="player-card-close">
                <Feather name="x" size={18} color={Colors.dark.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </Animated.View>

        <View style={styles.levelTrack}>
          {LEVELS.map((level, index) => {
            const fill = index < levelIdx ? 1 : index === levelIdx ? levelProgress : 0;
            return (
              <View key={level.name} style={styles.trackSegment}>
                <View style={styles.trackBg}>
                  <View style={[styles.trackFill, { width: `${fill * 100}%`, backgroundColor: index <= levelIdx ? level.color : "rgba(255,255,255,0.12)" }]} />
                </View>
              </View>
            );
          })}
        </View>
        <View style={styles.trackCaption}>
          <ThemedText style={styles.trackEndpoint}>ROOKIE</ThemedText>
          <ThemedText style={styles.trackMiddle}>{levelInfo.next ? `${xpToNextCard.toLocaleString()} XP to your next card` : "All cards collected"}</ThemedText>
          <ThemedText style={styles.trackEndpoint}>LEGEND</ThemedText>
        </View>
        {isError ? (
          <Pressable onPress={refreshEntries} style={styles.errorNote} testID="player-card-retry">
            <Feather name="refresh-cw" size={13} color={Colors.dark.primary} />
            <ThemedText style={styles.errorText}>Player data unavailable · tap to retry</ThemedText>
          </Pressable>
        ) : null}

        <Animated.View entering={FadeInDown.delay(80).duration(420)} style={styles.cardOuter}>
          <View ref={cardRef} collapsable={false} style={styles.playerCard}>
                <LinearGradient colors={material.colors} locations={[0, 0.34, 0.61, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={[styles.cardShineOne, { opacity: 0.42 + levelIdx * 0.1 }]} />
            <View style={[styles.cardShineTwo, { opacity: 0.36 + levelIdx * 0.11 }]} />
            <View style={[styles.cardShineThree, { opacity: 0.32 + levelIdx * 0.1 }]} />
            <View style={styles.cardTop}>
              <View>
                <ThemedText style={[styles.cardOverall, { color: cardInk }]}>{overall}</ThemedText>
                <ThemedText style={[styles.cardPosition, { color: cardInk }]}>{positionAbbr}</ThemedText>
              </View>
              <View style={styles.cardTag}>
                <ThemedText style={[styles.cardTagText, { color: cardInk }]}>{material.tag}</ThemedText>
                {isPremium ? <ThemedText style={[styles.cardPro, { color: cardInk, borderColor: `${cardInk}70` }]}>PRO</ThemedText> : null}
              </View>
            </View>
            <View style={styles.photoSlot}>
              {user?.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.playerPhoto} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Feather name="user" size={39} color={`${photoText}88`} />
                  <View style={styles.photoLine} />
                </View>
              )}
            </View>
            <View style={styles.cardNameLine}>
              <ThemedText numberOfLines={1} style={[styles.cardName, { color: cardInk }]}>{cardName}</ThemedText>
              <ThemedText style={[styles.cardLevel, { color: cardInk }]}>{levelInfo.current.name.toUpperCase()}</ThemedText>
            </View>
            <View style={styles.cardStats}>
              {skillRatings.map(({ category, rating }) => (
                <SkillStat key={category} category={category} rating={rating} color={SkillColors[category]} ink={cardInk} />
              ))}
            </View>
            <View style={styles.cardWordmark}>
              <Feather name="activity" size={11} color={cardInk} />
              <ThemedText style={[styles.wordmarkText, { color: cardInk }]}>SOCCER DIARY</ThemedText>
              <ThemedText style={[styles.serialText, { color: cardInk }]}>SD · {String(entries.length).padStart(3, "0")}</ThemedText>
            </View>
          </View>
        </Animated.View>

        <Pressable onPress={handleShare} disabled={sharing} style={({ pressed }) => [styles.shareButton, pressed && styles.sharePressed]} testID="button-share-player-card">
          {sharing ? <ActivityIndicator color={Colors.dark.buttonText} /> : (
            <>
              <Feather name="share-2" size={17} color={Colors.dark.buttonText} />
              <ThemedText style={styles.shareText}>Share player card</ThemedText>
            </>
          )}
        </Pressable>

        <Animated.View entering={FadeInDown.delay(160).duration(420)}>
          <ThemedText style={styles.sectionLabel}>Personal bests</ThemedText>
          <View style={styles.bestsRow}>
            {bests.map((best) => (
              <View key={best.label} style={styles.bestTile}>
                <ThemedText style={styles.bestValue}>{best.value}</ThemedText>
                <ThemedText style={styles.bestLabel}>{best.label}</ThemedText>
              </View>
            ))}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(220).duration(420)} style={styles.badgesSection}>
          <View style={styles.badgesHeader}>
            <ThemedText style={styles.sectionLabel}>Badges · {earnedCount} of {ACHIEVEMENTS.length}</ThemedText>
            <Pressable
              onPress={() => {
                if (isModal) navigation.navigate("Main", { screen: "AchievementsTab" });
                else navigation.navigate("AchievementsTab");
              }}
              style={styles.badgeNavButton}
              testID="player-card-see-badges"
            >
              <Feather name="arrow-up-right" size={16} color={Colors.dark.primary} />
            </Pressable>
          </View>
          <View style={styles.badgesGrid}>
            {ACHIEVEMENTS.map((achievement, index) => {
              const earned = earnedIds.has(achievement.id);
              const progress = getBadgeProgress(achievement.id, entries.length, stats.totalMinutes, stats.currentStreak, entries);
              const badgeColor = BADGE_COLORS[index % BADGE_COLORS.length];
              return (
                <HexBadge
                  key={achievement.id}
                  icon={achievement.icon}
                  title={achievement.title}
                  earned={earned}
                  color={badgeColor}
                  progress={progress}
                />
              );
            })}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.dark.backgroundRoot },
  content: { paddingHorizontal: 20 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 17 },
  titleActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  closeButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, borderColor: Colors.dark.border, borderWidth: 1, backgroundColor: "rgba(255,255,255,0.055)" },
  pageTitle: { color: Colors.dark.text, fontSize: 28, lineHeight: 34, fontFamily: "Manrope_800ExtraBold", letterSpacing: -0.7 },
  pageEyebrow: { color: Colors.dark.muted, fontSize: 11, fontFamily: "Manrope_600SemiBold", marginTop: 2 },
  levelCountPill: { paddingHorizontal: 11, height: 32, borderRadius: 18, borderWidth: 1, borderColor: Colors.dark.border, backgroundColor: "rgba(255,255,255,0.055)", justifyContent: "center" },
  levelCountText: { color: Colors.dark.textSecondary, fontSize: 10, fontFamily: "Manrope_700Bold" },
  levelTrack: { flexDirection: "row", gap: 5 },
  trackSegment: { flex: 1 },
  trackBg: { height: 5, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 4, overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 4 },
  trackCaption: { marginTop: 7, marginBottom: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  trackEndpoint: { color: Colors.dark.muted, fontSize: 8, letterSpacing: 1, fontFamily: "Manrope_700Bold" },
  trackMiddle: { color: Colors.dark.textSecondary, fontSize: 9, fontFamily: "Manrope_600SemiBold" },
  cardOuter: { alignItems: "center" },
  playerCard: { width: 250, height: 330, borderRadius: 22, padding: 15, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.38)", shadowColor: "#000000", shadowOpacity: 0.45, shadowRadius: 22, shadowOffset: { width: 0, height: 15 }, elevation: 12 },
  cardShineOne: { position: "absolute", width: 370, height: 30, left: -87, top: 65, backgroundColor: "rgba(255,255,255,0.18)", transform: [{ rotate: "-39deg" }] },
  cardShineTwo: { position: "absolute", width: 330, height: 10, left: 25, top: 160, backgroundColor: "rgba(255,255,255,0.14)", transform: [{ rotate: "-39deg" }] },
  cardShineThree: { position: "absolute", width: 310, height: 7, left: -80, top: 245, backgroundColor: "rgba(255,255,255,0.12)", transform: [{ rotate: "-39deg" }] },
  cardTop: { flexDirection: "row", justifyContent: "space-between", zIndex: 2, height: 70 },
  cardOverall: { fontSize: 56, lineHeight: 55, fontFamily: "Manrope_800ExtraBold", letterSpacing: -3 },
  cardPosition: { fontSize: 11, fontFamily: "Manrope_800ExtraBold", letterSpacing: 1.5, marginTop: 1 },
  cardTag: { alignItems: "flex-end", paddingTop: 4 },
  cardTagText: { color: "#0B1434", fontSize: 7, letterSpacing: 1.1, fontFamily: "Manrope_800ExtraBold" },
  cardPro: { color: "#0B1434", fontSize: 8, fontFamily: "Manrope_800ExtraBold", marginTop: 5, borderWidth: 1, borderColor: "rgba(11,20,52,0.45)", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 9 },
  photoSlot: { height: 117, marginTop: 2, alignItems: "center", justifyContent: "center", zIndex: 1 },
  playerPhoto: { width: 96, height: 104, borderRadius: 13, borderWidth: 2, borderColor: "rgba(255,255,255,0.65)" },
  photoPlaceholder: { width: 96, height: 104, borderRadius: 13, backgroundColor: "rgba(11,20,52,0.12)", borderWidth: 1, borderColor: "rgba(11,20,52,0.2)", alignItems: "center", justifyContent: "center" },
  photoLine: { position: "absolute", height: 1, width: 75, bottom: 12, backgroundColor: "rgba(11,20,52,0.2)" },
  cardNameLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4, zIndex: 1 },
  cardName: { fontSize: 14, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.6, flex: 1 },
  cardLevel: { fontSize: 8, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.8, marginLeft: 6 },
  cardStats: { flexDirection: "row", flexWrap: "wrap", marginTop: 10, zIndex: 1 },
  skillStat: { width: "33.333%", height: 33, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  skillRating: { fontSize: 15, fontFamily: "Manrope_800ExtraBold", minWidth: 19, textAlign: "right" },
  skillDot: { width: 4, height: 4, borderRadius: 2 },
  skillAbbr: { fontSize: 8, fontFamily: "Manrope_800ExtraBold", letterSpacing: 0.6 },
  cardWordmark: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: "auto", zIndex: 1 },
  wordmarkText: { fontSize: 7, letterSpacing: 1.2, fontFamily: "Manrope_800ExtraBold", flex: 1 },
  serialText: { fontSize: 7, fontFamily: "Manrope_700Bold" },
  shareButton: { height: 48, borderRadius: 24, marginTop: 16, marginBottom: 24, backgroundColor: Colors.dark.primary, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
  sharePressed: { opacity: 0.82 },
  shareText: { color: Colors.dark.buttonText, fontSize: 13, fontFamily: "Manrope_800ExtraBold" },
  sectionLabel: { color: Colors.dark.muted, fontSize: 12, letterSpacing: 1.5, textTransform: "uppercase", fontFamily: "Manrope_700Bold" },
  bestsRow: { flexDirection: "row", gap: 9, marginTop: 11, marginBottom: 24 },
  bestTile: { flex: 1, minHeight: 75, borderRadius: 17, paddingHorizontal: 10, paddingVertical: 12, backgroundColor: Colors.dark.backgroundDefault, borderWidth: 1, borderColor: Colors.dark.border, justifyContent: "center" },
  bestValue: { color: Colors.dark.text, fontSize: 24, fontFamily: "Manrope_300Light", letterSpacing: -1 },
  bestLabel: { color: Colors.dark.muted, fontSize: 7, fontFamily: "Manrope_700Bold", letterSpacing: 0.7, marginTop: 3 },
  badgesSection: { marginBottom: 6 },
  badgesHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  badgeNavButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  badgesGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -3 },
  badgeItem: { width: "20%", minHeight: 78, paddingHorizontal: 2, alignItems: "center", marginBottom: 8 },
  hexWrap: { width: 44, height: 48, alignItems: "center", justifyContent: "center" },
  badgeTitle: { width: "100%", textAlign: "center", color: Colors.dark.textSecondary, fontSize: 7, fontFamily: "Manrope_700Bold", marginTop: 3 },
  lockedBadgeText: { color: Colors.dark.muted },
  badgeProgress: { color: Colors.dark.muted, fontSize: 7, fontFamily: "Manrope_600SemiBold", marginTop: 1 },
  skeletonTitle: { height: 42, width: "70%", borderRadius: 14, backgroundColor: "rgba(255,255,255,0.08)", marginBottom: 18 },
  skeletonTrack: { height: 6, width: "100%", borderRadius: 4, backgroundColor: "rgba(255,255,255,0.08)", marginBottom: 28 },
  skeletonCard: { height: 330, width: 250, alignSelf: "center", borderRadius: 22, backgroundColor: "rgba(255,255,255,0.09)" },
  skeletonAction: { height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.08)", marginTop: 18 },
  errorNote: { height: 34, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  errorText: { color: Colors.dark.muted, fontSize: 10, fontFamily: "Manrope_600SemiBold" },
});
