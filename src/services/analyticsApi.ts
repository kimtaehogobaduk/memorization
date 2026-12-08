import { supabase } from "@/integrations/supabase/client";
import { getDeviceId, getDeviceName } from "@/utils/deviceId";

// Share links, view counts and copy rules run in the app-api backend function so they work on the published site.
const APP_API_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/app-api`;

const SHARE_TOKENS_STORAGE_KEY = "amgi_share_tokens";
const CLONED_RESTRICTIONS_CACHE_KEY = "amgi_cloned_restrictions_v1";

export type SharePermission = "standard" | "restricted_copy" | "full";
export type ShareAccessScope = "anyone" | "invited";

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
  accessScope: ShareAccessScope;
  invitedEmails: string[];
  sharePermission: SharePermission;
  updatedAt: string | null;
}

export interface SharePolicyInfo {
  vocabId: string;
  sharePermission: SharePermission;
  isOwner: boolean;
  isPublic: boolean;
  linkEnabled: boolean;
  accessScope: ShareAccessScope;
}

export interface LinkSharedVocabularyBundle {
  vocabulary: Record<string, unknown>;
  chapters: Record<string, unknown>[];
  words: Record<string, unknown>[];
  sharePermission?: SharePermission;
  accessScope?: ShareAccessScope;
}

export type ShareAccessDeniedReason = "auth_required" | "not_invited" | "not_found";

export type ShareResolveDetailedResult =
  | {
      ok: true;
      data: {
        vocabId: string;
        token: string;
        sharePermission: SharePermission;
        accessScope: ShareAccessScope;
      };
    }
  | { ok: false; reason: ShareAccessDeniedReason; message?: string };

export type LinkSharedVocabDetailedResult =
  | { ok: true; data: LinkSharedVocabularyBundle }
  | { ok: false; reason: ShareAccessDeniedReason; message?: string };

export interface ClonedRestrictionEntry {
  permission: "restricted_copy" | "full";
  sourceVocabId: string;
}

export type ClonedRestrictionMap = Record<string, ClonedRestrictionEntry>;

export interface AdminLinkSharedVocabSummary {
  vocabId: string;
  ownerId: string;
  enabled: boolean;
  token?: string;
  accessScope?: ShareAccessScope;
  sharePermission?: SharePermission;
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
  const rawText = await res.text();
  let payload: unknown = null;
  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }
      throw new Error("서버에서 올바르지 않은 응답을 받았습니다. 페이지를 새로고침 후 다시 시도해 주세요.");
    }
  }
  if (!res.ok) {
    const errMsg =
      payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string"
        ? (payload as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  if (!payload || typeof payload !== "object") {
    throw new Error("서버 응답 데이터가 비어 있습니다.");
  }
  return payload as T;
}

function readCachedRestrictions(): ClonedRestrictionMap {
  try {
    const raw = localStorage.getItem(CLONED_RESTRICTIONS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as ClonedRestrictionMap) : {};
  } catch {
    return {};
  }
}

function writeCachedRestrictions(map: ClonedRestrictionMap): void {
  try {
    localStorage.setItem(CLONED_RESTRICTIONS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function cacheSingleClonedRestriction(
  clonedVocabId: string,
  entry: ClonedRestrictionEntry,
): void {
  if (!clonedVocabId) return;
  const current = readCachedRestrictions();
  current[clonedVocabId] = entry;
  writeCachedRestrictions(current);
}

export function getCachedVocabRestriction(vocabId: string | undefined): ClonedRestrictionEntry | null {
  if (!vocabId) return null;
  const current = readCachedRestrictions();
  return current[vocabId] || null;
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
  const res = await fetch(`${APP_API_BASE}/analytics/privacy`, { headers });
  return parseJsonResponse<{ hideNameInSharedVocab: boolean }>(res);
}

export async function updatePrivacySettings(
  hideNameInSharedVocab: boolean,
): Promise<{ hideNameInSharedVocab: boolean }> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`${APP_API_BASE}/analytics/privacy`, {
    method: "POST",
    headers,
    body: JSON.stringify({ hideNameInSharedVocab }),
  });
  return parseJsonResponse<{ hideNameInSharedVocab: boolean }>(res);
}

export async function recordSiteVisit(): Promise<{ counted: boolean; dateKst: string; todayCount: number } | null> {
  if (!navigator.onLine) return null;
  const headers = await getAuthHeaders(true);
  const res = await fetch(`${APP_API_BASE}/analytics/site-visit`, {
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
  const res = await fetch(`${APP_API_BASE}/analytics/vocab-view`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      vocabId,
      deviceId: getDeviceId(),
      deviceName: getDeviceName(),
      shareToken: shareToken || undefined,
    }),
  });
  if (res.status === 401 || res.status === 403) return null;
  return parseJsonResponse<{ counted: boolean; viewCount?: number }>(res);
}

export async function getVocabViewStats(vocabId: string): Promise<VocabViewStats> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`${APP_API_BASE}/analytics/vocab-views/${encodeURIComponent(vocabId)}`, {
    headers,
    cache: "no-store",
  });
  return parseJsonResponse<VocabViewStats>(res);
}

export async function getShareLinkStatus(vocabId: string): Promise<ShareLinkStatus> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`${APP_API_BASE}/share-links/status/${encodeURIComponent(vocabId)}`, {
    headers,
    cache: "no-store",
  });
  const data = await parseJsonResponse<ShareLinkStatus>(res);
  if (typeof data.enabled !== "boolean") {
    throw new Error("공유 링크 상태 응답이 올바르지 않습니다.");
  }
  return data;
}

export interface UpsertShareLinkOptions {
  regenerate?: boolean;
  accessScope?: ShareAccessScope;
  invitedEmails?: string[];
  sharePermission?: SharePermission;
}

export async function upsertShareLink(
  vocabId: string,
  enabled: boolean,
  options: boolean | UpsertShareLinkOptions = false,
): Promise<ShareLinkStatus> {
  const opts: UpsertShareLinkOptions = typeof options === "boolean" ? { regenerate: options } : options;
  const headers = await getAuthHeaders(true);
  const res = await fetch(`${APP_API_BASE}/share-links`, {
    method: "POST",
    headers,
    cache: "no-store",
    body: JSON.stringify({
      vocabId,
      enabled: Boolean(enabled),
      regenerate: Boolean(opts.regenerate),
      accessScope: opts.accessScope,
      invitedEmails: opts.invitedEmails,
      sharePermission: opts.sharePermission,
    }),
  });
  const data = await parseJsonResponse<ShareLinkStatus>(res);
  if (typeof data.enabled !== "boolean") {
    throw new Error("공유 설정 저장 응답이 올바르지 않습니다.");
  }
  return data;
}

export async function getSharePolicy(
  vocabId: string,
  shareToken?: string | null,
): Promise<SharePolicyInfo> {
  const headers = await getAuthHeaders(false);
  const tokenQuery = shareToken ? `?token=${encodeURIComponent(shareToken)}` : "";
  const res = await fetch(`${APP_API_BASE}/share-policy/${encodeURIComponent(vocabId)}${tokenQuery}`, {
    headers,
    cache: "no-store",
  });
  return parseJsonResponse<SharePolicyInfo>(res);
}

export async function updateSharePolicy(
  vocabId: string,
  sharePermission: SharePermission,
): Promise<{ vocabId: string; sharePermission: SharePermission; updatedAt: string }> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`${APP_API_BASE}/share-policy/${encodeURIComponent(vocabId)}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ sharePermission }),
  });
  return parseJsonResponse<{ vocabId: string; sharePermission: SharePermission; updatedAt: string }>(res);
}

export async function syncShareLinkIfActive(vocabId: string | undefined): Promise<void> {
  if (!vocabId || !navigator.onLine) return;
  try {
    const headers = await getAuthHeaders(true);
    if (!headers["Authorization"]) return;
    await fetch(`${APP_API_BASE}/share-links/sync`, {
      method: "POST",
      headers,
      body: JSON.stringify({ vocabId }),
    });
  } catch {
    // Non-blocking snapshot sync
  }
}

export async function resolveShareTokenDetailed(token: string): Promise<ShareResolveDetailedResult> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`${APP_API_BASE}/share-links/resolve/${encodeURIComponent(token)}`, { headers });
  const payload = await res.json().catch(() => ({})) as {
    vocabId?: string;
    token?: string;
    sharePermission?: SharePermission;
    accessScope?: ShareAccessScope;
    code?: string;
    error?: string;
  };

  if (res.status === 401 || payload.code === "AUTH_REQUIRED") {
    return { ok: false, reason: "auth_required", message: payload.error };
  }
  if (res.status === 403 || payload.code === "NOT_INVITED") {
    return { ok: false, reason: "not_invited", message: payload.error };
  }
  if (res.status === 404 || !res.ok || !payload.vocabId || !payload.token) {
    return { ok: false, reason: "not_found", message: payload.error };
  }

  return {
    ok: true,
    data: {
      vocabId: payload.vocabId,
      token: payload.token,
      sharePermission: payload.sharePermission || "standard",
      accessScope: payload.accessScope || "anyone",
    },
  };
}

export async function resolveShareToken(token: string): Promise<{ vocabId: string; token: string } | null> {
  const result = await resolveShareTokenDetailed(token);
  if (!result.ok) return null;
  return { vocabId: result.data.vocabId, token: result.data.token };
}

export async function fetchLinkSharedVocabularyDetailed(
  vocabId: string,
  token: string,
): Promise<LinkSharedVocabDetailedResult> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(
    `${APP_API_BASE}/share-links/vocab/${encodeURIComponent(vocabId)}?token=${encodeURIComponent(token)}`,
    { headers },
  );
  const payload = await res.json().catch(() => ({})) as Partial<LinkSharedVocabularyBundle> & {
    code?: string;
    error?: string;
  };

  if (res.status === 401 || payload.code === "AUTH_REQUIRED") {
    return { ok: false, reason: "auth_required", message: payload.error };
  }
  if (res.status === 403 && payload.code === "NOT_INVITED") {
    return { ok: false, reason: "not_invited", message: payload.error };
  }
  if (res.status === 403 || res.status === 404 || !res.ok || !payload.vocabulary) {
    return { ok: false, reason: "not_found", message: payload.error };
  }

  return {
    ok: true,
    data: {
      vocabulary: payload.vocabulary,
      chapters: payload.chapters || [],
      words: payload.words || [],
      sharePermission: payload.sharePermission || "standard",
      accessScope: payload.accessScope || "anyone",
    },
  };
}

export async function fetchLinkSharedVocabulary(
  vocabId: string,
  token: string,
): Promise<LinkSharedVocabularyBundle | null> {
  const result = await fetchLinkSharedVocabularyDetailed(vocabId, token);
  return result.ok ? result.data : null;
}

export async function registerClonedVocab(
  clonedVocabId: string,
  sourceVocabId: string,
  shareToken?: string | null,
): Promise<{ clonedVocabId: string; sourceVocabId: string; permission: "restricted_copy" | "full" }> {
  const headers = await getAuthHeaders(true);
  const res = await fetch(`${APP_API_BASE}/vocabularies/register-clone`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      clonedVocabId,
      sourceVocabId,
      shareToken: shareToken || undefined,
    }),
  });
  const data = await parseJsonResponse<{
    clonedVocabId: string;
    sourceVocabId: string;
    permission: "restricted_copy" | "full";
  }>(res);
  cacheSingleClonedRestriction(clonedVocabId, {
    permission: data.permission,
    sourceVocabId: data.sourceVocabId,
  });
  return data;
}

export async function getMyClonedRestrictions(localIds: string[] = []): Promise<ClonedRestrictionMap> {
  const cached = readCachedRestrictions();
  if (!navigator.onLine) return cached;
  try {
    const headers = await getAuthHeaders(false);
    const localQuery =
      localIds.length > 0 ? `?localIds=${encodeURIComponent(localIds.join(","))}` : "";
    const res = await fetch(`${APP_API_BASE}/vocabularies/restrictions${localQuery}`, { headers });
    if (!res.ok) return cached;
    const payload = (await res.json()) as { restrictions?: ClonedRestrictionMap };
    const serverMap = payload.restrictions || {};
    const merged: ClonedRestrictionMap = { ...cached, ...serverMap };
    writeCachedRestrictions(merged);
    return merged;
  } catch {
    return cached;
  }
}

export async function getVocabRestriction(
  vocabId: string | undefined,
): Promise<ClonedRestrictionEntry | null> {
  if (!vocabId) return null;
  const cached = getCachedVocabRestriction(vocabId);
  if (!navigator.onLine) return cached;
  try {
    const headers = await getAuthHeaders(false);
    const res = await fetch(`${APP_API_BASE}/vocabularies/restriction/${encodeURIComponent(vocabId)}`, {
      headers,
    });
    if (!res.ok) return cached;
    const payload = (await res.json()) as {
      permission?: "restricted_copy" | "full" | null;
      sourceVocabId?: string | null;
    };
    if (!payload.permission || !payload.sourceVocabId) {
      return cached;
    }
    const entry: ClonedRestrictionEntry = {
      permission: payload.permission,
      sourceVocabId: payload.sourceVocabId,
    };
    cacheSingleClonedRestriction(vocabId, entry);
    return entry;
  } catch {
    return cached;
  }
}

export async function getAdminSiteViews(): Promise<AdminSiteViewsSummary> {
  const headers = await getAuthHeaders(false);
  const res = await fetch(`${APP_API_BASE}/analytics/admin/site-views`, { headers });
  return parseJsonResponse<AdminSiteViewsSummary>(res);
}
