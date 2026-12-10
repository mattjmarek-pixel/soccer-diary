import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { SkillCategory, getLevelInfo } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/query-client";

export interface DiaryEntry {
  id: string;
  userId: string;
  date: string;
  mood: number;
  duration: number;
  reflection: string;
  skills: {
    category: SkillCategory;
    notes: string;
  }[];
  videoUri?: string;
  mediaType?: "photo" | "video";
  xpAwarded?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DiaryStats {
  totalEntries: number;
  totalMinutes: number;
  currentStreak: number;
  hasLoggedToday: boolean;
  streakAtRisk: boolean;
}

type AddEntryInput = Omit<DiaryEntry, "id" | "userId" | "createdAt" | "updatedAt" | "xpAwarded">;
type UpdateEntryInput = Partial<Omit<DiaryEntry, "id" | "userId" | "createdAt" | "xpAwarded">>;

interface DiaryContextType {
  entries: DiaryEntry[];
  isLoading: boolean;
  isError: boolean;
  stats: DiaryStats;
  totalXp: number;
  currentLevel: string;
  addEntry: (entry: AddEntryInput) => Promise<DiaryEntry>;
  updateEntry: (id: string, updates: UpdateEntryInput) => Promise<{ xpDelta: number }>;
  deleteEntry: (id: string) => Promise<void>;
  getEntry: (id: string) => DiaryEntry | undefined;
  refreshEntries: () => Promise<void>;
  getLevelInfo: () => ReturnType<typeof getLevelInfo>;
}

const DiaryContext = createContext<DiaryContextType | undefined>(undefined);

const XP_STORAGE_KEY = "@soccer_diary_xp";
const MIGRATED_KEY = "@soccer_diary_migrated_v2";
const LEGACY_DIARY_KEY = "@soccer_diary_entries";

// ── Field mapping helpers ─────────────────────────────────────────────────────

function serverToClient(row: any): DiaryEntry {
  return {
    id: row.id,
    userId: row.user_id ?? row.userId,
    date: row.date,
    mood: row.mood,
    duration: row.duration_minutes ?? row.durationMinutes ?? row.duration ?? 0,
    reflection: row.notes ?? row.reflection ?? "",
    skills: Array.isArray(row.skills) ? row.skills : [],
    videoUri: row.video_url ?? row.videoUrl ?? row.videoUri ?? undefined,
    mediaType: row.media_type ?? row.mediaType ?? undefined,
    xpAwarded: row.xp_awarded ?? row.xpAwarded ?? 0,
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
    updatedAt: row.updated_at ?? row.updatedAt ?? new Date().toISOString(),
  };
}

function clientToServer(entry: AddEntryInput | UpdateEntryInput) {
  const e = entry as any;
  return {
    date: e.date,
    mood: e.mood,
    durationMinutes: e.duration ?? e.durationMinutes,
    notes: e.reflection ?? e.notes,
    skills: e.skills ?? [],
    videoUrl: e.videoUri ?? e.videoUrl ?? null,
    mediaType: e.mediaType ?? null,
  };
}

// ── Provider ──────────────────────────────────────────────────────────────────

export function DiaryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const entriesQueryKey = ["/api/entries", user?.id] as const;

  // ── Fetch entries from server ──────────────────────────────────────────
  const {
    data: rawEntries,
    isLoading,
    isError,
    refetch,
  } = useQuery<DiaryEntry[]>({
    queryKey: entriesQueryKey,
    enabled: !!user,
    select: (data: any) => (Array.isArray(data) ? data.map(serverToClient) : []),
  });

  const entries: DiaryEntry[] = rawEntries ?? [];
  const totalXp = useMemo(
    () => entries.reduce((sum, entry) => sum + (entry.xpAwarded ?? 0), 0),
    [entries],
  );

  const userId = user?.id;
  useEffect(() => {
    if (userId) AsyncStorage.removeItem(`${XP_STORAGE_KEY}_${userId}`).catch(() => {});
  }, [userId]);

  // ── One-time migration from AsyncStorage → server ─────────────────────
  useEffect(() => {
    if (!user || isLoading) return;

    AsyncStorage.getItem(MIGRATED_KEY).then(async (done) => {
      if (done === "true") return;

      const legacyRaw = await AsyncStorage.getItem(LEGACY_DIARY_KEY);
      if (!legacyRaw) {
        await AsyncStorage.setItem(MIGRATED_KEY, "true");
        return;
      }

      try {
        const allEntries: any[] = JSON.parse(legacyRaw);
        const mine = allEntries.filter((e) => e.userId === user.id);

        for (const e of mine) {
          await apiRequest("POST", "/api/entries", {
            ...clientToServer(e),
          }).catch(() => {});
        }

        await AsyncStorage.setItem(MIGRATED_KEY, "true");
        qc.invalidateQueries({ queryKey: ["/api/entries", user.id] });
      } catch (err) {
        console.warn("Migration failed:", err);
      }
    });
  }, [user, isLoading]);

  // ── Mutations ─────────────────────────────────────────────────────────

  const addMutation = useMutation({
    mutationFn: async (input: AddEntryInput) => {
      const res = await apiRequest("POST", "/api/entries", {
        ...clientToServer(input),
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: entriesQueryKey });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: { id: string; updates: UpdateEntryInput }) => {
      const res = await apiRequest("PUT", `/api/entries/${payload.id}`, {
        ...clientToServer(payload.updates),
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: entriesQueryKey });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/entries/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: entriesQueryKey });
    },
  });

  // ── Public API ─────────────────────────────────────────────────────────

  const addEntry = async (input: AddEntryInput): Promise<DiaryEntry> => {
    if (!user) throw new Error("User not authenticated");

    const raw = await addMutation.mutateAsync(input);
    return serverToClient(raw);
  };

  const updateEntry = async (
    id: string,
    updates: UpdateEntryInput
  ): Promise<{ xpDelta: number }> => {
    const existing = entries.find((e) => e.id === id);
    if (!existing) throw new Error("Entry not found");

    const updatedRaw = await updateMutation.mutateAsync({ id, updates });
    const updated = serverToClient(updatedRaw);
    const xpDelta = (updated.xpAwarded ?? 0) - (existing.xpAwarded ?? 0);

    return { xpDelta };
  };

  const deleteEntry = async (id: string): Promise<void> => {
    await deleteMutation.mutateAsync(id);
  };

  const getEntry = (id: string) => entries.find((e) => e.id === id);

  const refreshEntries = async () => {
    await refetch();
  };

  // ── Stats ─────────────────────────────────────────────────────────────

  const calculateStats = (): DiaryStats => {
    const totalEntries = entries.length;
    const totalMinutes = entries.reduce((sum, e) => sum + e.duration, 0);

    let currentStreak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sortedDates = [
      ...new Set(
        entries.map((e) => {
          const d = new Date(e.date);
          d.setHours(0, 0, 0, 0);
          return d.getTime();
        })
      ),
    ].sort((a, b) => b - a);

    for (let i = 0; i < sortedDates.length; i++) {
      const expected = new Date(today);
      expected.setDate(expected.getDate() - i);
      expected.setHours(0, 0, 0, 0);

      if (sortedDates[i] === expected.getTime()) {
        currentStreak++;
      } else if (i === 0 && sortedDates[i] === today.getTime() - 86400000) {
        currentStreak++;
      } else {
        break;
      }
    }

    const todayStr = today.toDateString();
    const hasLoggedToday = entries.some((e) => new Date(e.date).toDateString() === todayStr);
    const streakAtRisk = !hasLoggedToday && currentStreak > 0;

    return { totalEntries, totalMinutes, currentStreak, hasLoggedToday, streakAtRisk };
  };

  return (
    <DiaryContext.Provider
      value={{
        entries,
        isLoading: isLoading && !!user,
        isError,
        stats: calculateStats(),
        totalXp,
        currentLevel: getLevelInfo(totalXp).current.name,
        addEntry,
        updateEntry,
        deleteEntry,
        getEntry,
        refreshEntries,
        getLevelInfo: () => getLevelInfo(totalXp),
      }}
    >
      {children}
    </DiaryContext.Provider>
  );
}

export function useDiary() {
  const context = useContext(DiaryContext);
  if (context === undefined) {
    throw new Error("useDiary must be used within a DiaryProvider");
  }
  return context;
}
