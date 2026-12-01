export type SharedQuizType = "multiple" | "writing" | "matching" | "random" | "ai" | "sentence";
export type SharedQuestionType = "word-to-meaning" | "meaning-to-word";
export type SharedAiDifficulty = "하" | "중" | "상" | "극상";

export interface SharedQuizDefaults {
  quizType: SharedQuizType;
  questionType: SharedQuestionType;
  choiceCount: number;
  questionCount: number | null;
  isRandomOrder: boolean;
  answerDelay: number;
  aiDifficulty: SharedAiDifficulty;
  aiCustomRequest: string;
  dynamicMatching: boolean;
}

const PREFIX = "__quiz_defaults__:";
const USER_PREF_KEY_PREFIX = "shared_quiz_user_prefs_v1:";

export const DEFAULT_SHARED_QUIZ_SETTINGS: SharedQuizDefaults = {
  quizType: "multiple",
  questionType: "meaning-to-word",
  choiceCount: 4,
  questionCount: null,
  isRandomOrder: true,
  answerDelay: 2,
  aiDifficulty: "중",
  aiCustomRequest: "",
  dynamicMatching: false,
};

const VALID_QUIZ_TYPES = new Set<SharedQuizType>([
  "multiple",
  "writing",
  "matching",
  "random",
  "ai",
  "sentence",
]);

const VALID_AI_DIFFICULTIES = new Set<SharedAiDifficulty>(["하", "중", "상", "극상"]);

export function sanitizeSharedQuizDefaults(raw: Partial<SharedQuizDefaults> | null | undefined): SharedQuizDefaults {
  const r = raw || {};
  const quizType: SharedQuizType = VALID_QUIZ_TYPES.has(r.quizType as SharedQuizType)
    ? (r.quizType as SharedQuizType)
    : DEFAULT_SHARED_QUIZ_SETTINGS.quizType;

  const questionType: SharedQuestionType =
    r.questionType === "word-to-meaning" || r.questionType === "meaning-to-word"
      ? r.questionType
      : DEFAULT_SHARED_QUIZ_SETTINGS.questionType;

  const parsedChoices = Number(r.choiceCount);
  const choiceCount = Number.isFinite(parsedChoices)
    ? Math.min(6, Math.max(3, Math.round(parsedChoices)))
    : DEFAULT_SHARED_QUIZ_SETTINGS.choiceCount;

  const parsedQCount = r.questionCount === null || r.questionCount === undefined
    ? null
    : Number(r.questionCount);
  const questionCount =
    parsedQCount !== null && Number.isFinite(parsedQCount) && parsedQCount >= 1
      ? Math.floor(parsedQCount)
      : null;

  const isRandomOrder =
    typeof r.isRandomOrder === "boolean"
      ? r.isRandomOrder
      : DEFAULT_SHARED_QUIZ_SETTINGS.isRandomOrder;

  const parsedDelay = Number(r.answerDelay);
  const answerDelay = Number.isFinite(parsedDelay)
    ? Math.min(3, Math.max(1.5, Math.round(parsedDelay * 2) / 2))
    : DEFAULT_SHARED_QUIZ_SETTINGS.answerDelay;

  const aiDifficulty: SharedAiDifficulty = VALID_AI_DIFFICULTIES.has(r.aiDifficulty as SharedAiDifficulty)
    ? (r.aiDifficulty as SharedAiDifficulty)
    : DEFAULT_SHARED_QUIZ_SETTINGS.aiDifficulty;

  const aiCustomRequest = typeof r.aiCustomRequest === "string" ? r.aiCustomRequest.slice(0, 500) : "";
  const dynamicMatching = typeof r.dynamicMatching === "boolean" ? r.dynamicMatching : false;

  return {
    quizType,
    questionType,
    choiceCount,
    questionCount,
    isRandomOrder,
    answerDelay,
    aiDifficulty,
    aiCustomRequest,
    dynamicMatching,
  };
}

export function parseSharedQuizDefaults(encoded: string | null | undefined): SharedQuizDefaults | null {
  if (!encoded || typeof encoded !== "string" || !encoded.startsWith(PREFIX)) {
    return null;
  }
  try {
    const parsed = JSON.parse(encoded.slice(PREFIX.length));
    if (!parsed || typeof parsed !== "object") return null;
    return sanitizeSharedQuizDefaults(parsed);
  } catch {
    return null;
  }
}

export function encodeSharedQuizDefaults(
  defaults: SharedQuizDefaults | null,
  existingRaw?: string | null,
): string | null {
  if (!defaults) {
    if (existingRaw && !existingRaw.startsWith(PREFIX)) {
      return existingRaw;
    }
    return null;
  }
  return `${PREFIX}${JSON.stringify(sanitizeSharedQuizDefaults(defaults))}`;
}

function getUserPrefStorageKey(userId: string | undefined, vocabId: string): string {
  return `${USER_PREF_KEY_PREFIX}${userId || "guest"}:${vocabId}`;
}

export function getUserQuizPrefsForVocab(
  userId: string | undefined,
  vocabId: string,
): SharedQuizDefaults | null {
  try {
    const raw = localStorage.getItem(getUserPrefStorageKey(userId, vocabId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return sanitizeSharedQuizDefaults(parsed);
  } catch {
    return null;
  }
}

export function saveUserQuizPrefsForVocab(
  userId: string | undefined,
  vocabId: string,
  prefs: SharedQuizDefaults,
): void {
  try {
    localStorage.setItem(
      getUserPrefStorageKey(userId, vocabId),
      JSON.stringify(sanitizeSharedQuizDefaults(prefs)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearUserQuizPrefsForVocab(userId: string | undefined, vocabId: string): void {
  try {
    localStorage.removeItem(getUserPrefStorageKey(userId, vocabId));
  } catch {
    // Ignore storage errors
  }
}

export function areQuizDefaultsEqual(a: SharedQuizDefaults, b: SharedQuizDefaults): boolean {
  return (
    a.quizType === b.quizType &&
    a.questionType === b.questionType &&
    a.choiceCount === b.choiceCount &&
    (a.questionCount ?? null) === (b.questionCount ?? null) &&
    a.isRandomOrder === b.isRandomOrder &&
    a.answerDelay === b.answerDelay &&
    a.aiDifficulty === b.aiDifficulty &&
    a.aiCustomRequest === b.aiCustomRequest &&
    a.dynamicMatching === b.dynamicMatching
  );
}
