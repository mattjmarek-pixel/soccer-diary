import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  Manrope_200ExtraLight,
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";

import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";

import RootStackNavigator from "@/navigation/RootStackNavigator";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider } from "@/contexts/AuthContext";
import { DiaryProvider } from "@/contexts/DiaryContext";
import { PremiumProvider } from "@/contexts/PremiumContext";
import { AchievementProvider } from "@/contexts/AchievementContext";
import { XPProvider } from "@/contexts/XPContext";
import { Colors, Gradients } from "@/constants/theme";

SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.primary,
    background: "transparent",
    card: "transparent",
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Colors.dark.primary,
  },
};

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_200ExtraLight,
    Manrope_300Light,
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <DiaryProvider>
            <PremiumProvider>
              <AchievementProvider>
                <XPProvider>
                  <SafeAreaProvider>
                    <GestureHandlerRootView style={styles.root}>
                      <LinearGradient
                        colors={Gradients.screen}
                        locations={[0, 0.52, 1]}
                        style={styles.root}
                      >
                        <KeyboardProvider>
                          <NavigationContainer theme={navigationTheme}>
                            <RootStackNavigator />
                          </NavigationContainer>
                          <StatusBar style="light" />
                        </KeyboardProvider>
                      </LinearGradient>
                    </GestureHandlerRootView>
                  </SafeAreaProvider>
                </XPProvider>
              </AchievementProvider>
            </PremiumProvider>
          </DiaryProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#081033",
  },
});
