import { supabase } from "@/integrations/supabase/client";
import { getOfflineVocabularyBundle } from "@/services/offlineVocabularyService";
import { fetchLinkSharedVocabulary, getActiveShareToken } from "@/services/analyticsApi";
import { isLocalVocab, loadLocalChapters, loadLocalVocabulary } from "@/utils/localVocabHelper";
import { formatChapterSummary, normalizeChapterKey, parseChapterIds } from "@/lib/chapterFilter";

export type QuizSessionType =
  | "multiple"
  | "writing"
  | "matching"
  | "random"
  | "ai"
  | "sentence";

export interface QuizSessionWord {
  id: string;
  word: string;
  meaning: string;
  part_of_speech?: string | null;
  vocabulary_id?: string | null;
}

export interface QuizSessionRandomPlanItem {
  word: QuizSessionWord;
  type: "multiple" | "writing";
  questionDirection: "word-to-meaning" | "meaning-to-word";
}

export interface QuizSessionMatchPair {
  id: string;
  word: QuizSessionWord;
  matched: boolean;
}

export interface QuizSessionAIQuestion {
  id: string;
  wordId: string;
  word?: string;
  meaning?: string;
  vocabularyId?: string | null;
  type: string;
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizSessionAIResultItem {
  question: QuizSessionAIQuestion;
  selectedIndex: number;
  isCorrect: boolean;
}

export interface ActiveQuizSession {
  version: 1;
  scopeKey: string;
  userKey: string;
  quizType: QuizSessionType;
  vocabId: string | null;
  vocabIds: string[];
  isMultiVocab: boolean;
  vocabularyName: string;
  chapterId: string | null;
  chapterName: string | null;
  resumeUrl: string;
  updatedAt: number;

  totalCount: number;
  answeredCount: number;
  score: number;
  incorrectWords: QuizSessionWord[];
  elapsedSeconds: number;
  questionTimer?: number;
  pendingCompletion?: boolean;

  // multiple / writing / random / sentence
  words?: QuizSessionWord[];
  currentIndex?: number;
  choices?: string[];
  userAnswer?: string;
  sentence?: string;
  sentenceResult?: { correct: boolean; reason: string } | null;

  // random
  plan?: QuizSessionRandomPlanItem[];

  // matching
  dynamicMode?: boolean;
  currentPage?: number;
  leftPairs?: QuizSessionMatchPair[];
  rightPairs?: QuizSessionMatchPair[];
  dynLeft?: QuizSessionWord[];
  dynRight?: QuizSessionWord[];
  dynUsedIds?: string[];
  dynFinished?: boolean;

  // ai
  aiQuestions?: QuizSessionAIQuestion[];
  aiResults?: QuizSessionAIResultItem[];
  aiDifficulty?: string;
}

const STORAGE_PREFIX = "amgijunsek_active_quiz_v1_";
const MAX_SESSIONS_PER_USER = 5;
export const QUIZ_SESSIONS_CHANGED_EVENT = "quiz-sessions-changed";

export function getQuizUserKey(userId?: string | null): string {
  return userId || "guest";
}

function getStorageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}${getQuizUserKey(userId)}`;
}

export function buildQuizScopeKey(params: {
  quizType: QuizSessionType;
  vocabIds: Array<string | undefined>;
  chapterId?: string | null;
  isRetry?: boolean;
  incorrectIds?: string[];
  variant?: string;
}): string {
  const cleanIds = params.vocabIds.filter((v): v is string => Boolean(v)).sort();
  const retryPart = params.isRetry && params.incorrectIds?.length
    ? `retry:${[...params.incorrectIds].sort().join(",")}`
    : "normal";
  return [
    params.quizType,
    cleanIds.join(","),
    normalizeChapterKey(params.chapterId),
    retryPart,
    params.variant || "default",
  ].join("|");
}

function readSessions(userId?: string | null): ActiveQuizSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is ActiveQuizSession =>
        Boolean(s && s.version === 1 && s.scopeKey && s.resumeUrl && s.totalCount > 0),
    );
  } catch {
    return [];
  }
}

function writeSessions(userId: string | null | undefined, sessions: ActiveQuizSession[]): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId);
    if (sessions.length === 0) {
      localStorage.removeItem(key);
    } else {
      const trimmed = [...sessions]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_SESSIONS_PER_USER);
      localStorage.setItem(key, JSON.stringify(trimmed));
    }
    window.dispatchEvent(new CustomEvent(QUIZ_SESSIONS_CHANGED_EVENT));
  } catch {
    // Ignore storage quota / privacy errors gracefully
  }
}

export function saveActiveQuizSession(
  userId: string | null | undefined,
  session: ActiveQuizSession,
): void {
  const existing = readSessions(userId).filter((s) => s.scopeKey !== session.scopeKey);
  existing.unshift({ ...session, userKey: getQuizUserKey(userId), updatedAt: Date.now() });
  writeSessions(userId, existing);
}

export function getActiveQuizSession(
  userId: string | null | undefined,
  scopeKey: string,
): ActiveQuizSession | null {
  return readSessions(userId).find((s) => s.scopeKey === scopeKey) || null;
}

export function getAllActiveQuizSessions(userId?: string | null): ActiveQuizSession[] {
  return readSessions(userId).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getMostRecentActiveQuizSession(userId?: string | null): ActiveQuizSession | null {
  const all = getAllActiveQuizSessions(userId);
  return all[0] || null;
}

export function findActiveQuizSessionForVocab(
  userId: string | null | undefined,
  vocabId: string,
  chapterId?: string | null,
): ActiveQuizSession | null {
  const all = getAllActiveQuizSessions(userId);
  const targetChapterKey = chapterId ? normalizeChapterKey(chapterId) : null;
  return (
    all.find(
      (s) =>
        !s.isMultiVocab &&
        s.vocabId === vocabId &&
        (!targetChapterKey || normalizeChapterKey(s.chapterId) === targetChapterKey),
    ) || null
  );
}

export function findActiveQuizSessionForMultiVocab(
  userId: string | null | undefined,
  vocabIds: string[],
): ActiveQuizSession | null {
  const target = [...vocabIds].filter(Boolean).sort().join(",");
  if (!target) return null;
  const all = getAllActiveQuizSessions(userId);
  return (
    all.find(
      (s) =>
        s.isMultiVocab &&
        [...s.vocabIds].filter(Boolean).sort().join(",") === target,
    ) || null
  );
}

export function clearActiveQuizSession(
  userId: string | null | undefined,
  scopeKey: string,
): void {
  const remaining = readSessions(userId).filter((s) => s.scopeKey !== scopeKey);
  writeSessions(userId, remaining);
}

export function clearActiveQuizSessionsForVocabAndType(
  userId: string | null | undefined,
  quizType: QuizSessionType,
  vocabIds: string[],
  chapterId?: string | null,
): void {
  const targetIds = [...vocabIds].filter(Boolean).sort().join(",");
  const targetChapterKey = normalizeChapterKey(chapterId);
  const remaining = readSessions(userId).filter((s) => {
    const sameType = s.quizType === quizType;
    const sameVocabs = [...s.vocabIds].filter(Boolean).sort().join(",") === targetIds;
    const sameChapter = normalizeChapterKey(s.chapterId) === targetChapterKey;
    return !(sameType && sameVocabs && sameChapter);
  });
  writeSessions(userId, remaining);
}

export function getQuizTypeLabel(quizType: QuizSessionType): string {
  switch (quizType) {
    case "multiple":
      return "객관식 퀴즈";
    case "writing":
      return "주관식 퀴즈";
    case "matching":
      return "단어 짝짓기";
    case "random":
      return "랜덤 퀴즈";
    case "ai":
      return "AI 퀴즈";
    case "sentence":
      return "문장 작성 퀴즈";
  }
}

export interface QuizSessionStats {
  totalCount: number;
  answeredCount: number;
  currentStepDisplay: number;
  progressPercent: number;
  correctCount: number;
  wrongCount: number;
  wrongRate: number;
  accuracyRate: number;
}

export function getQuizSessionStats(session: ActiveQuizSession): QuizSessionStats {
  const totalCount = Math.max(1, session.totalCount || 1);
  const correctCount = Math.max(0, session.score || 0);
  const wrongCount =
    session.quizType === "ai" && session.aiResults
      ? session.aiResults.filter((r) => !r.isCorrect).length
      : session.incorrectWords?.length || 0;

  if (session.quizType === "matching") {
    const matchedCount = Math.min(totalCount, correctCount);
    const attempts = matchedCount + wrongCount;
    const wrongRate = attempts > 0 ? Math.round((wrongCount / attempts) * 100) : 0;
    const accuracyRate = attempts > 0 ? Math.round((matchedCount / attempts) * 100) : 0;
    const progressPercent = Math.min(100, Math.round((matchedCount / totalCount) * 100));
    return {
      totalCount,
      answeredCount: matchedCount,
      currentStepDisplay: matchedCount,
      progressPercent,
      correctCount: matchedCount,
      wrongCount,
      wrongRate,
      accuracyRate,
    };
  }

  const answeredCount = Math.min(totalCount, Math.max(0, session.answeredCount || 0));
  const currentStepDisplay = Math.min(totalCount, (session.currentIndex ?? 0) + 1);
  const progressPercent = Math.min(100, Math.round((answeredCount / totalCount) * 100));
  const wrongRate = answeredCount > 0 ? Math.round((wrongCount / answeredCount) * 100) : 0;
  const accuracyRate = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  return {
    totalCount,
    answeredCount,
    currentStepDisplay,
    progressPercent,
    correctCount,
    wrongCount,
    wrongRate,
    accuracyRate,
  };
}

export function formatQuizDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export async function resolveVocabDisplayInfo(
  userId: string | null | undefined,
  vocabIds: string[],
  chapterId?: string | null,
): Promise<{ vocabularyName: string; chapterName: string | null }> {
  const cleanIds = vocabIds.filter(Boolean);
  if (cleanIds.length === 0) {
    return { vocabularyName: "단어장", chapterName: null };
  }

  if (cleanIds.length > 1) {
    const names: string[] = [];
    for (const vid of cleanIds) {
      if (isLocalVocab(vid)) {
        const local = loadLocalVocabulary(vid);
        if (local?.name) names.push(local.name);
      } else if (userId) {
        const cached = await getOfflineVocabularyBundle(userId, vid).catch(() => null);
        if (cached?.vocabulary?.name) names.push(cached.vocabulary.name);
      }
    }
    if (names.length < cleanIds.length && navigator.onLine) {
      try {
        const remoteIds = cleanIds.filter((vid) => !isLocalVocab(vid));
        if (remoteIds.length > 0) {
          const { data } = await supabase
            .from("vocabularies")
            .select("name")
            .in("id", remoteIds);
          if (data && data.length > 0) {
            return {
              vocabularyName: `${data.map((v) => v.name).slice(0, 2).join(", ")}${data.length > 2 ? ` 외 ${data.length - 2}개` : ""}`,
              chapterName: null,
            };
          }
        }
      } catch {
        // Fallback below
      }
    }
    return {
      vocabularyName:
        names.length > 0
          ? `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` 외 ${names.length - 2}개` : ""}`
          : `${cleanIds.length}개 단어장 통합`,
      chapterName: null,
    };
  }

  const singleId = cleanIds[0];
  const chapterIds = parseChapterIds(chapterId);
  let vocabularyName = "단어장";
  let chapterName: string | null = null;

  if (isLocalVocab(singleId)) {
    const local = loadLocalVocabulary(singleId);
    if (local?.name) vocabularyName = local.name;
    if (chapterIds.length > 0) {
      chapterName = formatChapterSummary(loadLocalChapters(singleId), chapterIds);
    }
    return { vocabularyName, chapterName };
  }

  if (userId) {
    try {
      const cached = await getOfflineVocabularyBundle(userId, singleId);
      if (cached?.vocabulary?.name) {
        vocabularyName = cached.vocabulary.name;
      }
      if (chapterIds.length > 0 && Array.isArray(cached?.chapters)) {
        chapterName = formatChapterSummary(
          cached.chapters.map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })),
          chapterIds,
        );
      }
    } catch {
      // Ignore cache failure
    }
  }

  if (navigator.onLine && (vocabularyName === "단어장" || (chapterIds.length > 0 && !chapterName))) {
    try {
      const [{ data: vocab }, chapterRes] = await Promise.all([
        supabase.from("vocabularies").select("name").eq("id", singleId).maybeSingle(),
        chapterIds.length > 0
          ? supabase.from("chapters").select("id, name").in("id", chapterIds).order("order_index", { ascending: true })
          : Promise.resolve({ data: null }),
      ]);
      if (vocab?.name) vocabularyName = vocab.name;
      if (Array.isArray(chapterRes?.data) && chapterRes.data.length > 0) {
        chapterName = formatChapterSummary(chapterRes.data, chapterIds);
      }
    } catch {
      // Ignore network error
    }
  }

  if (navigator.onLine && vocabularyName === "단어장") {
    const shareToken = getActiveShareToken(singleId);
    if (shareToken) {
      const bundle = await fetchLinkSharedVocabulary(singleId, shareToken).catch(() => null);
      if (bundle?.vocabulary?.name) {
        vocabularyName = String(bundle.vocabulary.name);
      }
      if (chapterIds.length > 0 && !chapterName && Array.isArray(bundle?.chapters)) {
        chapterName = formatChapterSummary(
          bundle.chapters.map((c) => ({ id: String(c.id ?? ""), name: String(c.name ?? "") })),
          chapterIds,
        );
      }
    }
  }

  return { vocabularyName, chapterName };
}
