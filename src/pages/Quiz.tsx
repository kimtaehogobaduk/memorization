import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Brain, CheckSquare, Edit3, Grid3x3, Printer, Sparkles, PenLine, RotateCcw, Save, SlidersHorizontal, Star, Layers } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isLocalVocab, loadLocalWords, loadLocalVocabulary, loadLocalChapters, getLocalSettings } from "@/utils/localVocabHelper";
import { getOfflineVocabularyBundle, getOfflineWords, mutateVocabularyData } from "@/services/offlineVocabularyService";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { exportQuizTestPaper } from "@/lib/quizTestPaper";
import { QUIZ_ENCOURAGEMENT_MESSAGES, pickInitialMessageIndex } from "@/lib/studyMessages";
import { ResumeQuizBanner } from "@/components/ResumeQuizBanner";
import { clearActiveQuizSessionsForVocabAndType } from "@/lib/quizSessionStorage";
import { studyNotes } from "@/lib/studyNotes";
import {
  filterWordsByChapters,
  formatChapterSummary,
  normalizeChapterKey,
  parseChapterIdsFromSearchParams,
  serializeChapterIds,
} from "@/lib/chapterFilter";
import {
  fetchLinkSharedVocabulary,
  getActiveShareToken,
  getCachedVocabRestriction,
  getShareLinkStatus,
  getSharePolicy,
  getVocabRestriction,
  storeActiveShareToken,
  syncShareLinkIfActive,
} from "@/services/analyticsApi";
import {
  areQuizDefaultsEqual,
  clearUserQuizPrefsForVocab,
  DEFAULT_SHARED_QUIZ_SETTINGS,
  encodeSharedQuizDefaults,
  getUserQuizPrefsForVocab,
  parseSharedQuizDefaults,
  saveUserQuizPrefsForVocab,
  type SharedQuizDefaults,
} from "@/lib/sharedQuizDefaults";

const Quiz = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const [vocabularyName, setVocabularyName] = useState("");
  const [chapters, setChapters] = useState<Array<{ id: string; name: string; order_index?: number }>>([]);
  const [allWordsMeta, setAllWordsMeta] = useState<Array<{ id: string; chapter_id: string | null }>>([]);
  const [favTempCount, setFavTempCount] = useState(0);
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>(() =>
    parseChapterIdsFromSearchParams(searchParams),
  );

  // Quiz settings
  const [quizType, setQuizType] = useState<"multiple" | "writing" | "matching" | "random" | "ai" | "sentence">("multiple");
  const [questionType, setQuestionType] = useState<"word-to-meaning" | "meaning-to-word">("meaning-to-word");
  const [choiceCount, setChoiceCount] = useState(4);
  const [questionCount, setQuestionCount] = useState<number | "">("");
  const [isRandomOrder, setIsRandomOrder] = useState(true);
  const [answerDelay, setAnswerDelay] = useState([2]);
  const [aiDifficulty, setAiDifficulty] = useState<string>("중");
  const [aiCustomRequest, setAiCustomRequest] = useState("");
  const [dynamicMatching, setDynamicMatching] = useState(false);

  // Shared vocabulary quiz defaults state
  const [isSharedVocab, setIsSharedVocab] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [canExportPaper, setCanExportPaper] = useState(true);
  const [existingCoverImageUrl, setExistingCoverImageUrl] = useState<string | null>(null);
  const [creatorDefaults, setCreatorDefaults] = useState<SharedQuizDefaults | null>(null);
  const [hasUserOverride, setHasUserOverride] = useState(false);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const [encouragementIndex, setEncouragementIndex] = useState(() =>
    pickInitialMessageIndex(QUIZ_ENCOURAGEMENT_MESSAGES.length, "quiz_encouragement_idx"),
  );

  const favoritesOnly = searchParams.get("favoritesOnly") === "true";

  const urlChapterKey = normalizeChapterKey(parseChapterIdsFromSearchParams(searchParams));
  useEffect(() => {
    const fromUrl = parseChapterIdsFromSearchParams(searchParams);
    setSelectedChapterIds((prev) =>
      normalizeChapterKey(prev) === normalizeChapterKey(fromUrl) ? prev : fromUrl,
    );
  }, [urlChapterKey, searchParams]);

  const orderedSelectedChapterIds = useMemo(() => {
    if (chapters.length === 0) return selectedChapterIds;
    return chapters.filter((ch) => selectedChapterIds.includes(ch.id)).map((ch) => ch.id);
  }, [chapters, selectedChapterIds]);

  const chapterParam = useMemo(
    () => serializeChapterIds(orderedSelectedChapterIds),
    [orderedSelectedChapterIds],
  );

  const chapterName = useMemo(
    () => formatChapterSummary(chapters, orderedSelectedChapterIds) || "",
    [chapters, orderedSelectedChapterIds],
  );

  const chapterWordCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of allWordsMeta) {
      if (w.chapter_id) {
        counts.set(w.chapter_id, (counts.get(w.chapter_id) || 0) + 1);
      }
    }
    return counts;
  }, [allWordsMeta]);

  const favoriteIdSet = useMemo(
    () => (favoritesOnly && id && id !== "favorites" ? studyNotes.getFavoriteIdsForVocabularies([id]) : null),
    [favoritesOnly, id],
  );

  const wordCount = useMemo(() => {
    if (id === "favorites") return favTempCount;
    let scoped = orderedSelectedChapterIds.length > 0
      ? filterWordsByChapters(allWordsMeta, orderedSelectedChapterIds)
      : allWordsMeta;
    if (favoriteIdSet) {
      scoped = scoped.filter((w) => favoriteIdSet.has(w.id));
    }
    return scoped.length;
  }, [id, favTempCount, allWordsMeta, orderedSelectedChapterIds, favoriteIdSet]);

  useEffect(() => {
    setQuestionCount((prev) => {
      if (prev === "") return prev;
      if (wordCount <= 0) return "";
      return Math.min(prev, wordCount);
    });
  }, [wordCount]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setEncouragementIndex((prev) => (prev + 1) % QUIZ_ENCOURAGEMENT_MESSAGES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const getCurrentQuizSettings = (): SharedQuizDefaults => ({
    quizType,
    questionType,
    choiceCount,
    questionCount: questionCount === "" ? null : Number(questionCount),
    isRandomOrder,
    answerDelay: answerDelay[0],
    aiDifficulty: aiDifficulty as SharedQuizDefaults["aiDifficulty"],
    aiCustomRequest,
    dynamicMatching,
  });

  const applyQuizSettings = (settings: SharedQuizDefaults, maxWords: number, fallbackDelay: number) => {
    const safeQuizType = !navigator.onLine && (settings.quizType === "ai" || settings.quizType === "sentence")
      ? "multiple"
      : settings.quizType;
    setQuizType(safeQuizType);
    setQuestionType(settings.questionType);
    setChoiceCount(settings.choiceCount);
    if (settings.questionCount !== null && maxWords > 0) {
      setQuestionCount(Math.min(settings.questionCount, maxWords));
    } else {
      setQuestionCount("");
    }
    setIsRandomOrder(settings.isRandomOrder);
    setAnswerDelay([settings.answerDelay || fallbackDelay]);
    setAiDifficulty(settings.aiDifficulty);
    setAiCustomRequest(settings.aiCustomRequest);
    setDynamicMatching(settings.dynamicMatching);
  };

  useEffect(() => {
    if (id && !authLoading) {
      initializeQuizPage();
    }
  }, [id, favoritesOnly, authLoading, user?.id]);

  const fetchUserAnswerDelay = async (): Promise<number> => {
    if (!user) {
      const local = getLocalSettings();
      return local.answer_reveal_delay || 2;
    }
    try {
      const { data } = await supabase
        .from("user_settings")
        .select("answer_reveal_delay")
        .eq("user_id", user.id)
        .single();

      if (data && data.answer_reveal_delay) {
        return data.answer_reveal_delay;
      }
    } catch (error) {
      console.error("Error loading user settings:", error);
    }
    return 2;
  };

  const updateSelectedChapters = (nextIds: string[]) => {
    const ordered = chapters.length > 0
      ? chapters.filter((ch) => nextIds.includes(ch.id)).map((ch) => ch.id)
      : Array.from(new Set(nextIds));
    setSelectedChapterIds(ordered);
    const serialized = serializeChapterIds(ordered);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("chapters");
      if (serialized) {
        next.set("chapter", serialized);
      } else {
        next.delete("chapter");
      }
      return next;
    }, { replace: true });
  };

  const toggleChapterSelection = (chId: string) => {
    const exists = orderedSelectedChapterIds.includes(chId);
    const nextIds = exists
      ? orderedSelectedChapterIds.filter((cid) => cid !== chId)
      : [...orderedSelectedChapterIds, chId];
    updateSelectedChapters(nextIds);
  };

  const computeScopedWordCount = (
    wordsList: Array<{ id: string; chapter_id: string | null }>,
    chapterIdsScope: string[],
    favSet: Set<string> | null,
  ) => {
    let scoped = chapterIdsScope.length > 0 ? filterWordsByChapters(wordsList, chapterIdsScope) : wordsList;
    if (favSet) {
      scoped = scoped.filter((w) => favSet.has(w.id));
    }
    return scoped.length;
  };

  const initializeQuizPage = async () => {
    const userDelay = await fetchUserAnswerDelay();
    setAnswerDelay([userDelay]);
    const initialChapterIds = parseChapterIdsFromSearchParams(searchParams);

    try {
      if (id === "favorites") {
        let favWords: Array<{ id?: string }> = [];
        try {
          const tempRaw = localStorage.getItem("temp_quiz_words");
          favWords = tempRaw ? JSON.parse(tempRaw) : [];
        } catch {
          favWords = [];
        }
        if (!Array.isArray(favWords) || favWords.length === 0) {
          favWords = studyNotes.getFavorites();
        }
        setVocabularyName("즐겨찾기 단어 모음");
        setChapters([]);
        setAllWordsMeta([]);
        setFavTempCount(favWords.length);
        setIsSharedVocab(false);
        setIsOwner(false);
        setCanExportPaper(true);
        setCreatorDefaults(null);
        return;
      }

      if (isLocalVocab(id)) {
        const vocab = loadLocalVocabulary(id!);
        if (vocab) setVocabularyName(vocab.name);
        const localChapters = loadLocalChapters(id!)
          .map((c) => ({ id: c.id, name: c.name, order_index: c.order_index }))
          .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
        setChapters(localChapters);
        const wordsMeta = loadLocalWords(id!).map((w) => ({
          id: w.id,
          chapter_id: w.chapter_id ?? null,
        }));
        setAllWordsMeta(wordsMeta);
        setIsSharedVocab(false);
        setIsOwner(false);
        setCanExportPaper(vocab?.share_restriction !== "restricted_copy");
        setCreatorDefaults(null);
        return;
      }

      const loadFromOffline = async (): Promise<boolean> => {
        if (!user || !id) return false;
        const cached = await getOfflineVocabularyBundle(user.id, id);
        if (!cached) return false;
        setVocabularyName(cached.vocabulary.name);
        const offlineChapters = Array.isArray(cached.chapters)
          ? [...cached.chapters]
              .map((c) => ({ id: c.id, name: c.name, order_index: c.order_index }))
              .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
          : [];
        setChapters(offlineChapters);
        const offlineWords = await getOfflineWords(user.id, [id]);
        const wordsMeta = offlineWords.map((w) => ({
          id: w.id,
          chapter_id: w.chapter_id ?? null,
        }));
        setAllWordsMeta(wordsMeta);
        const favIds = favoritesOnly ? studyNotes.getFavoriteIdsForVocabularies([id]) : null;
        const validChapterIds = offlineChapters
          .filter((c) => initialChapterIds.includes(c.id))
          .map((c) => c.id);
        const count = computeScopedWordCount(wordsMeta, validChapterIds, favIds);
        const shared = Boolean(cached.vocabulary.is_public);
        setIsSharedVocab(shared);
        const offlineOwnerMatch = cached.vocabulary.user_id === user.id;
        setIsOwner(offlineOwnerMatch);
        setCanExportPaper(
          offlineOwnerMatch ? getCachedVocabRestriction(id)?.permission !== "restricted_copy" : false,
        );
        setExistingCoverImageUrl(cached.vocabulary.cover_image_url ?? null);
        if (shared) {
          const parsedCreator = parseSharedQuizDefaults(cached.vocabulary.cover_image_url);
          setCreatorDefaults(parsedCreator);
          const userPrefs = getUserQuizPrefsForVocab(user.id, id);
          setHasUserOverride(Boolean(userPrefs));
          if (userPrefs) {
            applyQuizSettings(userPrefs, count, userDelay);
          } else if (parsedCreator) {
            applyQuizSettings(parsedCreator, count, userDelay);
          }
        }
        return true;
      };

      if (!navigator.onLine && await loadFromOffline()) return;

      const shareTokenParam = searchParams.get("shareToken");
      if (shareTokenParam && id) {
        storeActiveShareToken(id, shareTokenParam);
      }
      const activeShareToken = shareTokenParam || getActiveShareToken(id);

      const { data: vocab } = await supabase
        .from("vocabularies")
        .select("name, user_id, is_public, cover_image_url")
        .eq("id", id)
        .maybeSingle();

      if (vocab) {
        setVocabularyName(vocab.name);
        setExistingCoverImageUrl(vocab.cover_image_url ?? null);
        setIsOwner(Boolean(user?.id && vocab.user_id === user.id));

        const [{ data: chaptersData }, { data: wordsMetaData }] = await Promise.all([
          supabase
            .from("chapters")
            .select("id, name, order_index")
            .eq("vocabulary_id", id)
            .order("order_index", { ascending: true }),
          supabase
            .from("words")
            .select("id, chapter_id")
            .eq("vocabulary_id", id),
        ]);

        const loadedChapters = (chaptersData || []).map((c) => ({
          id: c.id,
          name: c.name,
          order_index: c.order_index ?? 0,
        }));
        const loadedWordsMeta = (wordsMetaData || []).map((w) => ({
          id: w.id,
          chapter_id: w.chapter_id ?? null,
        }));
        setChapters(loadedChapters);
        setAllWordsMeta(loadedWordsMeta);

        const favIds = favoritesOnly && id ? studyNotes.getFavoriteIdsForVocabularies([id]) : null;
        const validChapterIds = loadedChapters
          .filter((c) => initialChapterIds.includes(c.id))
          .map((c) => c.id);
        const totalWords = computeScopedWordCount(loadedWordsMeta, validChapterIds, favIds);

        let shared = Boolean(vocab.is_public);
        if (!shared && user && id) {
          const [{ data: gv }, { data: grp }, linkStatus] = await Promise.all([
            supabase.from("group_vocabularies").select("id").eq("vocabulary_id", id).limit(1),
            supabase.from("groups").select("id").eq("vocabulary_id", id).limit(1),
            vocab.user_id === user.id ? getShareLinkStatus(id).catch(() => ({ enabled: false })) : Promise.resolve({ enabled: false }),
          ]);
          shared = Boolean((gv && gv.length > 0) || (grp && grp.length > 0) || linkStatus.enabled);
        } else if (!shared && activeShareToken) {
          shared = true;
        }
        setIsSharedVocab(shared);

        const ownerMatch = Boolean(user?.id && vocab.user_id === user.id);
        setIsOwner(ownerMatch);

        if (ownerMatch && id) {
          const restriction = await getVocabRestriction(id).catch(() => null);
          setCanExportPaper(restriction?.permission !== "restricted_copy");
        } else if (id) {
          const policy = await getSharePolicy(id, activeShareToken).catch(() => null);
          setCanExportPaper(policy?.sharePermission === "full");
        }

        if (shared && id) {
          const parsedCreator = parseSharedQuizDefaults(vocab.cover_image_url);
          setCreatorDefaults(parsedCreator);
          const userPrefs = getUserQuizPrefsForVocab(user?.id, id);
          setHasUserOverride(Boolean(userPrefs));
          if (userPrefs) {
            applyQuizSettings(userPrefs, totalWords, userDelay);
          } else if (parsedCreator) {
            applyQuizSettings(parsedCreator, totalWords, userDelay);
          }
        } else {
          setCreatorDefaults(null);
          setHasUserOverride(false);
        }
      } else if (activeShareToken && id) {
        const bundle = await fetchLinkSharedVocabulary(id, activeShareToken);
        if (bundle?.vocabulary) {
          const sharedVocab = bundle.vocabulary;
          setVocabularyName(String(sharedVocab.name || "단어장"));
          setExistingCoverImageUrl((sharedVocab.cover_image_url as string | null) ?? null);
          setIsOwner(Boolean(user?.id && sharedVocab.user_id === user.id));

          const sharedChapters = (bundle.chapters || [])
            .map((c) => ({
              id: String(c.id),
              name: String(c.name || ""),
              order_index: typeof c.order_index === "number" ? c.order_index : 0,
            }))
            .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
          const sharedWordsMeta = (bundle.words || []).map((w) => ({
            id: String(w.id ?? ""),
            chapter_id: w.chapter_id ? String(w.chapter_id) : null,
          }));
          setChapters(sharedChapters);
          setAllWordsMeta(sharedWordsMeta);

          const favIds = favoritesOnly ? studyNotes.getFavoriteIdsForVocabularies([id]) : null;
          const validChapterIds = sharedChapters
            .filter((c) => initialChapterIds.includes(c.id))
            .map((c) => c.id);
          const totalWords = computeScopedWordCount(sharedWordsMeta, validChapterIds, favIds);

          setIsSharedVocab(true);
          setCanExportPaper(bundle.sharePermission === "full");
          const parsedCreator = parseSharedQuizDefaults(sharedVocab.cover_image_url as string | null);
          setCreatorDefaults(parsedCreator);
          const userPrefs = getUserQuizPrefsForVocab(user?.id, id);
          setHasUserOverride(Boolean(userPrefs));
          if (userPrefs) {
            applyQuizSettings(userPrefs, totalWords, userDelay);
          } else if (parsedCreator) {
            applyQuizSettings(parsedCreator, totalWords, userDelay);
          }
        }
      }
    } catch (error) {
      console.error("Error loading quiz data:", error);
      if (user && id) {
        const cached = await getOfflineVocabularyBundle(user.id, id);
        if (cached) {
          setVocabularyName(cached.vocabulary.name);
          const offlineChapters = Array.isArray(cached.chapters)
            ? [...cached.chapters]
                .map((c) => ({ id: c.id, name: c.name, order_index: c.order_index }))
                .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
            : [];
          setChapters(offlineChapters);
          const words = await getOfflineWords(user.id, [id]);
          setAllWordsMeta(words.map((w) => ({ id: w.id, chapter_id: w.chapter_id ?? null })));
          return;
        }
      }
      toast.error("퀴즈 데이터를 불러오는데 실패했습니다.");
    }
  };

  const handleResetToCreatorDefaults = () => {
    if (!id) return;
    clearUserQuizPrefsForVocab(user?.id, id);
    setHasUserOverride(false);
    const target = creatorDefaults || DEFAULT_SHARED_QUIZ_SETTINGS;
    applyQuizSettings(target, wordCount, answerDelay[0]);
    toast.success("작성자가 설정한 기본값으로 되돌렸습니다.");
  };

  const handleSaveCreatorDefaults = async () => {
    if (!id || !user || !isOwner || !isSharedVocab) return;
    setSavingDefaults(true);
    try {
      const current = getCurrentQuizSettings();
      const encoded = encodeSharedQuizDefaults(current, existingCoverImageUrl);
      await mutateVocabularyData(user.id, {
        table: "vocabularies",
        operation: "update",
        payload: { cover_image_url: encoded },
        match: { id },
      });
      setExistingCoverImageUrl(encoded);
      setCreatorDefaults(current);
      clearUserQuizPrefsForVocab(user.id, id);
      setHasUserOverride(false);
      await syncShareLinkIfActive(id);
      toast.success("현재 퀴즈 설정을 공유 단어장 기본값으로 저장했습니다!");
    } catch (error) {
      console.error("Error saving shared quiz defaults:", error);
      toast.error("기본 퀴즈 설정 저장에 실패했습니다.");
    } finally {
      setSavingDefaults(false);
    }
  };


  const exportToTestPaper = () => {
    if (!canExportPaper) {
      toast.error("현재 공유 허용 단계에서는 시험지로 내보낼 수 없습니다.");
      return;
    }
    return exportQuizTestPaper({
      id,
      chapterId: chapterParam,
      userId: user?.id,
      vocabularyName,
      chapterName,
      quizType,
      questionType,
      choiceCount,
      questionCount,
      isRandomOrder,
      aiDifficulty,
      aiCustomRequest,
    });
  };
  const startQuiz = () => {
    if (!online && (quizType === "ai" || quizType === "sentence")) {
      toast.error("AI 퀴즈는 인터넷 연결 후 사용할 수 있어요.");
      return;
    }
    if (id) {
      clearActiveQuizSessionsForVocabAndType(user?.id, quizType, [id], chapterParam);
    }
    if (isSharedVocab && id) {
      const current = getCurrentQuizSettings();
      if (!creatorDefaults || !areQuizDefaultsEqual(current, creatorDefaults)) {
        saveUserQuizPrefsForVocab(user?.id, id, current);
        setHasUserOverride(true);
      } else if (hasUserOverride) {
        clearUserQuizPrefsForVocab(user?.id, id);
        setHasUserOverride(false);
      }
    }
    const params = new URLSearchParams({
      random: isRandomOrder.toString(),
      delay: answerDelay[0].toString(),
    });

    if (chapterParam) {
      params.append("chapter", chapterParam);
    }

    if (favoritesOnly) {
      params.append("favoritesOnly", "true");
    }

    if (questionCount !== "" && questionCount < wordCount) {
      params.append("count", questionCount.toString());
    }

    if (quizType === "ai") {
      params.append("difficulty", aiDifficulty);
      if (aiCustomRequest.trim()) {
        params.append("customRequest", aiCustomRequest.trim());
      }
      navigate(`/quiz/${id}/ai?${params.toString()}`);
      return;
    }

    if (quizType === "random") {
      params.append("choices", choiceCount.toString());
      navigate(`/quiz/${id}/random?${params.toString()}`);

    } else if (quizType === "multiple") {
      params.append("type", questionType);
      params.append("choices", choiceCount.toString());
      navigate(`/quiz/${id}/multiple?${params.toString()}`);
    } else if (quizType === "writing") {
      params.append("type", questionType);
      navigate(`/quiz/${id}/writing?${params.toString()}`);
    } else if (quizType === "matching") {
      if (dynamicMatching) params.append("dynamic", "true");
      navigate(`/quiz/${id}/matching?${params.toString()}`);
    } else if (quizType === "sentence") {
      navigate(`/quiz/${id}/sentence?${params.toString()}`);
    }
  };

  const quizOptions = [
    {
      type: "multiple",
      icon: CheckSquare,
      title: "객관식",
      description: "보기 중에서 정답 선택하기",
    },
    {
      type: "writing",
      icon: Edit3,
      title: "주관식",
      description: "단어 직접 입력하기",
    },
    {
      type: "matching",
      icon: Grid3x3,
      title: "단어 짝짓기",
      description: "단어와 뜻 연결하기",
    },
    {
      type: "sentence",
      icon: PenLine,
      title: "단어로 문장 작성",
      description: "주어진 단어로 영어 문장을 만들고 AI가 채점해요",
    },
    {
      type: "random",
      icon: Brain,
      title: "모든 유형 랜덤풀기",
      description: "여러 유형을 랜덤하게 풀기",
    },
    {
      type: "ai",
      icon: Sparkles,
      title: "AI로 출제",
      description: "AI가 다양한 유형의 문제를 만들어줘요",
    },
  ];

  return (
    <div className="min-h-screen bg-background pb-20">
      <Header
        title={chapterName ? `${chapterName} 퀴즈` : "퀴즈"}
        showBack
        onBack={() => navigate(`/vocabularies/${id}${chapterParam ? `?chapter=${chapterParam}` : ""}`)}
      />

      {/* Junsuk study encouragement */}
      <div className="max-w-screen-xl mx-auto px-4 pt-4">
        <div
          className="bg-gradient-card rounded-lg p-4 mb-4 flex items-center gap-4 cursor-pointer"
          onClick={() => setEncouragementIndex((prev) => (prev + 1) % QUIZ_ENCOURAGEMENT_MESSAGES.length)}
          title="다른 응원 문구 보기"
        >
          <img
            src={new URL('@/assets/junsuk-26.png', import.meta.url).href}
            alt="Junsuk studying hard"
            className="w-16 h-16 shrink-0"
          />
          <div className="min-h-[2.5rem] flex items-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={encouragementIndex}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.25 }}
              >
                <p className="font-semibold text-sm">{QUIZ_ENCOURAGEMENT_MESSAGES[encouragementIndex].title}</p>
                <p className="text-xs text-muted-foreground">{QUIZ_ENCOURAGEMENT_MESSAGES[encouragementIndex].subtitle}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="max-w-screen-xl mx-auto px-4 py-6 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5" />
              {vocabularyName}
            </CardTitle>
            <CardDescription>
              {favoritesOnly ? "즐겨찾기 단어만" : chapterName || "전체"} • {wordCount}개 단어
            </CardDescription>
          </CardHeader>
        </Card>

        {chapters.length > 0 && id !== "favorites" && !favoritesOnly && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle className="text-base flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  출제 범위 (챕터 선택)
                </CardTitle>
                <span className="text-xs text-muted-foreground">
                  {orderedSelectedChapterIds.length === 0
                    ? `전체 (${allWordsMeta.length}개 단어)`
                    : `${orderedSelectedChapterIds.length}개 챕터 선택됨 (${wordCount}개 단어)`}
                </span>
              </div>
              <CardDescription>
                특정 챕터만 고르거나 여러 챕터를 묶어서 시험 볼 수 있습니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={orderedSelectedChapterIds.length === 0 ? "default" : "outline"}
                  onClick={() => updateSelectedChapters([])}
                >
                  전체 ({allWordsMeta.length})
                </Button>
                {chapters.map((ch) => {
                  const count = chapterWordCounts.get(ch.id) || 0;
                  const checked = orderedSelectedChapterIds.includes(ch.id);
                  return (
                    <Button
                      key={ch.id}
                      type="button"
                      size="sm"
                      variant={checked ? "default" : "outline"}
                      onClick={() => toggleChapterSelection(ch.id)}
                    >
                      {checked && <CheckSquare className="w-3.5 h-3.5 mr-1.5" />}
                      {ch.name} ({count})
                    </Button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {favoritesOnly && (
          <Card className="border-yellow-500/40 bg-yellow-500/5">
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Star className="w-4 h-4 fill-yellow-500 text-yellow-500 shrink-0" />
                <span>이 단어장에서 즐겨찾기한 단어({wordCount}개)만 퀴즈로 출제됩니다.</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/quiz/${id}${chapterParam ? `?chapter=${chapterParam}` : ""}`, { replace: true })}
              >
                전체 단어로 변경
              </Button>
            </CardContent>
          </Card>
        )}

        <ResumeQuizBanner userId={user?.id} vocabId={id} chapterId={chapterParam} />

        {isSharedVocab && (creatorDefaults || isOwner) && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm">
                <SlidersHorizontal className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div>
                  {creatorDefaults ? (
                    <>
                      <p className="font-medium">
                        {hasUserOverride
                          ? "내가 변경한 퀴즈 설정이 적용되어 있습니다."
                          : "공유 단어장 작성자가 지정한 기본 퀴즈 설정이 적용되었습니다."}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        아래 설정은 자유롭게 변경해서 풀 수 있으며, 변경 시 내 기기에 기억됩니다.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">공유 단어장 기본 퀴즈 설정</p>
                      <p className="text-xs text-muted-foreground">
                        원하는 퀴즈 설정을 고른 뒤 다른 사용자에게 추천할 기본값으로 저장할 수 있습니다.
                      </p>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {creatorDefaults && (!areQuizDefaultsEqual(getCurrentQuizSettings(), creatorDefaults) || hasUserOverride) && (
                  <Button variant="outline" size="sm" onClick={handleResetToCreatorDefaults}>
                    <RotateCcw className="w-3.5 h-3.5 mr-1" />
                    작성자 기본값
                  </Button>
                )}
                {isOwner && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleSaveCreatorDefaults}
                    disabled={savingDefaults}
                  >
                    <Save className="w-3.5 h-3.5 mr-1" />
                    {savingDefaults ? "저장 중..." : "현재 설정을 기본값으로 저장"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <div>
          <h3 className="text-sm font-semibold mb-3">퀴즈 유형</h3>
          <div className="grid grid-cols-1 gap-3">
            {quizOptions.map((option) => {
              const requiresOnline = option.type === "ai" || option.type === "sentence";
              const disabled = !online && requiresOnline;
              return (
              <Card
                key={option.type}
                className={`transition-all ${disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer"} ${
                  quizType === option.type
                    ? "border-primary bg-primary/5"
                    : "hover:border-primary/50"
                }`}
                onClick={() => { if (!disabled) setQuizType(option.type as any); }}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <div className={`p-3 rounded-lg ${
                    quizType === option.type ? "bg-primary/10" : "bg-muted"
                  }`}>
                    <option.icon className={`w-6 h-6 ${
                      quizType === option.type ? "text-primary" : "text-muted-foreground"
                    }`} />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold">{option.title}</h4>
                    <p className="text-sm text-muted-foreground">{disabled ? "Wi-Fi 연결 후 사용할 수 있어요" : option.description}</p>
                  </div>
                </CardContent>
              </Card>
              );
            })}
          </div>
        </div>

        {quizType === "matching" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">단어 짝짓기 설정</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="block mb-1">동적 교체 모드</Label>
                  <p className="text-xs text-muted-foreground">
                    맞춘 단어가 사라지고 새 단어가 들어옵니다
                  </p>
                </div>
                <Switch
                  checked={dynamicMatching}
                  onCheckedChange={setDynamicMatching}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {quizType === "multiple" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">객관식 설정</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>문제 유형</Label>
                <Select value={questionType} onValueChange={(v: any) => setQuestionType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="meaning-to-word">뜻 → 단어</SelectItem>
                    <SelectItem value="word-to-meaning">단어 → 뜻</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>보기 개수: {choiceCount}개</Label>
                <Slider
                  value={[choiceCount]}
                  onValueChange={(v) => setChoiceCount(v[0])}
                  min={3}
                  max={6}
                  step={1}
                  className="w-full"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {quizType === "writing" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">주관식 설정</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Label>문제 유형</Label>
              <Select value={questionType} onValueChange={(v: any) => setQuestionType(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="meaning-to-word">뜻 → 단어</SelectItem>
                  <SelectItem value="word-to-meaning">단어 → 뜻</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        {quizType === "ai" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                AI 출제 설정
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>난이도</Label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { value: "하", label: "하", color: "bg-green-100 text-green-700 border-green-300" },
                    { value: "중", label: "중", color: "bg-yellow-100 text-yellow-700 border-yellow-300" },
                    { value: "상", label: "상", color: "bg-orange-100 text-orange-700 border-orange-300" },
                    { value: "극상", label: "극상", color: "bg-red-100 text-red-700 border-red-300" },
                  ].map((d) => (
                    <button
                      key={d.value}
                      onClick={() => setAiDifficulty(d.value)}
                      className={`py-2 px-3 rounded-lg border-2 text-sm font-bold transition-all ${
                        aiDifficulty === d.value
                          ? `${d.color} border-current scale-105 shadow-md`
                          : "bg-muted text-muted-foreground border-transparent hover:border-muted-foreground/30"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                {aiDifficulty === "극상" && (
                  <p className="text-xs text-destructive font-medium mt-1">
                    ⚠️ 원어민도 틀릴 수 있는 극한 난이도입니다!
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>요청사항 (선택)</Label>
                <Textarea
                  value={aiCustomRequest}
                  onChange={(e) => setAiCustomRequest(e.target.value)}
                  placeholder="예: 의학 관련 문맥으로 출제해줘, 빈칸 채우기 위주로 해줘..."
                  className="resize-none"
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">AI가 문제 생성 시 참고합니다.</p>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">공통 설정</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>문항 수 (전체: {wordCount}문항)</Label>
              <Input
                type="number"
                min={1}
                max={wordCount}
                placeholder={`${wordCount}`}
                value={questionCount}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "") {
                    setQuestionCount("");
                  } else {
                    const num = parseInt(val);
                    if (!isNaN(num) && num > 0) {
                      setQuestionCount(Math.min(num, wordCount));
                    }
                  }
                }}
              />
              <p className="text-xs text-muted-foreground">비워두면 전체 단어로 진행됩니다</p>
            </div>

            <div className="flex items-center justify-between">
              <Label>랜덤 순서</Label>
              <Switch checked={isRandomOrder} onCheckedChange={setIsRandomOrder} />
            </div>

            {quizType !== "matching" && (
              <div className="space-y-2">
                <Label>답 표시 후 대기 시간: {answerDelay[0]}초</Label>
                <Slider
                  value={answerDelay}
                  onValueChange={setAnswerDelay}
                  min={1.5}
                  max={3}
                  step={0.5}
                  className="w-full"
                />
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-3">
          <Button
            onClick={startQuiz}
            className="w-full"
            size="lg"
            disabled={wordCount === 0}
          >
            퀴즈 시작하기
          </Button>

          {canExportPaper && (
            <Button
              onClick={exportToTestPaper}
              variant="outline"
              className="w-full"
              size="lg"
              disabled={wordCount === 0}
            >
              <Printer className="w-5 h-5 mr-2" />
              시험지로 내보내기
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Quiz;
