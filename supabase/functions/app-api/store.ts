import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.0";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "./config.ts";

export interface VocabVisitorRecord {
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  deviceId: string;
  deviceName: string;
  firstViewedAt: string;
}

export interface DailySiteVisitorRecord {
  userId: string | null;
  deviceId: string;
  firstViewedAt: string;
}

export type SharePermission = "standard" | "restricted_copy" | "full";
export type ShareAccessScope = "anyone" | "invited";

export interface ShareLinkRecord {
  token: string;
  vocabId: string;
  ownerId: string;
  enabled: boolean;
  accessScope: ShareAccessScope;
  invitedEmails: string[];
  sharePermission: SharePermission;
  updatedAt: string;
  vocabulary: Record<string, unknown>;
  chapters: Record<string, unknown>[];
  words: Record<string, unknown>[];
}

export interface VocabSharePolicyRecord {
  vocabId: string;
  ownerId: string;
  sharePermission: SharePermission;
  updatedAt: string;
}

export interface ClonedVocabRecord {
  clonedVocabId: string;
  sourceVocabId: string;
  recipientUserId: string | null;
  permission: "restricted_copy" | "full";
  createdAt: string;
}

export interface AnalyticsStoreData {
  userPrivacy: Record<string, { hideNameInSharedVocab: boolean }>;
  shareLinks: Record<string, ShareLinkRecord>;
  vocabSharePolicies: Record<string, VocabSharePolicyRecord>;
  clonedVocabs: Record<string, ClonedVocabRecord>;
  vocabViews: Record<string, VocabVisitorRecord[]>;
  siteVisits: Record<string, DailySiteVisitorRecord[]>;
}

const createEmptyStore = (): AnalyticsStoreData => ({
  userPrivacy: {},
  shareLinks: {},
  vocabSharePolicies: {},
  clonedVocabs: {},
  vocabViews: {},
  siteVisits: {},
});


export function getKstDateKey(date: Date = new Date()): string {
  const kstTime = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kstTime.toISOString().slice(0, 10);
}

function normalizeShareLinkRecord(raw: Partial<ShareLinkRecord>): ShareLinkRecord {
  const perm = raw.sharePermission === "restricted_copy" || raw.sharePermission === "full"
    ? raw.sharePermission
    : "standard";
  const scope = raw.accessScope === "invited" ? "invited" : "anyone";
  const invitedEmails = Array.isArray(raw.invitedEmails)
    ? raw.invitedEmails
        .filter((e): e is string => typeof e === "string")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [];

  return {
    token: String(raw.token || ""),
    vocabId: String(raw.vocabId || ""),
    ownerId: String(raw.ownerId || ""),
    enabled: Boolean(raw.enabled),
    accessScope: scope,
    invitedEmails,
    sharePermission: perm,
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
    vocabulary: raw.vocabulary && typeof raw.vocabulary === "object" ? raw.vocabulary : {},
    chapters: Array.isArray(raw.chapters) ? raw.chapters : [],
    words: Array.isArray(raw.words) ? raw.words : [],
  };
}

const STORE_KEY = "analytics";
const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

function normalizeStore(parsed: Partial<AnalyticsStoreData>): AnalyticsStoreData {
  const normalizedLinks: Record<string, ShareLinkRecord> = {};
  if (parsed.shareLinks && typeof parsed.shareLinks === "object") {
    for (const [k, v] of Object.entries(parsed.shareLinks)) {
      if (v && typeof v === "object") normalizedLinks[k] = normalizeShareLinkRecord(v);
    }
  }
  const base = createEmptyStore();
  return {
    userPrivacy: parsed.userPrivacy && typeof parsed.userPrivacy === "object" ? parsed.userPrivacy : base.userPrivacy,
    shareLinks: normalizedLinks,
    vocabSharePolicies: parsed.vocabSharePolicies && typeof parsed.vocabSharePolicies === "object" ? parsed.vocabSharePolicies : base.vocabSharePolicies,
    clonedVocabs: parsed.clonedVocabs && typeof parsed.clonedVocabs === "object" ? parsed.clonedVocabs : base.clonedVocabs,
    vocabViews: parsed.vocabViews && typeof parsed.vocabViews === "object" ? parsed.vocabViews : base.vocabViews,
    siteVisits: parsed.siteVisits && typeof parsed.siteVisits === "object" ? parsed.siteVisits : base.siteVisits,
  };
}

export async function readAnalyticsStore(): Promise<AnalyticsStoreData> {
  const { data, error } = await admin.from("app_store").select("data").eq("key", STORE_KEY).maybeSingle();
  if (error) throw error;
  return normalizeStore((data?.data ?? {}) as Partial<AnalyticsStoreData>);
}

export async function updateAnalyticsStore<T>(updater: (store: AnalyticsStoreData) => T | Promise<T>): Promise<T> {
  const store = await readAnalyticsStore();
  const result = await updater(store);
  const { error } = await admin.from("app_store").upsert({ key: STORE_KEY, data: store, updated_at: new Date().toISOString() });
  if (error) throw error;
  return result;
}
