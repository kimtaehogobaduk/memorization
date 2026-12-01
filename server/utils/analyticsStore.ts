import fs from "fs/promises";
import path from "path";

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

const DATA_DIR = path.resolve(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "app-analytics.json");

const createEmptyStore = (): AnalyticsStoreData => ({
  userPrivacy: {},
  shareLinks: {},
  vocabSharePolicies: {},
  clonedVocabs: {},
  vocabViews: {},
  siteVisits: {},
});

let operationQueue: Promise<unknown> = Promise.resolve();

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

async function readStoreUnlocked(): Promise<AnalyticsStoreData> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AnalyticsStoreData>;
    const normalizedLinks: Record<string, ShareLinkRecord> = {};
    if (parsed.shareLinks && typeof parsed.shareLinks === "object") {
      for (const [k, v] of Object.entries(parsed.shareLinks)) {
        if (v && typeof v === "object") {
          normalizedLinks[k] = normalizeShareLinkRecord(v);
        }
      }
    }
    return {
      userPrivacy: parsed.userPrivacy && typeof parsed.userPrivacy === "object" ? parsed.userPrivacy : {},
      shareLinks: normalizedLinks,
      vocabSharePolicies:
        parsed.vocabSharePolicies && typeof parsed.vocabSharePolicies === "object"
          ? parsed.vocabSharePolicies
          : {},
      clonedVocabs:
        parsed.clonedVocabs && typeof parsed.clonedVocabs === "object" ? parsed.clonedVocabs : {},
      vocabViews: parsed.vocabViews && typeof parsed.vocabViews === "object" ? parsed.vocabViews : {},
      siteVisits: parsed.siteVisits && typeof parsed.siteVisits === "object" ? parsed.siteVisits : {},
    };
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      return createEmptyStore();
    }
    console.error("Failed to read analytics store, falling back to empty store:", err);
    return createEmptyStore();
  }
}

async function writeStoreUnlocked(data: AnalyticsStoreData): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tempPath, STORE_PATH);
}

export function readAnalyticsStore(): Promise<AnalyticsStoreData> {
  const next = operationQueue.then(() => readStoreUnlocked());
  operationQueue = next.catch(() => undefined);
  return next;
}

export function updateAnalyticsStore<T>(
  updater: (store: AnalyticsStoreData) => T | Promise<T>,
): Promise<T> {
  const next = operationQueue.then(async () => {
    const store = await readStoreUnlocked();
    const result = await updater(store);
    await writeStoreUnlocked(store);
    return result;
  });
  operationQueue = next.catch(() => undefined);
  return next;
}
