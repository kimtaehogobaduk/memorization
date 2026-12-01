import { supabase } from "@/integrations/supabase/client";
import { getDeviceId, getDeviceName } from "@/utils/deviceId";

const SHARE_TOKENS_STORAGE_KEY = "amgi_share_tokens";

export interface VocabVisitorInfo {
  displayName: string;
  email: string | null;
  isNameHidden: boolean;
  isGuest: boolean;
  deviceName: string;
  firstViewedAt: string;
}

export interface VocabViewStats {
  viewCount: number;
  showVisitorDetails: boolean;
  visitors: VocabVisitorInfo[];
}

export interface ShareLinkStatus {
  enabled: boolean;
  token: string | null;
  updatedAt: string | null;
}

export interface LinkSharedVocabularyBundle {
  vocabulary: Record<string, unknown>;
  chapters: Record<string, unknown>[];
  words: Record<string, unknown>[];
}

export interface AdminLinkSharedVocabSummary {
  vocabId: string;
  ownerId: string;
  enabled: boolean;
  token?: string;
  updatedAt: string;
  name: string;
  description: string | null;
  createdAt: string;
  isPublic: boolean;
  wordCount: number;
  viewCount: number;
}

export interface AdminSiteViewsSummary {
  todayDateKst: string;
  todayCount: number;
  yesterdayDateKst: string;
  yesterdayCount: number;
  vocabViewsById: Record<string, number>;
  linkSharedVocabs: AdminLinkSharedVocabSummary[];
}

async function getAuthHeaders(includeJson = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers["Content-Type"] = "application/json";
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers["Authorization"] = `Bearer ${session.access_token}`;
    }
  } catch {
    // Proceed unauthenticated if session lookup fails
  }
  return headers;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((payload as { error?: string })?.error || `Request failed (${res.status})`);
  }
  return payload as T;
}

export function formatKstTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    const formatted = new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
    return `${formatted} (KST)`;
  } catch {
    return iso;
  }
}

export function storeActiveShareToken(vocabId: string, token: string): void {
  if (!vocabId || !token) return;
  try {
    const raw = sessionStorage.getItem(SHARE_TOKENS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    parsed[vocabId] = token;
    sessionStorage.setItem(SHARE_TOKENS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors
  }
}

export function getActiveShareToken(vocabId: string | undefined): string | null {
  if (!vocabId) return null;
  try {
    const raw = sessionStorage.getItem(SHARE_TOKENS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, string>;
    return typeof parsed[vocabId] === "string" ? parsed[vocabId] : null;
  } catch {
    return null;
  }
}

export async function getPrivacySettings(): Promise<{ hideNameInSharedVocab: boolean }> {
  const headers = await getAuthHeaders(false);
  const res = await fetch("/api/analytics/privacy", { headers });
  return parseJsonResponse<{ hideNameInSharedVocab: boolean }>(res);
}

export async function updatePrivacySettings(
  hideNameInSharedVocab: boolean,
): Promise<{ hideNameInSharedVocab: boolean }> {
  const headers = await getAuthHeaders(true);
  const res = await fetch("/api/analytics/privacy", {
    method: "POST",
    headers,
    body: JSON.stringify({ hideNameInSharedVocab }),
  });
  return parseJsonResponse<{ hideNameInSharedVocab: boolean }>(res);
}

export async function recordSiteVisit(): Promise<{ counted: boolean; dateKst: string; todayCount: number } | null> {
  if (!navigator.onLine) return null;
  const headers = await getAuthHeaders(true);
  const res = await fetch("/api/analytics/site-visit", {
    method: "POST",
    headers,
    body: JSON.stringify({ deviceId: getDeviceId() }),
  });
  return parseJsonResponse<{ counted: boolean; dateKst: string; todayCount: number }>(res);
}

export async function recordSharedVocabView(
  vocabId: string,
  shareToken?: string | null,
): Promise<{ counted: boolean; viewCount?: number } | null> {
  if (!navigator.onLine || !vocabId) return null;
  const headers = await getAuthHeaders(true);
  const res = await fetch("/api/analytics/vocab-view", {
    method: "POST",
    headers,
    body: JSON.stringify({
      vocabId,
      deviceId: getDeviceId(),
      deviceName: getDeviceName(),
      shareToken: shareToken || undefined,
    }),
  });
  return parseJsonResponse<{ counted: boolean; viewCount?: number }>(res);
}

export async function getVocabViewStats(vocabId: string): Promise<VocabViewStats> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`/api/analytics/vocab-views/${encodeURIComponent(vocabId)}`, { headers });
  return parseJsonResponse<VocabViewStats>(res);
}

export async function getShareLinkStatus(vocabId: string): Promise<ShareLinkStatus> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`/api/share-links/status/${encodeURIComponent(vocabId)}`, { headers });
  return parseJsonResponse<ShareLinkStatus>(res);
}

export async function upsertShareLink(
  vocabId: string,
  enabled: boolean,
  regenerate = false,
): Promise<ShareLinkStatus> {
  const headers = await getAuthHeaders(true);
  const res = await fetch("/api/share-links", {
    method: "POST",
    headers,
    body: JSON.stringify({ vocabId, enabled, regenerate }),
  });
  return parseJsonResponse<ShareLinkStatus>(res);
}

export async function syncShareLinkIfActive(vocabId: string | undefined): Promise<void> {
  if (!vocabId || !navigator.onLine) return;
  try {
    const headers = await getAuthHeaders(true);
    if (!headers["Authorization"]) return;
    await fetch("/api/share-links/sync", {
      method: "POST",
      headers,
      body: JSON.stringify({ vocabId }),
    });
  } catch {
    // Non-blocking snapshot sync
  }
}

export async function resolveShareToken(token: string): Promise<{ vocabId: string; token: string } | null> {
  const res = await fetch(`/api/share-links/resolve/${encodeURIComponent(token)}`);
  if (res.status === 404) return null;
  return parseJsonResponse<{ vocabId: string; token: string }>(res);
}

export async function fetchLinkSharedVocabulary(
  vocabId: string,
  token: string,
): Promise<LinkSharedVocabularyBundle | null> {
  const res = await fetch(
    `/api/share-links/vocab/${encodeURIComponent(vocabId)}?token=${encodeURIComponent(token)}`,
  );
  if (res.status === 403 || res.status === 404) return null;
  return parseJsonResponse<LinkSharedVocabularyBundle>(res);
}

export async function getAdminSiteViews(): Promise<AdminSiteViewsSummary> {
  const headers = await getAuthHeaders(false);
  const res = await fetch("/api/analytics/admin/site-views", { headers });
  return parseJsonResponse<AdminSiteViewsSummary>(res);
}
