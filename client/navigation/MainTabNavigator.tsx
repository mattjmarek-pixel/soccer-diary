import React from "react";
import { View, StyleSheet, Pressable, Platform } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, NavigationProp } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import TimelineStackNavigator from "@/navigation/TimelineStackNavigator";
import StatsStackNavigator from "@/navigation/StatsStackNavigator";
import AchievementsStackNavigator from "@/navigation/AchievementsStackNavigator";
import SocialStackNavigator from "@/navigation/SocialStackNavigator";
import ProfileStackNavigator from "@/navigation/ProfileStackNavigator";
import HomeStackNavigator from "@/navigation/HomeStackNavigator";
import PlayerCardScreen from "@/screens/PlayerCardScreen";
import { Colors, Spacing } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

export type MainTabParamList = {
  HomeTab: undefined;
  TimelineTab: undefined;
  StatsTab: undefined;
  CardTab: undefined;
  ProfileTab: undefined;
  SocialTab: undefined;
  AchievementsTab: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function FloatingActionButton() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate("NewEntry");
  };

  const handlePressIn = () => {
    scale.value = withSpring(0.9, { damping: 15, stiffness: 150 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  const tabBarHeight = 66;
  const bottomInset = Math.max(insets.bottom, Platform.OS === "web" ? 34 : 8);
  const bottomOffset = tabBarHeight + bottomInset + Spacing.md;

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.fab,
        animatedStyle,
        { bottom: bottomOffset },
      ]}
      testID="button-new-entry"
    >
      <Feather name="plus" size={28} color={Colors.dark.buttonText} />
    </AnimatedPressable>
  );
}

export default function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.container}>
      <Tab.Navigator
        initialRouteName="HomeTab"
        screenOptions={{
          sceneStyle: { backgroundColor: Colors.dark.backgroundRoot },
          tabBarActiveTintColor: Colors.dark.text,
          tabBarInactiveTintColor: Colors.dark.tabIconDefault,
          tabBarStyle: {
            position: "absolute",
            left: 18,
            right: 18,
            bottom: Math.max(insets.bottom, Platform.OS === "web" ? 34 : 8) + 8,
            height: 66,
            borderRadius: 33,
            backgroundColor: Platform.select({
              ios: "rgba(8,16,51,0.72)",
              android: "rgba(8,16,51,0.94)",
              default: "rgba(8,16,51,0.88)",
            }),
            borderTopWidth: 1,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.14)",
            elevation: 0,
            paddingBottom: 0,
            paddingTop: 5,
          },
          tabBarBackground: () =>
            Platform.OS === "ios" ? (
              <BlurView
                intensity={100}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
            ) : null,
          headerShown: false,
          tabBarShowLabel: true,
          tabBarLabelStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 10, marginTop: -2 },
          tabBarItemStyle: { paddingVertical: 3 },
        }}
      >
        <Tab.Screen
          name="HomeTab"
          component={HomeStackNavigator}
          options={{
            title: "Home",
            tabBarIcon: ({ color, size, focused }) => (
              <View style={focused ? styles.activeIcon : undefined}>
                <Feather name="home" size={size - 2} color={focused ? Colors.dark.primary : color} />
              </View>
            ),
          }}
        />
        <Tab.Screen
          name="TimelineTab"
          component={TimelineStackNavigator}
          options={{
            title: "Timeline",
            tabBarIcon: ({ color, size, focused }) => (
              <View style={focused ? styles.activeIcon : undefined}>
                <Feather name="clock" size={size - 2} color={focused ? Colors.dark.primary : color} />
              </View>
            ),
          }}
        />
        <Tab.Screen
          name="StatsTab"
          component={StatsStackNavigator}
          options={{
            title: "Stats",
            tabBarIcon: ({ color, size, focused }) => (
              <View style={focused ? styles.activeIcon : undefined}>
                <Feather name="bar-chart-2" size={size - 2} color={focused ? Colors.dark.primary : color} />
              </View>
            ),
          }}
        />
        <Tab.Screen
          name="CardTab"
          component={PlayerCardScreen}
          options={{
            title: "Card",
            tabBarIcon: ({ color, size, focused }) => (
              <View style={focused ? styles.activeIcon : undefined}>
                <Feather name="credit-card" size={size - 2} color={focused ? Colors.dark.primary : color} />
              </View>
            ),
          }}
        />
        <Tab.Screen
          name="ProfileTab"
          component={ProfileStackNavigator}
          options={{
            title: "Profile",
            tabBarIcon: ({ color, size, focused }) => (
              <View style={focused ? styles.activeIcon : undefined}>
                <Feather name="user" size={size - 2} color={focused ? Colors.dark.primary : color} />
              </View>
            ),
          }}
        />
        <Tab.Screen
          name="SocialTab"
          component={SocialStackNavigator}
          options={{
            title: "Social",
            tabBarButton: () => null,
          }}
        />
        <Tab.Screen
          name="AchievementsTab"
          component={AchievementsStackNavigator}
          options={{
            title: "Badges",
            tabBarButton: () => null,
          }}
        />
      </Tab.Navigator>
      <FloatingActionButton />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fab: {
    position: "absolute",
    right: Spacing["2xl"],
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.dark.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  activeIcon: {
    width: 34,
    height: 30,
    borderRadius: 16,
    backgroundColor: "rgba(255,200,61,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },
});
