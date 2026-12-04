import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuizSound } from "@/hooks/useQuizSound";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getLocalSettings } from "@/utils/localVocabHelper";
import { loadWordsWithOffline } from "@/services/offlineVocabularyService";
import { answersMatch } from "@/lib/answerMatching";
import { studyNotes } from "@/lib/studyNotes";
import {
  buildQuizScopeKey,
  clearActiveQuizSession,
  getActiveQuizSession,
  resolveVocabDisplayInfo,
  saveActiveQuizSession,
} from "@/lib/quizSessionStorage";
import { filterWordsByChapters, parseChapterIdsFromSearchParams, serializeChapterIds } from "@/lib/chapterFilter";

interface Word {
  id: string;
  word: string;
  meaning: string;
  part_of_speech: string | null;
  vocabulary_id?: string | null;
}

type QuestionType = "multiple" | "writing";

interface QuestionPlan {
  word: Word;
  type: QuestionType;
  questionDirection: "word-to-meaning" | "meaning-to-word";
}

const QuizRandom = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { playCorrectSound, playIncorrectSound } = useQuizSound();

  const [words, setWords] = useState<Word[]>([]);
  const [plan, setPlan] = useState<QuestionPlan[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // Multiple choice state
  const [choices, setChoices] = useState<string[]>([]);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  // Writing state
  const [userAnswer, setUserAnswer] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [incorrectWords, setIncorrectWords] = useState<Word[]>([]);
  const [timer, setTimer] = useState(0);
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>('medium');
  const inputRef = useRef<HTMLInputElement>(null);
  const elapsedSecondsRef = useRef(0);
  const timerRef = useRef(0);
  const skipNextQuestionResetRef = useRef(false);
  const awaitingAdvanceRef = useRef(false);
  const completedRef = useRef(false);
  const vocabDisplayRef = useRef<{ vocabularyName: string; chapterName: string | null }>({
    vocabularyName: "단어장",
    chapterName: null,
  });

  const isRandom = searchParams.get("random") === "true";
  const answerDelay = parseFloat(searchParams.get("delay") || "2");
  const shouldRandomizeQuestions = isRandom;
  const chapterId = serializeChapterIds(parseChapterIdsFromSearchParams(searchParams));
  const choiceCount = parseInt(searchParams.get("choices") || "4");
  const isRetry = searchParams.get("retry") === "true";
  const incorrectIds = searchParams.get("incorrectIds")?.split(",") || [];
  const idsParam = searchParams.get("ids");
  const vocabIds = (idsParam ? idsParam.split(",") : [id]).filter((v): v is string => Boolean(v));
  const questionCountParam = searchParams.get("count");
  const favoritesOnly = searchParams.get("favoritesOnly") === "true";

  const scopeKey = buildQuizScopeKey({
    quizType: "random",
    vocabIds,
    chapterId,
    isRetry,
    incorrectIds,
    variant: `${choiceCount}:${questionCountParam || "all"}${favoritesOnly ? ":fav" : ""}`,
  });
  const resumeUrl = `${location.pathname}${location.search}`;

  const navigateToResult = (finalScore: number, finalIncorrect: Word[], totalQuestions: number, elapsedSeconds: number) => {
    completedRef.current = true;
    clearActiveQuizSession(user?.id, scopeKey);
    const params = new URLSearchParams({
      score: finalScore.toString(),
      total: totalQuestions.toString(),
      incorrect: encodeURIComponent(JSON.stringify(finalIncorrect)),
      quizType: "random",
      choices: choiceCount.toString(),
      delay: answerDelay.toString(),
      time: elapsedSeconds.toString(),
    });
    if (chapterId) params.append("chapter", chapterId);
    if (vocabIds.length > 1 || !id) {
      params.append("ids", vocabIds.join(","));
      navigate(`/quiz/multi/result?${params.toString()}`, { replace: true });
    } else {
      navigate(`/quiz/${id}/result?${params.toString()}`, { replace: true });
    }
  };

  const persistSnapshot = (overrides?: Partial<{
    words: Word[];
    plan: QuestionPlan[];
    currentIndex: number;
    choices: string[];
    userAnswer: string;
    score: number;
    incorrectWords: Word[];
    answeredCount: number;
    questionTimer: number;
    pendingCompletion: boolean;
  }>) => {
    const activePlan = overrides?.plan ?? plan;
    const activeWords = overrides?.words ?? words;
    if (completedRef.current || activePlan.length === 0) return;
    const idx = overrides?.currentIndex ?? currentIndex;
    saveActiveQuizSession(user?.id, {
      version: 1,
      scopeKey,
      userKey: user?.id || "guest",
      quizType: "random",
      vocabId: vocabIds.length > 1 || !id ? null : id,
      vocabIds,
      isMultiVocab: vocabIds.length > 1 || !id,
      vocabularyName: vocabDisplayRef.current.vocabularyName,
      chapterId: chapterId || null,
      chapterName: vocabDisplayRef.current.chapterName,
      resumeUrl,
      updatedAt: Date.now(),
      totalCount: activePlan.length,
      answeredCount: overrides?.answeredCount ?? idx,
      score: overrides?.score ?? score,
      incorrectWords: overrides?.incorrectWords ?? incorrectWords,
      elapsedSeconds: elapsedSecondsRef.current,
      questionTimer: overrides?.questionTimer ?? timerRef.current,
      pendingCompletion: overrides?.pendingCompletion,
      words: activeWords,
      plan: activePlan,
      currentIndex: idx,
      choices: overrides?.choices ?? choices,
      userAnswer: overrides?.userAnswer ?? userAnswer,
    });
  };

  useEffect(() => {
    if (!authLoading && (id || (vocabIds && vocabIds.length > 0))) {
      loadWords();
      loadUserSettings();
    }
  }, [id, idsParam, authLoading]);

  const loadUserSettings = async () => {
    if (!user) {
      const local = getLocalSettings();
      setFontSize(local.quiz_font_size as 'small' | 'medium' | 'large');
      return;
    }
    try {
      const { data } = await supabase
        .from("user_settings")
        .select("quiz_font_size")
        .eq("user_id", user?.id)
        .single();
      if (data?.quiz_font_size) {
        setFontSize(data.quiz_font_size as 'small' | 'medium' | 'large');
      }
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  };

  const applySmartReview = async (wordsData: Word[]): Promise<Word[]> => {
    const smartReview = user
      ? await supabase.from("user_settings").select("*").eq("user_id", user.id).single().then(() => {
          const s = localStorage.getItem("local_settings");
          return s ? JSON.parse(s).smart_review : false;
        })
      : (getLocalSettings() as any).smart_review;
    
    if (!smartReview || !user) return wordsData;
    
    try {
      const wordIds = wordsData.map(w => w.id);
      const { data: progressData } = await supabase
        .from("study_progress")
        .select("word_id, correct_count, incorrect_count")
        .eq("user_id", user.id)
        .in("word_id", wordIds);
      
      if (!progressData || progressData.length === 0) return wordsData;
      
      const progressMap = new Map(progressData.map(p => [p.word_id, p]));
      return [...wordsData].sort((a, b) => {
        const pa = progressMap.get(a.id);
        const pb = progressMap.get(b.id);
        const rateA = pa ? (pa.incorrect_count || 0) / ((pa.correct_count || 0) + 1) : 0.5;
        const rateB = pb ? (pb.incorrect_count || 0) / ((pb.correct_count || 0) + 1) : 0.5;
        return rateB - rateA;
      });
    } catch {
      return wordsData;
    }
  };

  const loadWords = async () => {
    try {
      setLoading(true);

      const saved = getActiveQuizSession(user?.id, scopeKey);
      if (saved && saved.plan && saved.plan.length > 0) {
        vocabDisplayRef.current = {
          vocabularyName: saved.vocabularyName || "단어장",
          chapterName: saved.chapterName ?? null,
        };
        const restoredWords: Word[] = (saved.words || []).map(w => ({
          id: w.id,
          word: w.word,
          meaning: w.meaning,
          part_of_speech: w.part_of_speech ?? null,
          vocabulary_id: w.vocabulary_id ?? null,
        }));
        const restoredPlan: QuestionPlan[] = saved.plan.map(p => ({
          word: {
            id: p.word.id,
            word: p.word.word,
            meaning: p.word.meaning,
            part_of_speech: p.word.part_of_speech ?? null,
            vocabulary_id: p.word.vocabulary_id ?? null,
          },
          type: p.type,
          questionDirection: p.questionDirection,
        }));
        const restoredIncorrect: Word[] = (saved.incorrectWords || []).map(w => ({
          id: w.id,
          word: w.word,
          meaning: w.meaning,
          part_of_speech: w.part_of_speech ?? null,
          vocabulary_id: w.vocabulary_id ?? null,
        }));

        if (saved.pendingCompletion) {
          navigateToResult(
            saved.score || 0,
            restoredIncorrect,
            restoredPlan.length,
            saved.elapsedSeconds || 0,
          );
          return;
        }

        const restoredIdx = Math.min(Math.max(0, saved.currentIndex ?? 0), restoredPlan.length - 1);
        const restoredItem = restoredPlan[restoredIdx];
        const restoredChoices = Array.isArray(saved.choices) ? saved.choices : [];
        const restoredQuestionTimer = saved.questionTimer || 0;

        elapsedSecondsRef.current = saved.elapsedSeconds || 0;
        timerRef.current = restoredQuestionTimer;
        setTimer(restoredQuestionTimer);
        setScore(saved.score || 0);
        setIncorrectWords(restoredIncorrect);
        setUserAnswer(saved.userAnswer || "");

        if (
          (restoredItem.type === "multiple" && restoredChoices.length > 0) ||
          restoredItem.type === "writing"
        ) {
          skipNextQuestionResetRef.current = true;
          if (restoredItem.type === "multiple") {
            setChoices(restoredChoices);
          }
        }

        setWords(restoredWords.length > 0 ? restoredWords : restoredPlan.map(p => p.word));
        setCurrentIndex(restoredIdx);
        setPlan(restoredPlan);
        setLoading(false);
        return;
      }

      const [loadedWords, displayInfo] = await Promise.all([
        loadWordsWithOffline(user?.id, vocabIds),
        resolveVocabDisplayInfo(user?.id, vocabIds, chapterId),
      ]);
      vocabDisplayRef.current = displayInfo;

      const filteredLoaded = filterWordsByChapters(loadedWords, chapterId);
      let wordsData: Word[] = filteredLoaded.map(word => ({
        id: word.id,
        word: word.word,
        meaning: word.meaning,
        part_of_speech: word.part_of_speech,
        vocabulary_id: word.vocabulary_id ?? (vocabIds.length === 1 ? vocabIds[0] : null),
      }));
      if (favoritesOnly) {
        const favIds = studyNotes.getFavoriteIdsForVocabularies(vocabIds);
        wordsData = wordsData.filter(word => favIds.has(word.id));
      }
      if (isRetry && incorrectIds.length > 0) wordsData = wordsData.filter(word => incorrectIds.includes(word.id));

      // When random order is off, keep the exact order words were entered (order_index).
      if (isRandom && !isRetry) wordsData = wordsData.sort(() => Math.random() - 0.5);
      if (questionCountParam && !isRetry) {
        const count = parseInt(questionCountParam);
        if (!isNaN(count) && count > 0) wordsData = wordsData.slice(0, count);
      }

      setWords(wordsData);
      const types: QuestionType[] = ["multiple", "writing"];
      const directions: Array<"word-to-meaning" | "meaning-to-word"> = ["word-to-meaning", "meaning-to-word"];
      setPlan(wordsData.map((word, index) => ({
        word,
        type: shouldRandomizeQuestions ? types[Math.floor(Math.random() * types.length)] : types[index % types.length],
        questionDirection: shouldRandomizeQuestions
          ? directions[Math.floor(Math.random() * directions.length)]
          : directions[index % directions.length],
      })));
    } catch (error) {
      console.error("Error loading words:", error);
      toast.error("단어를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // Generate choices when index changes for multiple choice questions
  useEffect(() => {
    if (plan.length > 0 && currentIndex < plan.length) {
      awaitingAdvanceRef.current = false;
      if (skipNextQuestionResetRef.current) {
        skipNextQuestionResetRef.current = false;
        setTimeout(() => inputRef.current?.focus(), 100);
        return;
      }
      const current = plan[currentIndex];
      let nextChoices: string[] = [];
      if (current.type === "multiple") {
        nextChoices = generateChoices(current);
      } else {
        setChoices([]);
      }
      setSelectedAnswer(null);
      setUserAnswer("");
      setIsSubmitted(false);
      setIsCorrect(null);
      setTimer(0);
      timerRef.current = 0;
      persistSnapshot({
        words,
        plan,
        currentIndex,
        choices: nextChoices,
        userAnswer: "",
        answeredCount: currentIndex,
        questionTimer: 0,
      });
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [currentIndex, plan]);

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  // Timer
  useEffect(() => {
    if (selectedAnswer === null && !isSubmitted && plan.length > 0) {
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
  }, [selectedAnswer, isSubmitted, plan]);

  useEffect(() => {
    if (plan.length > 0 && selectedAnswer === null && !isSubmitted && !completedRef.current && !awaitingAdvanceRef.current) {
      persistSnapshot();
    }
  }, [userAnswer]);

  const latestFlushRef = useRef<() => void>(() => {});
  latestFlushRef.current = () => {
    if (plan.length > 0 && selectedAnswer === null && !isSubmitted && !completedRef.current && !awaitingAdvanceRef.current) {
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

  const generateChoices = (current: QuestionPlan): string[] => {
    const correctAnswer = current.questionDirection === "meaning-to-word" ? current.word.word : current.word.meaning;
    const otherWords = words.filter(w => w.id !== current.word.id);
    const shuffled = otherWords.sort(() => Math.random() - 0.5);
    const wrongChoices = shuffled
      .slice(0, choiceCount - 1)
      .map(w => current.questionDirection === "meaning-to-word" ? w.word : w.meaning);
    const generated = [correctAnswer, ...wrongChoices].sort(() => Math.random() - 0.5);
    setChoices(generated);
    return generated;
  };

  const goNext = (nextScore: number, nextIncorrect: Word[]) => {
    awaitingAdvanceRef.current = true;
    if (currentIndex < plan.length - 1) {
      persistSnapshot({
        currentIndex: currentIndex + 1,
        choices: [],
        userAnswer: "",
        score: nextScore,
        incorrectWords: nextIncorrect,
        answeredCount: currentIndex + 1,
        questionTimer: 0,
      });
    } else {
      persistSnapshot({
        currentIndex,
        choices: [],
        userAnswer: "",
        score: nextScore,
        incorrectWords: nextIncorrect,
        answeredCount: plan.length,
        questionTimer: 0,
        pendingCompletion: true,
      });
    }

    setTimeout(() => {
      if (currentIndex < plan.length - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        navigateToResult(nextScore, nextIncorrect, plan.length, elapsedSecondsRef.current);
      }
    }, answerDelay * 1000);
  };

  // Multiple choice answer
  const handleMultipleAnswer = (answer: string) => {
    if (selectedAnswer !== null) return;
    const current = plan[currentIndex];
    const correctAnswer = current.questionDirection === "meaning-to-word" ? current.word.word : current.word.meaning;
    const correct = answer === correctAnswer;

    setSelectedAnswer(answer);
    setIsCorrect(correct);
    const nextScore = correct ? score + 1 : score;
    const nextIncorrect = correct ? incorrectWords : [...incorrectWords, current.word];

    if (correct) { playCorrectSound(); setScore(nextScore); }
    else { playIncorrectSound(); setIncorrectWords(nextIncorrect); }
    goNext(nextScore, nextIncorrect);
  };

  // Writing answer
  const handleWritingSubmit = () => {
    if (isSubmitted || !userAnswer.trim()) return;
    const current = plan[currentIndex];
    const correctAnswer = current.word.word;
    const correct = answersMatch(userAnswer, correctAnswer);

    setIsSubmitted(true);
    setIsCorrect(correct);
    const nextScore = correct ? score + 1 : score;
    const nextIncorrect = correct ? incorrectWords : [...incorrectWords, current.word];

    if (correct) { playCorrectSound(); setScore(nextScore); }
    else { playIncorrectSound(); setIncorrectWords(nextIncorrect); }
    goNext(nextScore, nextIncorrect);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <img src={new URL('@/assets/junsuk-08.png', import.meta.url).href} alt="Loading" className="w-40 h-40 mx-auto mb-6 animate-bounce" />
          <p className="text-2xl font-semibold">로딩 중...</p>
        </div>
      </div>
    );
  }

  if (plan.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="mb-4">퀴즈할 단어가 없습니다.</p>
          <Button onClick={() => navigate(vocabIds.length > 1 ? "/vocabularies" : `/vocabularies/${id}`)}>돌아가기</Button>
        </div>
      </div>
    );
  }

  const current = plan[currentIndex];
  const progress = ((currentIndex + 1) / plan.length) * 100;
  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
  const questionSizeClass = fontSize === 'small' ? 'text-2xl' : fontSize === 'large' ? 'text-5xl' : 'text-4xl';
  const choiceSizeClass = fontSize === 'small' ? 'text-base' : fontSize === 'large' ? 'text-2xl' : 'text-lg';

  const question = current.type === "writing"
    ? current.word.meaning
    : current.questionDirection === "meaning-to-word" ? current.word.meaning : current.word.word;

  const typeLabel = current.type === "multiple" ? "객관식" : "주관식";
  const questionLabel = current.type === "writing"
    ? "뜻을 보고 단어를 입력하세요"
    : current.questionDirection === "meaning-to-word" ? "뜻에 해당하는 단어는?" : "단어의 뜻은?";

  return (
    <div className="min-h-screen bg-background">
      <Header
        title="랜덤 퀴즈"
        showBack
        onBack={() =>
          navigate(
            vocabIds.length > 1 || !id
              ? idsParam
                ? `/quiz/multi?ids=${idsParam}`
                : "/vocabularies"
              : `/quiz/${id}`
          )
        }
      />
      <div className="max-w-screen-xl mx-auto px-4 py-6">
        {/* Progress */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">{currentIndex + 1} / {plan.length}</span>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium px-2 py-1 rounded-full bg-secondary text-secondary-foreground">{typeLabel}</span>
              <span className="text-sm font-medium px-3 py-1 rounded-full bg-primary/10 text-primary">⏱ {formatTime(timer)}</span>
              <span className="text-sm font-medium">정답: {score} / {currentIndex + (isCorrect !== null ? 1 : 0)}</span>
            </div>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={currentIndex} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            {/* Question card */}
            <Card className="p-8 text-center bg-primary text-primary-foreground">
              <p className="text-sm opacity-80 mb-4">{questionLabel}</p>
              <h2 className={cn("font-bold mb-2", questionSizeClass)}>{question}</h2>
              {current.word.part_of_speech && current.type === "multiple" && current.questionDirection === "word-to-meaning" && (
                <p className="opacity-90 mt-2 text-lg">{current.word.part_of_speech}</p>
              )}
            </Card>

            {/* Answer area */}
            {current.type === "multiple" ? (
              <div className="grid grid-cols-1 gap-3 mt-6">
                {choices.map((choice, index) => {
                  const correctAnswer = current.questionDirection === "meaning-to-word" ? current.word.word : current.word.meaning;
                  const isThisCorrect = choice === correctAnswer;
                  const isSelected = choice === selectedAnswer;
                  let bgColor = "bg-card hover:bg-muted/50";
                  if (selectedAnswer !== null) {
                    if (isThisCorrect) bgColor = "bg-success/20 border-success";
                    else if (isSelected) bgColor = "bg-destructive/20 border-destructive";
                  }
                  return (
                    <Button key={index} variant="outline" className={cn("w-full h-auto py-4 justify-start", choiceSizeClass, bgColor, selectedAnswer !== null && "cursor-default")} onClick={() => handleMultipleAnswer(choice)} disabled={selectedAnswer !== null}>
                      <span className="font-semibold mr-3 text-muted-foreground">{String.fromCharCode(65 + index)}.</span>
                      <span className="flex-1 text-left">{choice}</span>
                      {selectedAnswer !== null && isThisCorrect && <Check className="w-5 h-5 text-success ml-2" />}
                      {selectedAnswer !== null && isSelected && !isThisCorrect && <X className="w-5 h-5 text-destructive ml-2" />}
                    </Button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="flex gap-2">
                  <Input
                    ref={inputRef}
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleWritingSubmit()}
                    placeholder="단어를 입력하세요..."
                    disabled={isSubmitted}
                    className={cn("text-lg h-14", isSubmitted && isCorrect && "border-success", isSubmitted && !isCorrect && "border-destructive")}
                    autoFocus
                  />
                  <Button onClick={handleWritingSubmit} disabled={isSubmitted || !userAnswer.trim()} className="h-14 px-6">확인</Button>
                </div>
                {isSubmitted && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    <Card className={cn("p-4", isCorrect ? "bg-success/10 border-success" : "bg-destructive/10 border-destructive")}>
                      <div className="flex items-center gap-2 mb-2">
                        {isCorrect ? <Check className="w-5 h-5 text-success" /> : <X className="w-5 h-5 text-destructive" />}
                        <span className="font-bold">{isCorrect ? "정답!" : "오답"}</span>
                      </div>
                      {!isCorrect && <p className="text-sm">정답: <span className="font-bold text-primary">{current.word.word}</span></p>}
                    </Card>
                  </motion.div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default QuizRandom;
