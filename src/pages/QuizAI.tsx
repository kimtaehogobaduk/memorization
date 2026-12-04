import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuizSound } from "@/hooks/useQuizSound";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, X, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { apiGenerateAIQuiz } from "@/services/api";
import { cn } from "@/lib/utils";
import { studyNotes } from "@/lib/studyNotes";
import {
  buildQuizScopeKey,
  clearActiveQuizSession,
  getActiveQuizSession,
  resolveVocabDisplayInfo,
  saveActiveQuizSession,
} from "@/lib/quizSessionStorage";
import { filterWordsByChapters, parseChapterIdsFromSearchParams, serializeChapterIds } from "@/lib/chapterFilter";

interface AIQuestion {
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

interface Word {
  id: string;
  word: string;
  meaning: string;
  part_of_speech: string | null;
  example: string | null;
  vocabulary_id?: string | null;
}

const QuizAI = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { playCorrectSound, playIncorrectSound } = useQuizSound();

  const [questions, setQuestions] = useState<AIQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState("AI가 문제를 만들고 있어요...");
  const [timer, setTimer] = useState(0);
  const elapsedSecondsRef = useRef(0);
  const timerRef = useRef(0);
  const awaitingAdvanceRef = useRef(false);
  const completedRef = useRef(false);
  const vocabDisplayRef = useRef<{ vocabularyName: string; chapterName: string | null }>({
    vocabularyName: "단어장",
    chapterName: null,
  });
  const [results, setResults] = useState<Array<{
    question: AIQuestion;
    selectedIndex: number;
    isCorrect: boolean;
  }>>([]);

  const difficulty = searchParams.get("difficulty") || "중";
  const customRequest = searchParams.get("customRequest") || "";
  const chapterIds = parseChapterIdsFromSearchParams(searchParams);
  const chapterId = serializeChapterIds(chapterIds);
  const answerDelay = parseFloat(searchParams.get("delay") || "2");
  const idsParam = searchParams.get("ids");
  const vocabIds = (idsParam ? idsParam.split(",") : [id]).filter((v): v is string => Boolean(v));
  const isMultiVocab = vocabIds.length > 1 || !id;
  const favoritesOnly = searchParams.get("favoritesOnly") === "true";

  const scopeKey = buildQuizScopeKey({
    quizType: "ai",
    vocabIds,
    chapterId,
    variant: `${difficulty}:${customRequest}${favoritesOnly ? ":fav" : ""}`,
  });
  const resumeUrl = `${location.pathname}${location.search}`;

  const navigateToAIResult = (
    finalScore: number,
    totalQuestions: number,
    finalResults: Array<{ question: AIQuestion; selectedIndex: number; isCorrect: boolean }>,
    elapsedSeconds: number,
  ) => {
    completedRef.current = true;
    clearActiveQuizSession(user?.id, scopeKey);
    sessionStorage.setItem("aiQuizResults", JSON.stringify(finalResults));
    const params = new URLSearchParams({
      score: finalScore.toString(),
      total: totalQuestions.toString(),
      difficulty,
      time: elapsedSeconds.toString(),
    });
    if (chapterId) params.append("chapter", chapterId);
    if (isMultiVocab) {
      params.append("ids", vocabIds.join(","));
      navigate(`/quiz/multi/ai-result?${params.toString()}`, { replace: true });
    } else {
      navigate(`/quiz/${id}/ai-result?${params.toString()}`, { replace: true });
    }
  };

  const persistSnapshot = (overrides?: Partial<{
    questions: AIQuestion[];
    currentIndex: number;
    score: number;
    results: Array<{ question: AIQuestion; selectedIndex: number; isCorrect: boolean }>;
    answeredCount: number;
    questionTimer: number;
    pendingCompletion: boolean;
  }>) => {
    const activeQuestions = overrides?.questions ?? questions;
    if (completedRef.current || activeQuestions.length === 0) return;
    const activeResults = overrides?.results ?? results;
    const idx = overrides?.currentIndex ?? currentIndex;
    const incorrectWords = activeResults
      .filter(r => !r.isCorrect)
      .map(r => ({ id: r.question.wordId, word: r.question.question, meaning: "" }));

    saveActiveQuizSession(user?.id, {
      version: 1,
      scopeKey,
      userKey: user?.id || "guest",
      quizType: "ai",
      vocabId: isMultiVocab ? null : id || null,
      vocabIds,
      isMultiVocab,
      vocabularyName: vocabDisplayRef.current.vocabularyName,
      chapterId: chapterId || null,
      chapterName: vocabDisplayRef.current.chapterName,
      resumeUrl,
      updatedAt: Date.now(),
      totalCount: activeQuestions.length,
      answeredCount: overrides?.answeredCount ?? activeResults.length,
      score: overrides?.score ?? score,
      incorrectWords,
      elapsedSeconds: elapsedSecondsRef.current,
      questionTimer: overrides?.questionTimer ?? timerRef.current,
      pendingCompletion: overrides?.pendingCompletion,
      currentIndex: idx,
      aiQuestions: activeQuestions,
      aiResults: activeResults,
      aiDifficulty: difficulty,
    });
  };

  useEffect(() => {
    if (!authLoading && user && vocabIds.length > 0) {
      loadAndGenerate();
    }
  }, [id, idsParam, user?.id, authLoading]);

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  useEffect(() => {
    if (selectedAnswer === null && questions.length > 0) {
      const interval = setInterval(() => {
        if (!document.hidden) {
          elapsedSecondsRef.current += 1;
          setTimer(prev => {
            const next = prev + 1;
            timerRef.current = next;
            return next;
          });
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [selectedAnswer, questions]);

  const latestFlushRef = useRef<() => void>(() => {});
  latestFlushRef.current = () => {
    if (questions.length > 0 && selectedAnswer === null && !completedRef.current && !awaitingAdvanceRef.current) {
      persistSnapshot();
    }
  };

  useEffect(() => {
    const handleFlush = () => latestFlushRef.current();
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") handleFlush();
    };
    window.addEventListener("pagehide", handleFlush);
    window.addEventListener("beforeunload", handleFlush);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      handleFlush();
      window.removeEventListener("pagehide", handleFlush);
      window.removeEventListener("beforeunload", handleFlush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const loadAndGenerate = async () => {
    try {
      setLoading(true);

      const saved = getActiveQuizSession(user?.id, scopeKey);
      if (saved && saved.aiQuestions && saved.aiQuestions.length > 0) {
        vocabDisplayRef.current = {
          vocabularyName: saved.vocabularyName || "단어장",
          chapterName: saved.chapterName ?? null,
        };
        const restoredQuestions = saved.aiQuestions;
        const restoredResults = saved.aiResults || [];
        if (saved.pendingCompletion) {
          navigateToAIResult(
            saved.score || 0,
            restoredQuestions.length,
            restoredResults,
            saved.elapsedSeconds || 0,
          );
          return;
        }
        const restoredIdx = Math.min(Math.max(0, saved.currentIndex ?? 0), restoredQuestions.length - 1);
        const restoredQuestionTimer = saved.questionTimer || 0;
        elapsedSecondsRef.current = saved.elapsedSeconds || 0;
        timerRef.current = restoredQuestionTimer;
        setTimer(restoredQuestionTimer);
        setScore(saved.score || 0);
        setResults(restoredResults);
        setCurrentIndex(restoredIdx);
        setQuestions(restoredQuestions);
        setLoading(false);
        return;
      }

      setLoadingMessage("단어를 불러오는 중...");

      const [displayInfo, queryResult] = await Promise.all([
        resolveVocabDisplayInfo(user?.id, vocabIds, chapterId),
        (() => {
          let query = supabase
            .from("words")
            .select("id, word, meaning, part_of_speech, example, vocabulary_id")
            .in("vocabulary_id", vocabIds)
            .limit(30);
          if (chapterIds.length > 0) query = query.in("chapter_id", chapterIds);
          return query;
        })(),
      ]);
      vocabDisplayRef.current = displayInfo;

      const { data: rawWords, error } = queryResult;
      if (error) throw error;
      let words: Word[] = rawWords || [];
      if (words.length === 0 && vocabIds.length === 1 && vocabIds[0]) {
        const { fetchLinkSharedVocabulary, getActiveShareToken } = await import("@/services/analyticsApi");
        const shareToken = getActiveShareToken(vocabIds[0]);
        if (shareToken) {
          const bundle = await fetchLinkSharedVocabulary(vocabIds[0], shareToken).catch(() => null);
          if (bundle?.words?.length) {
            words = filterWordsByChapters(
              bundle.words.map((w) => ({
                ...w,
                chapter_id: typeof w.chapter_id === "string" ? w.chapter_id : null,
              })),
              chapterIds,
            )
              .slice(0, 30)
              .map(w => ({
                id: String(w.id ?? ""),
                word: String(w.word ?? ""),
                meaning: String(w.meaning ?? ""),
                part_of_speech: typeof w.part_of_speech === "string" ? w.part_of_speech : null,
                example: typeof w.example === "string" ? w.example : null,
                vocabulary_id: typeof w.vocabulary_id === "string" ? w.vocabulary_id : vocabIds[0],
              }));
          }
        }
      }
      if (favoritesOnly) {
        const favIds = studyNotes.getFavoriteIdsForVocabularies(vocabIds);
        words = words.filter((w) => favIds.has(w.id));
      }
      if (!words || words.length === 0) {
        toast.error("퀴즈할 단어가 없습니다.");
        navigate(isMultiVocab ? "/vocabularies" : `/vocabularies/${id}`);
        return;
      }

      setLoadingMessage("AI가 문제를 생성하고 있어요... 🧠");
      const shuffled = [...words].sort(() => Math.random() - 0.5);

      const fnData = (await apiGenerateAIQuiz(shuffled, difficulty, customRequest)) as {
        questions?: AIQuestion[];
      };

      if (!fnData?.questions?.length) throw new Error("문제 생성 실패");

      const wordMap = new Map(words.map((w) => [w.id, w]));
      const enrichedQuestions: AIQuestion[] = fnData.questions.map((q) => {
        const matched = wordMap.get(q.wordId);
        return {
          ...q,
          word: q.word || matched?.word,
          meaning: q.meaning || matched?.meaning,
          vocabularyId: q.vocabularyId ?? matched?.vocabulary_id ?? (vocabIds.length === 1 ? vocabIds[0] : null),
        };
      });

      setQuestions(enrichedQuestions);
      persistSnapshot({
        questions: enrichedQuestions,
        currentIndex: 0,
        score: 0,
        results: [],
        answeredCount: 0,
        questionTimer: 0,
      });
    } catch (err) {
      console.error("AI quiz error:", err);
      toast.error("AI 퀴즈 생성에 실패했습니다. 다시 시도해주세요.");
      navigate(isMultiVocab ? "/vocabularies" : `/quiz/${id}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (choiceIndex: number) => {
    if (selectedAnswer !== null) return;
    awaitingAdvanceRef.current = true;
    const q = questions[currentIndex];
    const correct = choiceIndex === q.correctIndex;

    setSelectedAnswer(choiceIndex);
    const nextScore = correct ? score + 1 : score;
    const nextResults = [...results, { question: q, selectedIndex: choiceIndex, isCorrect: correct }];

    if (correct) {
      playCorrectSound();
      setScore(nextScore);
    } else {
      playIncorrectSound();
    }

    setResults(nextResults);

    if (currentIndex < questions.length - 1) {
      persistSnapshot({
        currentIndex: currentIndex + 1,
        score: nextScore,
        results: nextResults,
        answeredCount: nextResults.length,
        questionTimer: 0,
      });
    } else {
      persistSnapshot({
        currentIndex,
        score: nextScore,
        results: nextResults,
        answeredCount: questions.length,
        questionTimer: 0,
        pendingCompletion: true,
      });
    }

    setTimeout(() => {
      if (currentIndex < questions.length - 1) {
        awaitingAdvanceRef.current = false;
        setCurrentIndex(i => i + 1);
        setSelectedAnswer(null);
        setTimer(0);
        timerRef.current = 0;
      } else {
        navigateToAIResult(nextScore, questions.length, nextResults, elapsedSecondsRef.current);
      }
    }, answerDelay * 1000);
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "fill_blank": return "빈칸 채우기";
      case "best_fit": return "가장 적합한 단어";
      case "synonym_trap": return "유의어/반의어 함정";
      case "context_meaning": return "문맥 속 의미";
      default: return "객관식";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-6">
          <img
            src={new URL("@/assets/junsuk-08.png", import.meta.url).href}
            alt="준섹이 생각중"
            className="w-40 h-40 mx-auto animate-bounce"
          />
          <div className="space-y-2">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
            <p className="text-xl font-semibold">{loadingMessage}</p>
            <p className="text-sm text-muted-foreground">난이도: {difficulty}</p>
          </div>
        </div>
      </div>
    );
  }

  if (questions.length === 0) return null;

  const q = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;
  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  const difficultyColor = {
    "하": "text-green-600 bg-green-100",
    "중": "text-yellow-600 bg-yellow-100",
    "상": "text-orange-600 bg-orange-100",
    "극상": "text-red-600 bg-red-100",
  }[difficulty] || "text-primary bg-primary/10";

  return (
    <div className="min-h-screen bg-background">
      <Header
        title="AI 퀴즈"
        showBack
        onBack={() =>
          navigate(
            isMultiVocab
              ? idsParam
                ? `/quiz/multi?ids=${idsParam}`
                : "/vocabularies"
              : `/quiz/${id}`
          )
        }
      />

      <div className="max-w-screen-xl mx-auto px-4 py-6">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">{currentIndex + 1} / {questions.length}</span>
            <div className="flex items-center gap-3">
              <span className={cn("text-xs font-bold px-2 py-1 rounded-full", difficultyColor)}>
                난이도: {difficulty}
              </span>
              <span className="text-sm font-medium px-3 py-1 rounded-full bg-primary/10 text-primary">
                ⏱ {formatTime(timer)}
              </span>
              <span className="text-sm font-medium">
                정답: {score} / {currentIndex + (selectedAnswer !== null ? 1 : 0)}
              </span>
            </div>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card className="p-6 text-center bg-primary text-primary-foreground mb-6">
              <span className="inline-block text-xs px-2 py-1 rounded-full bg-white/20 mb-3">
                {getTypeLabel(q.type)}
              </span>
              <h2 className="text-2xl md:text-3xl font-bold whitespace-pre-line">{q.question}</h2>
            </Card>

            <div className="grid grid-cols-1 gap-3">
              {q.choices.map((choice, i) => {
                const isCorrect = i === q.correctIndex;
                const isSelected = i === selectedAnswer;

                let bgColor = "bg-card hover:bg-muted/50";
                if (selectedAnswer !== null) {
                  if (isCorrect) bgColor = "bg-success/20 border-success";
                  else if (isSelected) bgColor = "bg-destructive/20 border-destructive";
                }

                return (
                  <Button
                    key={i}
                    variant="outline"
                    className={cn("w-full h-auto py-4 justify-start text-lg", bgColor, selectedAnswer !== null && "cursor-default")}
                    onClick={() => handleAnswer(i)}
                    disabled={selectedAnswer !== null}
                  >
                    <span className="font-semibold mr-3 text-muted-foreground">{String.fromCharCode(65 + i)}.</span>
                    <span className="flex-1 text-left">{choice}</span>
                    {selectedAnswer !== null && isCorrect && <Check className="w-5 h-5 text-success ml-2" />}
                    {selectedAnswer !== null && isSelected && !isCorrect && <X className="w-5 h-5 text-destructive ml-2" />}
                  </Button>
                );
              })}
            </div>

            {/* Show explanation after answering */}
            {selectedAnswer !== null && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="mt-4"
              >
                <Card className="p-4 bg-muted/50 border-dashed">
                  <p className="text-sm font-semibold mb-1">💡 해설</p>
                  <p className="text-sm text-muted-foreground">{q.explanation}</p>
                </Card>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default QuizAI;
