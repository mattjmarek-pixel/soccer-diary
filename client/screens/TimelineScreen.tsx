import React, { useCallback, useMemo } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation, NavigationProp } from "@react-navigation/native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";

import { DiaryEntryCard } from "@/components/DiaryEntryCard";
import { TrainTodayCard } from "@/components/TrainTodayCard";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius } from "@/constants/theme";
import { useDiary, DiaryEntry, DiaryStats } from "@/contexts/DiaryContext";
import { useXP } from "@/contexts/XPContext";
import { parseDateKey, toDateKey } from "@/lib/dates";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

const formatMinutes = (minutes: number): string => {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

const XP_RING_SIZE = 44;
const XP_RING_STROKE = 4;
const XP_RING_R = (XP_RING_SIZE - XP_RING_STROKE) / 2;
const XP_RING_CIRCUMFERENCE = 2 * Math.PI * XP_RING_R;

function XpRing({ progress, color }: { progress: number; color: string }) {
  const dashOffset = XP_RING_CIRCUMFERENCE * (1 - Math.min(progress, 1));
  return (
    <Svg width={XP_RING_SIZE} height={XP_RING_SIZE}>
      <Circle
        cx={XP_RING_SIZE / 2}
        cy={XP_RING_SIZE / 2}
        r={XP_RING_R}
        stroke={color + "33"}
        strokeWidth={XP_RING_STROKE}
        fill="none"
      />
      <Circle
        cx={XP_RING_SIZE / 2}
        cy={XP_RING_SIZE / 2}
        r={XP_RING_R}
        stroke={color}
        strokeWidth={XP_RING_STROKE}
        fill="none"
        strokeDasharray={XP_RING_CIRCUMFERENCE}
        strokeDashoffset={dashOffset}
        strokeLinecap="round"
        transform={`rotate(-90, ${XP_RING_SIZE / 2}, ${XP_RING_SIZE / 2})`}
      />
    </Svg>
  );
}

function WeeklyBanner({ entries, stats }: { entries: DiaryEntry[]; stats: DiaryStats }) {
  const { getLevelInfo } = useXP();
  const levelInfo = getLevelInfo();

  const weeklyData = useMemo(() => {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfWeekKey = toDateKey(startOfWeek);

    const thisWeekEntries = entries.filter((e) => {
      return toDateKey(parseDateKey(e.date)) >= startOfWeekKey;
    });

    const weeklyMinutes = thisWeekEntries.reduce((sum, e) => sum + e.duration, 0);
    return { sessions: thisWeekEntries.length, minutes: weeklyMinutes };
  }, [entries]);

  return (
    <Animated.View entering={FadeIn.delay(100)} style={styles.bannerCard}>
      <View style={styles.bannerRow}>
        <View style={styles.bannerItem}>
          <View style={[styles.bannerIconWrap, { backgroundColor: Colors.dark.primary + "20" }]}>
            <Feather name="zap" size={16} color={Colors.dark.primary} />
          </View>
          <ThemedText style={[styles.bannerValue, { color: Colors.dark.primary }]}>
            {stats.currentStreak}
          </ThemedText>
          <ThemedText style={styles.bannerLabel}>Day Streak</ThemedText>
        </View>

        <View style={styles.bannerDivider} />

        <View style={styles.bannerItem}>
          <View style={[styles.bannerIconWrap, { backgroundColor: Colors.dark.accent + "20" }]}>
            <Feather name="calendar" size={16} color={Colors.dark.accent} />
          </View>
          <ThemedText style={[styles.bannerValue, { color: Colors.dark.accent }]}>
            {weeklyData.sessions}
          </ThemedText>
          <ThemedText style={styles.bannerLabel}>This Week</ThemedText>
        </View>

        <View style={styles.bannerDivider} />

        <View style={styles.bannerItem}>
          <View style={[styles.bannerIconWrap, { backgroundColor: Colors.dark.primary + "20" }]}>
            <Feather name="clock" size={16} color={Colors.dark.primary} />
          </View>
          <ThemedText style={[styles.bannerValue, { color: Colors.dark.primary }]}>
            {formatMinutes(weeklyData.minutes)}
          </ThemedText>
          <ThemedText style={styles.bannerLabel}>Weekly Time</ThemedText>
        </View>
      </View>

      <View style={styles.xpRow}>
        <XpRing progress={levelInfo.progress} color={levelInfo.current.color} />
        <View style={styles.xpTextWrap}>
          <ThemedText style={[styles.xpLevelName, { color: levelInfo.current.color }]}>
            {levelInfo.current.name}
          </ThemedText>
          <ThemedText style={styles.xpSubtext}>
            {levelInfo.next
              ? `${levelInfo.totalXp.toLocaleString()} / ${levelInfo.next.minXp.toLocaleString()} XP`
              : `${levelInfo.totalXp.toLocaleString()} XP · Max level`}
          </ThemedText>
        </View>
      </View>
    </Animated.View>
  );
}

export default function TimelineScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { entries, isLoading, isError, refreshEntries, stats } = useDiary();
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refreshEntries();
    setIsRefreshing(false);
  }, [refreshEntries]);

  const handleEntryPress = (entryId: string) => {
    navigation.navigate("DiaryDetail", { entryId });
  };

  const handleNewEntry = () => {
    navigation.navigate("NewEntry");
  };

  const renderHeader = useCallback(
    () => (
      <View>
        <TrainTodayCard
          hasLoggedToday={stats.hasLoggedToday}
          streakAtRisk={stats.streakAtRisk}
          currentStreak={stats.currentStreak}
          totalEntries={stats.totalEntries}
          onLogSession={handleNewEntry}
        />
        {entries.length > 0 ? <WeeklyBanner entries={entries} stats={stats} /> : null}
      </View>
    ),
    [entries, stats]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: typeof entries[0]; index: number }) => (
      <Animated.View entering={FadeIn.delay(index * 60).duration(400)}>
        <DiaryEntryCard
          date={item.date}
          mood={item.mood}
          duration={item.duration}
          reflection={item.reflection}
          skills={item.skills}
          videoUri={item.videoUri}
          mediaType={item.mediaType}
          onPress={() => handleEntryPress(item.id)}
        />
      </Animated.View>
    ),
    [entries]
  );

  const renderEmpty = useCallback(() => null, []);

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={Colors.dark.primary} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Feather name="wifi-off" size={40} color={Colors.dark.textSecondary} />
        <ThemedText type="body" style={styles.errorText}>
          Could not load your training diary.
        </ThemedText>
        <ThemedText type="small" style={styles.errorSubtext}>
          Pull down to try again.
        </ThemedText>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: tabBarHeight + Spacing["4xl"] + 60,
        },
        entries.length === 0 && styles.emptyContent,
      ]}
      scrollIndicatorInsets={{ bottom: insets.bottom }}
      data={entries}
      renderItem={renderItem}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={renderHeader}
      ListEmptyComponent={renderEmpty}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor={Colors.dark.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  emptyContent: {
    flexGrow: 1,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    color: Colors.dark.text,
    marginTop: Spacing.lg,
    textAlign: "center",
  },
  errorSubtext: {
    color: Colors.dark.textSecondary,
    marginTop: Spacing.xs,
    textAlign: "center",
  },
  bannerCard: {
    backgroundColor: Colors.dark.backgroundDefault,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.primary + "22",
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  bannerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  bannerItem: {
    alignItems: "center",
    flex: 1,
  },
  bannerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xs,
  },
  bannerValue: {
    fontSize: 20,
    fontWeight: "700",
    fontFamily: "Manrope_800ExtraBold",
  },
  bannerLabel: {
    fontSize: 11,
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
  bannerDivider: {
    width: 1,
    height: 48,
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  xpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.backgroundSecondary,
  },
  xpTextWrap: {
    flex: 1,
  },
  xpLevelName: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Manrope_800ExtraBold",
  },
  xpSubtext: {
    fontSize: 12,
    color: Colors.dark.textSecondary,
    marginTop: 2,
  },
});
