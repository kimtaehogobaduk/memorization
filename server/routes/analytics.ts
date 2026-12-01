import crypto from "crypto";
import type { Request, Response } from "express";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../config";
import {
  getKstDateKey,
  readAnalyticsStore,
  updateAnalyticsStore,
} from "../utils/analyticsStore";

interface RequestActor {
  user: User | null;
  supabase: SupabaseClient;
  userName: string | null;
  userEmail: string | null;
  isAdmin: boolean;
}

async function resolveRequestActor(req: Request): Promise<RequestActor> {
  const authHeader = req.headers["authorization"];
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      user: null,
      supabase: createClient(SUPABASE_URL, SUPABASE_ANON_KEY),
      userName: null,
      userEmail: null,
      isAdmin: false,
    };
  }

  const userSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  try {
    const { data: { user } } = await userSupabase.auth.getUser();
    if (!user) {
      return {
        user: null,
        supabase: createClient(SUPABASE_URL, SUPABASE_ANON_KEY),
        userName: null,
        userEmail: null,
        isAdmin: false,
      };
    }

    const [{ data: profile }, { data: roleData }] = await Promise.all([
      userSupabase
        .from("profiles")
        .select("full_name, username, email")
        .eq("id", user.id)
        .maybeSingle(),
      userSupabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle(),
    ]);

    const profileObj = profile as { full_name?: string | null; username?: string | null; email?: string | null } | null;
    const email = profileObj?.email || user.email || null;
    const metaName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null;
    const userName = profileObj?.full_name || profileObj?.username || metaName || (email ? email.split("@")[0] : null);

    return {
      user,
      supabase: userSupabase,
      userName,
      userEmail: email,
      isAdmin: Boolean(roleData),
    };
  } catch {
    return {
      user: null,
      supabase: createClient(SUPABASE_URL, SUPABASE_ANON_KEY),
      userName: null,
      userEmail: null,
      isAdmin: false,
    };
  }
}

function generateShareToken(): string {
  return crypto.randomBytes(18).toString("base64url");
}

export async function handleGetPrivacySettings(req: Request, res: Response) {
  try {
    const actor = await resolveRequestActor(req);
    if (!actor.user) return res.status(401).json({ error: "Unauthorized" });

    const store = await readAnalyticsStore();
    const hideNameInSharedVocab = store.userPrivacy[actor.user.id]?.hideNameInSharedVocab ?? false;
    res.json({ hideNameInSharedVocab });
  } catch (error) {
    console.error("get privacy settings error:", error);
    res.status(500).json({ error: "Failed to load privacy settings" });
  }
}

export async function handleUpdatePrivacySettings(req: Request, res: Response) {
  try {
    const actor = await resolveRequestActor(req);
    if (!actor.user) return res.status(401).json({ error: "Unauthorized" });

    const hideNameInSharedVocab = Boolean(req.body?.hideNameInSharedVocab);
    const userId = actor.user.id;

    await updateAnalyticsStore((store) => {
      store.userPrivacy[userId] = { hideNameInSharedVocab };
    });

    res.json({ hideNameInSharedVocab });
  } catch (error) {
    console.error("update privacy settings error:", error);
    res.status(500).json({ error: "Failed to save privacy settings" });
  }
}

export async function handleGetShareLinkStatus(req: Request, res: Response) {
  try {
    const actor = await resolveRequestActor(req);
    if (!actor.user) return res.status(401).json({ error: "Unauthorized" });

    const vocabId = String(req.params.vocabId || "").trim();
    if (!vocabId) return res.status(400).json({ error: "vocabId is required" });

    const { data: vocab } = await actor.supabase
      .from("vocabularies")
      .select("id, user_id")
      .eq("id", vocabId)
      .maybeSingle();

    const store = await readAnalyticsStore();
    const existing = store.shareLinks[vocabId];
    const isOwner = vocab?.user_id === actor.user.id || existing?.ownerId === actor.user.id;
    if (!isOwner && !actor.isAdmin) {
      return res.status(403).json({ error: "Forbidden" });
    }

    res.json({
      enabled: Boolean(existing?.enabled),
      token: existing?.enabled ? existing.token : null,
      updatedAt: existing?.updatedAt || null,
    });
  } catch (error) {
    console.error("get share link status error:", error);
    res.status(500).json({ error: "Failed to load share link status" });
  }
}

export async function handleUpsertShareLink(req: Request, res: Response) {
  try {
    const actor = await resolveRequestActor(req);
    if (!actor.user) return res.status(401).json({ error: "Unauthorized" });

    const vocabId = String(req.body?.vocabId || "").trim();
    const enabled = Boolean(req.body?.enabled);
    const regenerate = Boolean(req.body?.regenerate);

    if (!vocabId) return res.status(400).json({ error: "vocabId is required" });

    const { data: vocab, error: vocabError } = await actor.supabase
      .from("vocabularies")
      .select("*")
      .eq("id", vocabId)
      .maybeSingle();

    if (vocabError) throw vocabError;
    if (!vocab) return res.status(404).json({ error: "Vocabulary not found" });
    if (vocab.user_id !== actor.user.id) {
      return res.status(403).json({ error: "Only the owner can manage share links" });
    }

    let chapters: Record<string, unknown>[] = [];
    let words: Record<string, unknown>[] = [];
    if (enabled) {
      const [{ data: chaptersData, error: chErr }, { data: wordsData, error: wErr }] = await Promise.all([
        actor.supabase
          .from("chapters")
          .select("*")
          .eq("vocabulary_id", vocabId)
          .order("order_index", { ascending: true }),
        actor.supabase
          .from("words")
          .select("*")
          .eq("vocabulary_id", vocabId)
          .order("order_index", { ascending: true })
          .limit(100000),
      ]);
      if (chErr) throw chErr;
      if (wErr) throw wErr;
      chapters = (chaptersData || []) as Record<string, unknown>[];
      words = (wordsData || []) as Record<string, unknown>[];
    }

    const updated = await updateAnalyticsStore((store) => {
      const prev = store.shareLinks[vocabId];
      const token = regenerate || !prev?.token ? generateShareToken() : prev.token;
      const now = new Date().toISOString();
      const record = {
        token,
        vocabId,
        ownerId: actor.user!.id,
        enabled,
        updatedAt: now,
        vocabulary: vocab as Record<string, unknown>,
        chapters: enabled ? chapters : prev?.chapters || [],
        words: enabled ? words : prev?.words || [],
      };
      store.shareLinks[vocabId] = record;
      return record;
    });

    res.json({
      enabled: updated.enabled,
      token: updated.enabled ? updated.token : null,
      updatedAt: updated.updatedAt,
    });
  } catch (error) {
    console.error("upsert share link error:", error);
    res.status(500).json({ error: "Failed to update share link" });
  }
}

export async function handleSyncShareLink(req: Request, res: Response) {
  try {
    const actor = await resolveRequestActor(req);
    if (!actor.user) return res.status(401).json({ error: "Unauthorized" });

    const vocabId = String(req.body?.vocabId || "").trim();
    if (!vocabId) return res.status(400).json({ error: "vocabId is required" });

    const store = await readAnalyticsStore();
    const existing = store.shareLinks[vocabId];
    if (!existing || !existing.enabled || existing.ownerId !== actor.user.id) {
      return res.json({ synced: false });
    }

    const [{ data: vocab }, { data: chaptersData }, { data: wordsData }] = await Promise.all([
      actor.supabase.from("vocabularies").select("*").eq("id", vocabId).maybeSingle(),
      actor.supabase
        .from("chapters")
        .select("*")
        .eq("vocabulary_id", vocabId)
        .order("order_index", { ascending: true }),
      actor.supabase
        .from("words")
        .select("*")
        .eq("vocabulary_id", vocabId)
        .order("order_index", { ascending: true })
        .limit(100000),
    ]);

    if (!vocab || vocab.user_id !== actor.user.id) {
      return res.json({ synced: false });
    }

    await updateAnalyticsStore((s) => {
      const target = s.shareLinks[vocabId];
      if (!target || target.ownerId !== actor.user!.id) return;
      target.vocabulary = vocab as Record<string, unknown>;
      target.chapters = (chaptersData || []) as Record<string, unknown>[];
      target.words = (wordsData || []) as Record<string, unknown>[];
      target.updatedAt = new Date().toISOString();
    });

    res.json({ synced: true });
  } catch (error) {
    console.error("sync share link error:", error);
    res.status(500).json({ error: "Failed to sync share link" });
  }
}

export async function handleResolveShareToken(req: Request, res: Response) {
  try {
    const token = String(req.params.token || "").trim();
    if (!token) return res.status(404).json({ error: "Share link not found" });

    const store = await readAnalyticsStore();
    const found = Object.values(store.shareLinks).find(
      (link) => link.enabled && link.token === token,
    );

    if (!found) {
      return res.status(404).json({ error: "Share link not found or disabled" });
    }

    res.json({ vocabId: found.vocabId, token: found.token });
  } catch (error) {
    console.error("resolve share token error:", error);
    res.status(500).json({ error: "Failed to resolve share link" });
  }
}

export async function handleGetLinkSharedVocabulary(req: Request, res: Response) {
  try {
    const vocabId = String(req.params.vocabId || "").trim();
    const token = String(req.query.token || req.headers["x-share-token"] || "").trim();
    if (!vocabId || !token) {
      return res.status(403).json({ error: "Valid share token required" });
    }

    const store = await readAnalyticsStore();
    const link = store.shareLinks[vocabId];
    if (!link || !link.enabled || link.token !== token) {
      return res.status(403).json({ error: "Invalid or disabled share link" });
    }

    res.json({
      vocabulary: link.vocabulary,
      chapters: link.chapters,
      words: link.words,
    });
  } catch (error) {
    console.error("get link shared vocab error:", error);
    res.status(500).json({ error: "Failed to load shared vocabulary" });
  }
}

export async function handleRecordVocabView(req: Request, res: Response) {
  try {
    const vocabId = String(req.body?.vocabId || "").trim();
    const deviceId = String(req.body?.deviceId || "").trim();
    const deviceName = String(req.body?.deviceName || "Unknown · Browser").trim().slice(0, 120);
    const shareToken = typeof req.body?.shareToken === "string" ? req.body.shareToken.trim() : "";

    if (!vocabId || !deviceId) {
      return res.status(400).json({ error: "vocabId and deviceId are required" });
    }

    const actor = await resolveRequestActor(req);
    const preRead = await readAnalyticsStore();
    const linkRecord = preRead.shareLinks[vocabId];
    const validLinkToken = Boolean(linkRecord?.enabled && shareToken && linkRecord.token === shareToken);

    let isShared = validLinkToken;
    let ownerId: string | null = linkRecord?.ownerId || null;

    const { data: vocab } = await actor.supabase
      .from("vocabularies")
      .select("id, user_id, is_public")
      .eq("id", vocabId)
      .maybeSingle();

    if (vocab) {
      ownerId = vocab.user_id;
      if (vocab.is_public) {
        isShared = true;
      }
    }

    if (!isShared) {
      return res.json({ counted: false, reason: "not_shared" });
    }

    if (actor.user && ownerId && actor.user.id === ownerId) {
      return res.json({ counted: false, reason: "owner" });
    }

    const outcome = await updateAnalyticsStore((store) => {
      if (!store.vocabViews[vocabId]) {
        store.vocabViews[vocabId] = [];
      }
      const list = store.vocabViews[vocabId];
      const byUser = actor.user ? list.find((r) => r.userId === actor.user!.id) : undefined;
      if (byUser) {
        return { counted: false, viewCount: list.length };
      }

      const byDevice = list.find((r) => r.deviceId === deviceId);
      if (byDevice) {
        if (actor.user && byDevice.userId === null) {
          byDevice.userId = actor.user.id;
          byDevice.userName = actor.userName;
          byDevice.userEmail = actor.userEmail;
          byDevice.deviceName = deviceName || byDevice.deviceName;
        }
        return { counted: false, viewCount: list.length };
      }

      list.push({
        userId: actor.user?.id || null,
        userName: actor.user ? actor.userName : null,
        userEmail: actor.user ? actor.userEmail : null,
        deviceId,
        deviceName,
        firstViewedAt: new Date().toISOString(),
      });

      return { counted: true, viewCount: list.length };
    });

    res.json(outcome);
  } catch (error) {
    console.error("record vocab view error:", error);
    res.status(500).json({ error: "Failed to record vocabulary view" });
  }
}

export async function handleGetVocabViews(req: Request, res: Response) {
  try {
    const actor = await resolveRequestActor(req);
    if (!actor.user) return res.status(401).json({ error: "Unauthorized" });

    const vocabId = String(req.params.vocabId || "").trim();
    if (!vocabId) return res.status(400).json({ error: "vocabId is required" });

    const store = await readAnalyticsStore();
    const linkRecord = store.shareLinks[vocabId];

    let isOwner = linkRecord?.ownerId === actor.user.id;
    if (!isOwner && !actor.isAdmin) {
      const { data: vocab } = await actor.supabase
        .from("vocabularies")
        .select("user_id")
        .eq("id", vocabId)
        .maybeSingle();
      if (vocab?.user_id === actor.user.id) {
        isOwner = true;
      }
    }

    if (!isOwner && !actor.isAdmin) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const records = store.vocabViews[vocabId] || [];
    const viewCount = records.length;
    const showVisitorDetails = viewCount < 10;

    const visitors = showVisitorDetails
      ? records.map((visitor) => {
          const isHidden = visitor.userId
            ? Boolean(store.userPrivacy[visitor.userId]?.hideNameInSharedVocab)
            : false;

          if (!visitor.userId) {
            return {
              displayName: "비로그인 사용자",
              email: null,
              isNameHidden: false,
              isGuest: true,
              deviceName: visitor.deviceName,
              firstViewedAt: visitor.firstViewedAt,
            };
          }

          if (isHidden && !actor.isAdmin) {
            return {
              displayName: "이름 비공개 사용자",
              email: null,
              isNameHidden: true,
              isGuest: false,
              deviceName: visitor.deviceName,
              firstViewedAt: visitor.firstViewedAt,
            };
          }

          return {
            displayName: visitor.userName || visitor.userEmail || "사용자",
            email: visitor.userEmail || null,
            isNameHidden: isHidden,
            isGuest: false,
            deviceName: visitor.deviceName,
            firstViewedAt: visitor.firstViewedAt,
          };
        })
      : [];

    res.json({
      viewCount,
      showVisitorDetails,
      visitors,
    });
  } catch (error) {
    console.error("get vocab views error:", error);
    res.status(500).json({ error: "Failed to load vocabulary view stats" });
  }
}

export async function handleRecordSiteVisit(req: Request, res: Response) {
  try {
    const deviceId = String(req.body?.deviceId || "").trim();
    if (!deviceId) return res.status(400).json({ error: "deviceId is required" });

    const actor = await resolveRequestActor(req);
    const todayKst = getKstDateKey();

    const outcome = await updateAnalyticsStore((store) => {
      if (!store.siteVisits[todayKst]) {
        store.siteVisits[todayKst] = [];
      }
      const list = store.siteVisits[todayKst];
      const byUser = actor.user ? list.find((r) => r.userId === actor.user!.id) : undefined;
      if (byUser) {
        return { counted: false, dateKst: todayKst, todayCount: list.length };
      }

      const byDevice = list.find((r) => r.deviceId === deviceId);
      if (byDevice) {
        if (actor.user && byDevice.userId === null) {
          byDevice.userId = actor.user.id;
        }
        return { counted: false, dateKst: todayKst, todayCount: list.length };
      }

      list.push({
        userId: actor.user?.id || null,
        deviceId,
        firstViewedAt: new Date().toISOString(),
      });

      return { counted: true, dateKst: todayKst, todayCount: list.length };
    });

    res.json(outcome);
  } catch (error) {
    console.error("record site visit error:", error);
    res.status(500).json({ error: "Failed to record site visit" });
  }
}

export async function handleGetAdminSiteViews(req: Request, res: Response) {
  try {
    const actor = await resolveRequestActor(req);
    if (!actor.user) return res.status(401).json({ error: "Unauthorized" });
    if (!actor.isAdmin) return res.status(403).json({ error: "Admin access required" });

    const store = await readAnalyticsStore();
    const now = new Date();
    const todayDateKst = getKstDateKey(now);
    const yesterdayDateKst = getKstDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

    const todayCount = (store.siteVisits[todayDateKst] || []).length;
    const yesterdayCount = (store.siteVisits[yesterdayDateKst] || []).length;

    const vocabViewsById: Record<string, number> = {};
    for (const [vid, records] of Object.entries(store.vocabViews)) {
      vocabViewsById[vid] = records.length;
    }

    const linkSharedVocabs = Object.values(store.shareLinks).map((link) => ({
      vocabId: link.vocabId,
      ownerId: link.ownerId,
      enabled: link.enabled,
      token: link.enabled ? link.token : undefined,
      updatedAt: link.updatedAt,
      name: String(link.vocabulary?.name || "단어장"),
      description: (link.vocabulary?.description as string | null) ?? null,
      createdAt: String(link.vocabulary?.created_at || link.updatedAt),
      isPublic: Boolean(link.vocabulary?.is_public),
      wordCount: link.words.length,
      viewCount: vocabViewsById[link.vocabId] || 0,
    }));

    res.json({
      todayDateKst,
      todayCount,
      yesterdayDateKst,
      yesterdayCount,
      vocabViewsById,
      linkSharedVocabs,
    });
  } catch (error) {
    console.error("get admin site views error:", error);
    res.status(500).json({ error: "Failed to load site view stats" });
  }
}
