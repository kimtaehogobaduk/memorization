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

export interface ShareLinkRecord {
  token: string;
  vocabId: string;
  ownerId: string;
  enabled: boolean;
  updatedAt: string;
  vocabulary: Record<string, unknown>;
  chapters: Record<string, unknown>[];
  words: Record<string, unknown>[];
}

export interface AnalyticsStoreData {
  userPrivacy: Record<string, { hideNameInSharedVocab: boolean }>;
  shareLinks: Record<string, ShareLinkRecord>;
  vocabViews: Record<string, VocabVisitorRecord[]>;
  siteVisits: Record<string, DailySiteVisitorRecord[]>;
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "app-analytics.json");

const createEmptyStore = (): AnalyticsStoreData => ({
  userPrivacy: {},
  shareLinks: {},
  vocabViews: {},
  siteVisits: {},
});

let operationQueue: Promise<unknown> = Promise.resolve();

export function getKstDateKey(date: Date = new Date()): string {
  const kstTime = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kstTime.toISOString().slice(0, 10);
}

async function readStoreUnlocked(): Promise<AnalyticsStoreData> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AnalyticsStoreData>;
    return {
      userPrivacy: parsed.userPrivacy && typeof parsed.userPrivacy === "object" ? parsed.userPrivacy : {},
      shareLinks: parsed.shareLinks && typeof parsed.shareLinks === "object" ? parsed.shareLinks : {},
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
