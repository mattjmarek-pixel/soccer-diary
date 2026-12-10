import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as AppleAuthentication from "expo-apple-authentication";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { apiRequest, queryClient } from "@/lib/query-client";
import { storeToken, getToken, deleteToken } from "@/services/tokenStorage";

WebBrowser.maybeCompleteAuthSession();

const ONBOARDING_KEY = "@soccer_diary_onboarded";
const USER_CACHE_KEY = "@soccer_diary_user_cache";
const XP_STORAGE_KEY = "@soccer_diary_xp";
const EARNED_BADGES_STORAGE_KEY = "@soccer_diary_earned_badges";
const FRIENDS_STORAGE_KEY = "@soccer_diary_friends";
const COUNTRY_STORAGE_KEY = "@soccer_diary_country";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  age?: number;
  team?: string;
  position?: string;
  preferredFoot?: "Left" | "Right" | "Both";
  avatarUrl?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isOnboarded: boolean;
  signInWithApple: () => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateUser: (updates: Partial<AuthUser>) => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnboarded, setIsOnboarded] = useState(false);

  const clearSession = async (additionalStorageKeys: string[] = []) => {
    queryClient.clear();
    setUser(null);
    await Promise.all([
      deleteToken(),
      AsyncStorage.multiRemove([USER_CACHE_KEY, ...additionalStorageKeys]),
    ]);
  };

  useEffect(() => {
    initAuth();
  }, []);

  const initAuth = async () => {
    try {
      const [token, cachedUser, onboarded] = await Promise.all([
        getToken(),
        AsyncStorage.getItem(USER_CACHE_KEY),
        AsyncStorage.getItem(ONBOARDING_KEY),
      ]);

      setIsOnboarded(onboarded === "true");

      if (!token) {
        setIsLoading(false);
        return;
      }

      if (cachedUser) {
        setUser(JSON.parse(cachedUser));
      }

      try {
        const res = await apiRequest("GET", "/api/auth/me");
        const serverUser = await res.json();
        const authUser = serverToAuthUser(serverUser);
        setUser(authUser);
        await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(authUser));
      } catch (error) {
        if ((error as { status?: number })?.status === 401) {
          await clearSession();
        }
      }
    } catch (error) {
      console.error("Auth init error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  function serverToAuthUser(data: any): AuthUser {
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      age: data.age ?? undefined,
      team: data.team ?? undefined,
      position: data.position ?? undefined,
      preferredFoot: data.preferredFoot ?? data.preferred_foot ?? undefined,
      avatarUrl: data.avatarUrl ?? data.avatar_url ?? undefined,
    };
  }

  async function handleAuthResponse(res: Response) {
    const data = await res.json();
    await storeToken(data.token);
    const authUser = serverToAuthUser(data.user);
    setUser(authUser);
    await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(authUser));
  }

  const signInWithApple = async () => {
    if (Platform.OS !== "ios") {
      throw new Error("Apple Sign-In is only available on iOS");
    }
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    const payload: {
      provider: string;
      idToken: string | null;
      email?: string;
      name?: string;
    } = {
      provider: "apple",
      idToken: credential.identityToken,
    };
    if (credential.email) {
      payload.email = credential.email;
    }
    const name = [
      credential.fullName?.givenName,
      credential.fullName?.familyName,
    ].filter((part): part is string => Boolean(part));
    if (name.length > 0) {
      payload.name = name.join(" ");
    }

    const res = await apiRequest("POST", "/api/auth/session", payload);

    await handleAuthResponse(res);
  };

  const signInWithGoogle = async (idToken: string) => {
    const res = await apiRequest("POST", "/api/auth/session", {
      provider: "google",
      idToken,
    });

    await handleAuthResponse(res);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const res = await apiRequest("POST", "/api/auth/session", {
      provider: "email",
      email,
      password,
    });
    await handleAuthResponse(res);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const res = await apiRequest("POST", "/api/auth/session", {
      provider: "email",
      email,
      password,
      name,
      isSignUp: true,
    });
    await handleAuthResponse(res);
  };

  const signOut = async () => {
    await clearSession();
  };

  const deleteAccount = async () => {
    if (!user) {
      throw new Error("You must be signed in to delete your account.");
    }

    const userId = user.id;
    await apiRequest("DELETE", "/api/auth/me");
    await clearSession([
      `${XP_STORAGE_KEY}_${userId}`,
      EARNED_BADGES_STORAGE_KEY,
      `${EARNED_BADGES_STORAGE_KEY}_${userId}`,
      `${FRIENDS_STORAGE_KEY}_${userId}`,
      `${COUNTRY_STORAGE_KEY}_${userId}`,
    ]);
  };

  const updateUser = async (updates: Partial<AuthUser>) => {
    if (!user) return;

    const res = await apiRequest("PATCH", "/api/auth/me", {
      name: updates.name,
      avatarUrl: updates.avatarUrl,
      team: updates.team,
      position: updates.position,
      preferredFoot: updates.preferredFoot,
      age: updates.age,
    });
    const serverUser = await res.json();
    const authUser = serverToAuthUser(serverUser);
    setUser(authUser);
    await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(authUser));
  };

  const completeOnboarding = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, "true");
    setIsOnboarded(true);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isOnboarded,
        signInWithApple,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signOut,
        deleteAccount,
        updateUser,
        completeOnboarding,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
