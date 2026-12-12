import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { eq, and, desc, sql } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import OpenAI from "openai";
import bcrypt from "bcryptjs";
import { db } from "./db/index";
import { users, diaryEntries, waitlist } from "../shared/schema";
import { computeEntryXp } from "../shared/xp";
import { signToken, verifyToken } from "./auth";
import { requireAuth } from "./middleware";
import {
  verifyOAuthIdentity,
  type OAuthProvider,
  type VerifiedOAuthIdentity,
} from "./oauth";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const authSessionRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const waitlistRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

const aiInsightsRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.userId ?? "unauthenticated",
});

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(app: Express): Promise<Server> {
  // ─── AUTH ────────────────────────────────────────────────────────────────

  /**
   * POST /api/auth/session
   * Body options:
   *   { provider: "apple", idToken: string, name?: string }
   *   { provider: "google", idToken: string, name?: string }
   *   { provider: "email", email: string, password: string, name?: string, isSignUp?: boolean }
   */
  app.post("/api/auth/session", authSessionRateLimiter, async (req, res) => {
    try {
      const { provider, name, idToken, isSignUp, password } = req.body ?? {};

      if (!provider) {
        return res.status(400).json({ message: "Provider is required" });
      }

      // ── Email / Password ──────────────────────────────────────────────
      if (provider === "email") {
        const email =
          typeof req.body?.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";

        if (!email || typeof password !== "string" || password.length === 0) {
          return res
            .status(400)
            .json({ message: "Email and password are required" });
        }

        if (!emailPattern.test(email)) {
          return res
            .status(400)
            .json({ message: "A valid email address is required" });
        }

        if (isSignUp) {
          if (password.length < 8) {
            return res
              .status(400)
              .json({ message: "Password must be at least 8 characters" });
          }

          if (typeof name !== "string" || !name.trim()) {
            return res
              .status(400)
              .json({ message: "Name is required for sign up" });
          }

          const existing = await db
            .select()
            .from(users)
            .where(eq(users.email, email.toLowerCase()))
            .limit(1);

          if (existing.length > 0) {
            return res
              .status(409)
              .json({ message: "An account with this email already exists" });
          }

          const passwordHash = await bcrypt.hash(password, 12);

          const [user] = await db
            .insert(users)
            .values({
              email,
              name: name.trim(),
              provider: "email",
              passwordHash,
            })
            .returning();

          const token = signToken({
            userId: user.id,
            email: user.email,
            name: user.name,
          });
          return res.json({
            token,
            user: { id: user.id, email: user.email, name: user.name },
          });
        } else {
          const [user] = await db
            .select()
            .from(users)
            .where(eq(users.email, email))
            .limit(1);

          if (!user || !user.passwordHash) {
            return res
              .status(401)
              .json({ message: "Invalid email or password" });
          }

          const valid = await bcrypt.compare(password, user.passwordHash);
          if (!valid) {
            return res
              .status(401)
              .json({ message: "Invalid email or password" });
          }

          const token = signToken({
            userId: user.id,
            email: user.email,
            name: user.name,
          });
          return res.json({
            token,
            user: { id: user.id, email: user.email, name: user.name },
          });
        }
      }

      // ── OAuth (Apple / Google) ───────────────────────────────────────
      if (provider !== "apple" && provider !== "google") {
        return res
          .status(400)
          .json({ message: "Unsupported sign-in provider" });
      }

      if (typeof idToken !== "string" || !idToken.trim()) {
        return res
          .status(401)
          .json({ message: "Sign-in could not be verified" });
      }

      const oauthProvider = provider as OAuthProvider;
      let identity: VerifiedOAuthIdentity;
      try {
        identity = await verifyOAuthIdentity(oauthProvider, idToken);
      } catch (error) {
        console.error("OAuth identity verification failed:", error);
        return res
          .status(401)
          .json({ message: "Sign-in could not be verified" });
      }

      const [providerMatch] = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.provider, identity.provider),
            eq(users.providerId, identity.providerId),
          ),
        )
        .limit(1);

      let user = providerMatch;

      if (!user) {
        if (!identity.email) {
          return res
            .status(401)
            .json({ message: "Sign-in could not be verified" });
        }

        const [emailMatch] = await db
          .select()
          .from(users)
          .where(eq(users.email, identity.email))
          .limit(1);

        if (emailMatch) {
          [user] = await db
            .update(users)
            .set({
              provider: identity.provider,
              providerId: identity.providerId,
            })
            .where(eq(users.id, emailMatch.id))
            .returning();
        } else {
          const displayName =
            typeof name === "string" && name.trim()
              ? name.trim()
              : identity.email.split("@")[0];

          [user] = await db
            .insert(users)
            .values({
              email: identity.email,
              name: displayName,
              provider: identity.provider,
              providerId: identity.providerId,
            })
            .returning();
        }
      }

      if (!user) {
        return res
          .status(401)
          .json({ message: "Sign-in could not be verified" });
      }

      const token = signToken({
        userId: user.id,
        email: user.email,
        name: user.name,
      });
      return res.json({
        token,
        user: { id: user.id, email: user.email, name: user.name },
      });
    } catch (error) {
      console.error("Auth error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  /**
   * GET /api/auth/me — validate token and return user profile
   */
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.userId))
        .limit(1);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const { passwordHash: _, ...safeUser } = user;
      return res.json(safeUser);
    } catch (error) {
      console.error("Fetch auth profile error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  /**
   * PATCH /api/auth/me — update user profile fields
   */
  app.patch("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const { name, avatarUrl, team, position, preferredFoot, age } = req.body;

      const updates: Partial<typeof users.$inferInsert> = {};
      if (name !== undefined) updates.name = name;
      if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl;
      if (team !== undefined) updates.team = team;
      if (position !== undefined) updates.position = position;
      if (preferredFoot !== undefined) updates.preferredFoot = preferredFoot;
      if (age !== undefined) updates.age = age;

      const [updated] = await db
        .update(users)
        .set(updates)
        .where(eq(users.id, req.user!.userId))
        .returning();

      const { passwordHash: _, ...safeUser } = updated;
      return res.json(safeUser);
    } catch (error) {
      console.error("Update auth profile error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  /**
   * DELETE /api/auth/me — permanently delete the signed-in user's account
   */
  app.delete("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const deleted = await db.transaction(async (tx) => {
        const [user] = await tx
          .select({ id: users.id, email: users.email })
          .from(users)
          .where(eq(users.id, req.user!.userId))
          .limit(1);

        if (!user) {
          return false;
        }

        await tx
          .delete(waitlist)
          .where(sql`lower(${waitlist.email}) = lower(${user.email})`);

        const [deletedUser] = await tx
          .delete(users)
          .where(eq(users.id, user.id))
          .returning({ id: users.id });

        return Boolean(deletedUser);
      });

      if (!deleted) {
        return res.status(404).json({ message: "Account not found" });
      }

      return res.json({ success: true });
    } catch (error) {
      console.error("Delete account error:", error);
      return res
        .status(500)
        .json({ message: "We couldn't delete your account right now. Please try again." });
    }
  });

  // ─── DIARY ENTRIES ───────────────────────────────────────────────────────

  /**
   * GET /api/entries — all entries for the authenticated user, newest first
   */
  app.get("/api/entries", requireAuth, async (req, res) => {
    try {
      const entries = await db
        .select()
        .from(diaryEntries)
        .where(eq(diaryEntries.userId, req.user!.userId))
        .orderBy(desc(diaryEntries.date));

      return res.json(entries);
    } catch (error) {
      console.error("Fetch entries error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  /**
   * POST /api/entries — create a new entry
   */
  app.post("/api/entries", requireAuth, async (req, res) => {
    try {
      const {
        date,
        mood,
        durationMinutes,
        notes,
        skills,
        videoUrl,
        mediaType,
      } = req.body;

      if (!date || mood === undefined || durationMinutes === undefined) {
        return res
          .status(400)
          .json({ message: "date, mood, and durationMinutes are required" });
      }

      const [entry] = await db
        .insert(diaryEntries)
        .values({
          userId: req.user!.userId,
          date,
          mood,
          durationMinutes,
          notes: notes || null,
          skills: skills || [],
          videoUrl: videoUrl || null,
          mediaType: mediaType || null,
          xpAwarded: computeEntryXp({
            duration: durationMinutes,
            reflection: typeof notes === "string" ? notes : "",
            mediaType,
          }),
        })
        .returning();

      return res.status(201).json(entry);
    } catch (error) {
      console.error("Create entry error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  /**
   * PUT /api/entries/:id — update an entry (must belong to the user)
   */
  app.put("/api/entries/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const {
        date,
        mood,
        durationMinutes,
        notes,
        skills,
        videoUrl,
        mediaType,
      } = req.body;

      const existing = await db
        .select()
        .from(diaryEntries)
        .where(
          and(
            eq(diaryEntries.id, id),
            eq(diaryEntries.userId, req.user!.userId),
          ),
        )
        .limit(1);

      if (existing.length === 0) {
        return res.status(404).json({ message: "Entry not found" });
      }

      const existingEntry = existing[0];
      const finalDuration =
        durationMinutes !== undefined
          ? durationMinutes
          : existingEntry.durationMinutes;
      const finalNotes = notes !== undefined ? notes : existingEntry.notes;
      const finalMediaType =
        mediaType !== undefined ? mediaType : existingEntry.mediaType;

      const updates: Partial<typeof diaryEntries.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (date !== undefined) updates.date = date;
      if (mood !== undefined) updates.mood = mood;
      if (durationMinutes !== undefined)
        updates.durationMinutes = durationMinutes;
      if (notes !== undefined) updates.notes = notes;
      if (skills !== undefined) updates.skills = skills;
      if (videoUrl !== undefined) updates.videoUrl = videoUrl;
      if (mediaType !== undefined) updates.mediaType = mediaType;
      updates.xpAwarded = computeEntryXp({
        duration: finalDuration,
        reflection: typeof finalNotes === "string" ? finalNotes : "",
        mediaType: finalMediaType,
      });

      const [updated] = await db
        .update(diaryEntries)
        .set(updates)
        .where(
          and(
            eq(diaryEntries.id, id),
            eq(diaryEntries.userId, req.user!.userId),
          ),
        )
        .returning();

      return res.json(updated);
    } catch (error) {
      console.error("Update entry error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  /**
   * DELETE /api/entries/:id — delete an entry (must belong to the user)
   */
  app.delete("/api/entries/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;

      const existing = await db
        .select()
        .from(diaryEntries)
        .where(
          and(
            eq(diaryEntries.id, id),
            eq(diaryEntries.userId, req.user!.userId),
          ),
        )
        .limit(1);

      if (existing.length === 0) {
        return res.status(404).json({ message: "Entry not found" });
      }

      await db
        .delete(diaryEntries)
        .where(
          and(
            eq(diaryEntries.id, id),
            eq(diaryEntries.userId, req.user!.userId),
          ),
        );

      return res.json({ success: true });
    } catch (error) {
      console.error("Delete entry error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  // ─── WAITLIST ─────────────────────────────────────────────────────────────

  /**
   * POST /api/waitlist — add email to waitlist (no auth required)
   */
  app.post("/api/waitlist", waitlistRateLimiter, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res
          .status(400)
          .json({ message: "A valid email address is required" });
      }

      await db
        .insert(waitlist)
        .values({ email: email.toLowerCase() })
        .onConflictDoNothing();

      return res.json({
        success: true,
        message: "You're on the list! We'll be in touch.",
      });
    } catch (error) {
      console.error("Waitlist route error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  // ─── AI INSIGHTS ─────────────────────────────────────────────────────────

  app.post(
    "/api/ai-insights",
    requireAuth,
    aiInsightsRateLimiter,
    async (req, res) => {
      try {
        const [user] = await db
          .select({ isPremium: users.isPremium })
          .from(users)
          .where(eq(users.id, req.user!.userId))
          .limit(1);

        if (!user) {
          return res.status(404).json({ message: "User not found" });
        }

        if (!user.isPremium) {
          return res
            .status(403)
            .json({ message: "AI Insights is a Pro feature" });
        }

        const entries = await db
          .select()
          .from(diaryEntries)
          .where(eq(diaryEntries.userId, req.user!.userId))
          .orderBy(desc(diaryEntries.date), desc(diaryEntries.createdAt))
          .limit(20);

        if (entries.length < 3) {
          return res.status(400).json({
            message: "Log at least 3 training sessions to get AI insights.",
          });
        }

        const entrySummaries = entries
          .map((entry) => {
            const notes =
              typeof entry.notes === "string" ? entry.notes.slice(0, 500) : "";
            const skills = Array.isArray(entry.skills)
              ? entry.skills
                  .filter(
                    (skill) => typeof skill === "object" && skill !== null,
                  )
                  .map((skill) => {
                    const item = skill as {
                      category?: unknown;
                      notes?: unknown;
                    };
                    const category =
                      typeof item.category === "string"
                        ? item.category
                        : "Skill";
                    const skillNotes =
                      typeof item.notes === "string"
                        ? ` (${item.notes})`
                        : "";
                    return `${category}${skillNotes}`;
                  })
              : [];

            return `Date: ${entry.date}, Mood: ${entry.mood}/5, Duration: ${entry.durationMinutes} min, Notes: "${notes}", Skills: ${skills.join(", ")}`;
          })
          .join("\n");

        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "You are an expert soccer coach and sports psychologist. Analyze the player's training diary entries and provide personalized insights.",
            },
            {
              role: "user",
              content: `Analyze these training diary entries and respond with a JSON object containing:
- "insights": an array of 3-5 personalized insight strings about the player's training patterns
- "weeklyTip": a single actionable tip for the upcoming week
- "moodAnalysis": a brief analysis of how mood correlates with training performance
- "skillRecommendation": a specific skill area to focus on based on the entries

Training entries:
${entrySummaries}

Respond ONLY with valid JSON, no markdown or extra text.`,
            },
          ],
          response_format: { type: "json_object" },
        });

        const content = response.choices[0]?.message?.content;
        if (!content) {
          return res
            .status(500)
            .json({ message: "No response received from AI." });
        }

        const parsed = JSON.parse(content);
        return res.json(parsed);
      } catch (error) {
        console.error("AI Insights error:", error);
        return res.status(500).json({ message: "Something went wrong" });
      }
    },
  );

  /**
   * GET /api/me — returns the authenticated user's profile including isPremium
   */
  app.get("/api/me", requireAuth, async (req, res) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.userId))
        .limit(1);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const { passwordHash: _, ...safeUser } = user;
      return res.json(safeUser);
    } catch (error) {
      console.error("Fetch user error:", error);
      return res.status(500).json({ message: "Something went wrong" });
    }
  });

  /**
   * POST /api/upgrade — marks the authenticated user as premium (placeholder for real payment)
   */
  app.post(
    "/api/upgrade",
    (req, res, next) => {
      if (process.env.ALLOW_DEV_UPGRADE !== "true") {
        return res.status(403).json({ message: "Upgrades are disabled" });
      }
      next();
    },
    requireAuth,
    async (req, res) => {
      try {
        const [updated] = await db
          .update(users)
          .set({ isPremium: true })
          .where(eq(users.id, req.user!.userId))
          .returning();

        if (!updated) {
          return res.status(404).json({ message: "User not found" });
        }

        const { passwordHash: _, ...safeUser } = updated;
        return res.json({ success: true, user: safeUser });
      } catch (error) {
        console.error("Upgrade route error:", error);
        return res.status(500).json({ message: "Something went wrong" });
      }
    },
  );

  const httpServer = createServer(app);
  return httpServer;
}
