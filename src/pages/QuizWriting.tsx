import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuizSound } from "@/hooks/useQuizSound";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, X, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { apiValidateMeaning } from "@/services/api";
import { getLocalSettings } from "@/utils/localVocabHelper";
import { loadWordsWithOffline } from "@/services/offlineVocabularyService";
import { normalizeAnswer as normalizeText, answersMatch } from "@/lib/answerMatching";
import { studyNotes } from "@/lib/studyNotes";
import {
  buildQuizScopeKey,
  clearActiveQuizSession,
  getActiveQuizSession,
  resolveVocabDisplayInfo,
  saveActiveQuizSession,
} from "@/lib/quizSessionStorage";

interface Word {
  id: string;
  word: string;
  meaning: string;
  vocabulary_id?: string | null;
}

const QuizWriting = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { playCorrectSound, playIncorrectSound } = useQuizSound();
  
  const [words, setWords] = useState<Word[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [incorrectWords, setIncorrectWords] = useState<Word[]>([]);
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>('medium');

  const elapsedSecondsRef = useRef(0);
  const awaitingAdvanceRef = useRef(false);
  const completedRef = useRef(false);
  const vocabDisplayRef = useRef<{ vocabularyName: string; chapterName: string | null }>({
    vocabularyName: "단어장",
    chapterName: null,
  });

  const isRandom = searchParams.get("random") === "true";
  const answerDelay = parseFloat(searchParams.get("delay") || "2");
  const chapterId = searchParams.get("chapter");
  const isRetry = searchParams.get("retry") === "true";
  const incorrectIds = searchParams.get("incorrectIds")?.split(",") || [];
  const idsParam = searchParams.get("ids");
  const vocabIds = (idsParam ? idsParam.split(",") : [id]).filter((v): v is string => Boolean(v));
  const questionType = searchParams.get("type") || "meaning-to-word";
  const questionCountParam = searchParams.get("count");
  const favoritesOnly = searchParams.get("favoritesOnly") === "true";

  const scopeKey = buildQuizScopeKey({
    quizType: "writing",
    vocabIds,
    chapterId,
    isRetry,
    incorrectIds,
    variant: `${questionType}:${questionCountParam || "all"}${favoritesOnly ? ":fav" : ""}`,
  });
  const resumeUrl = `${location.pathname}${location.search}`;

  const navigateToResult = (finalScore: number, finalIncorrect: Word[], totalWords: number, elapsedSeconds: number) => {
    completedRef.current = true;
    clearActiveQuizSession(user?.id, scopeKey);
    const params = new URLSearchParams({
      score: finalScore.toString(),
      total: totalWords.toString(),
      incorrect: encodeURIComponent(JSON.stringify(finalIncorrect)),
      quizType: "writing",
      questionType,
      delay: answerDelay.toString(),
      time: elapsedSeconds.toString(),
    });
    if (chapterId) {
      params.append("chapter", chapterId);
    }
    if (vocabIds.length > 1 || !id) {
      params.append("ids", vocabIds.join(","));
      navigate(`/quiz/multi/result?${params.toString()}`, { replace: true });
    } else {
      navigate(`/quiz/${id}/result?${params.toString()}`, { replace: true });
    }
  };

  const persistSnapshot = (overrides?: Partial<{
    words: Word[];
    currentIndex: number;
    userAnswer: string;
    score: number;
    incorrectWords: Word[];
    answeredCount: number;
    pendingCompletion: boolean;
  }>) => {
    const activeWords = overrides?.words ?? words;
    if (completedRef.current || activeWords.length === 0) return;
    const idx = overrides?.currentIndex ?? currentIndex;
    saveActiveQuizSession(user?.id, {
      version: 1,
      scopeKey,
      userKey: user?.id || "guest",
      quizType: "writing",
      vocabId: vocabIds.length > 1 || !id ? null : id,
      vocabIds,
      isMultiVocab: vocabIds.length > 1 || !id,
      vocabularyName: vocabDisplayRef.current.vocabularyName,
      chapterId: chapterId || null,
      chapterName: vocabDisplayRef.current.chapterName,
      resumeUrl,
      updatedAt: Date.now(),
      totalCount: activeWords.length,
      answeredCount: overrides?.answeredCount ?? idx,
      score: overrides?.score ?? score,
      incorrectWords: overrides?.incorrectWords ?? incorrectWords,
      elapsedSeconds: elapsedSecondsRef.current,
      pendingCompletion: overrides?.pendingCompletion,
      words: activeWords,
      currentIndex: idx,
      userAnswer: overrides?.userAnswer ?? userAnswer,
    });
  };

  useEffect(() => {
    if (words.length > 0 && !loading) {
      const interval = setInterval(() => {
        if (!document.hidden && !isSubmitted) {
          elapsedSecondsRef.current += 1;
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [words.length, loading, isSubmitted]);

  useEffect(() => {
    if (words.length > 0 && !isSubmitted && !completedRef.current && !awaitingAdvanceRef.current) {
      persistSnapshot();
    }
  }, [words, currentIndex, userAnswer, score, incorrectWords, isSubmitted, user?.id]);

  const latestFlushRef = useRef<() => void>(() => {});
  latestFlushRef.current = () => {
    if (words.length > 0 && !completedRef.current && !awaitingAdvanceRef.current && !isSubmitted) {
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
      if (saved && saved.words && saved.words.length > 0) {
        vocabDisplayRef.current = {
          vocabularyName: saved.vocabularyName || "단어장",
          chapterName: saved.chapterName ?? null,
        };
        if (saved.pendingCompletion) {
          navigateToResult(
            saved.score || 0,
            (saved.incorrectWords || []).map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null })),
            saved.words.length,
            saved.elapsedSeconds || 0,
          );
          return;
        }
        const restoredWords: Word[] = saved.words.map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null }));
        const restoredIdx = Math.min(Math.max(0, saved.currentIndex ?? 0), restoredWords.length - 1);
        elapsedSecondsRef.current = saved.elapsedSeconds || 0;
        setScore(saved.score || 0);
        setIncorrectWords((saved.incorrectWords || []).map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null })));
        setUserAnswer(saved.userAnswer || "");
        setCurrentIndex(restoredIdx);
        setWords(restoredWords);
        setLoading(false);
        return;
      }

      const [loadedWords, displayInfo] = await Promise.all([
        loadWordsWithOffline(user?.id, vocabIds),
        resolveVocabDisplayInfo(user?.id, vocabIds, chapterId),
      ]);
      vocabDisplayRef.current = displayInfo;

      let wordsData: Word[] = loadedWords.map(word => ({
        id: word.id,
        word: word.word,
        meaning: word.meaning,
        vocabulary_id: word.vocabulary_id ?? (vocabIds.length === 1 ? vocabIds[0] : null),
      }));

      if (chapterId) {
        const chapterIds = new Set(loadedWords.filter(word => word.chapter_id === chapterId).map(word => word.id));
        wordsData = wordsData.filter(word => chapterIds.has(word.id));
      }
      if (favoritesOnly) {
        const favIds = studyNotes.getFavoriteIdsForVocabularies(vocabIds);
        wordsData = wordsData.filter(word => favIds.has(word.id));
      }
      if (isRetry && incorrectIds.length > 0) wordsData = wordsData.filter(word => incorrectIds.includes(word.id));

      // When random order is off, keep the exact order words were entered (order_index).
      if (isRandom && !isRetry) {
        wordsData = [...wordsData].sort(() => Math.random() - 0.5);
      }

      if (questionCountParam && !isRetry) {
        const count = parseInt(questionCountParam);
        if (!isNaN(count) && count > 0) {
          wordsData = wordsData.slice(0, count);
        }
      }

      setWords(wordsData);
      if (wordsData.length > 0) {
        persistSnapshot({
          words: wordsData,
          currentIndex: 0,
          userAnswer: "",
          score: 0,
          incorrectWords: [],
          answeredCount: 0,
        });
      }
    } catch (error) {
      console.error("Error loading words:", error);
      toast.error("단어를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // Check if user's meaning answer matches any part of the stored meaning
  const checkMeaningLocally = (userAns: string, correctMeaning: string): boolean => {
    const normalized = normalizeText(userAns);
    if (!normalized) return false;

    // Split stored meaning by common delimiters
    const meanings = correctMeaning.split(/[,;/]/).map(m => normalizeText(m));
    
    // Check if user answer matches any meaning part
    return meanings.some(m => m && (m === normalized || m.includes(normalized) || normalized.includes(m)));
  };

  // AI-based validation for meaning answers
  const validateMeaningWithAI = async (word: string, userAns: string, correctMeaning: string): Promise<boolean> => {
    try {
      const data: any = await apiValidateMeaning(word, userAns, correctMeaning);
      return data?.valid === true;
    } catch (e) {
      console.error("AI validation failed:", e);
      return false;
    }
  };

  const handleSubmit = async () => {
    if (isSubmitted || isChecking) return;

    const currentWord = words[currentIndex];
    let correct = false;

    if (questionType === "meaning-to-word") {
      // Original: type the word
      correct = answersMatch(userAnswer, currentWord.word);
    } else {
      // word-to-meaning: type the meaning
      setIsChecking(true);
      
      // Step 1: Local check
      correct = checkMeaningLocally(userAnswer, currentWord.meaning);
      
      // Step 2: If local check fails, try AI validation
      if (!correct && userAnswer.trim().length > 0 && navigator.onLine) {
        correct = await validateMeaningWithAI(currentWord.word, userAnswer, currentWord.meaning);
      }
      
      setIsChecking(false);
    }

    awaitingAdvanceRef.current = true;
    setIsSubmitted(true);
    setIsCorrect(correct);

    const nextScore = correct ? score + 1 : score;
    const nextIncorrect = correct ? incorrectWords : [...incorrectWords, currentWord];

    if (correct) {
      playCorrectSound();
      setScore(nextScore);
    } else {
      playIncorrectSound();
      setIncorrectWords(nextIncorrect);
    }

    if (currentIndex < words.length - 1) {
      persistSnapshot({
        currentIndex: currentIndex + 1,
        userAnswer: "",
        score: nextScore,
        incorrectWords: nextIncorrect,
        answeredCount: currentIndex + 1,
      });
    } else {
      persistSnapshot({
        currentIndex,
        userAnswer: "",
        score: nextScore,
        incorrectWords: nextIncorrect,
        answeredCount: words.length,
        pendingCompletion: true,
      });
    }

    setTimeout(() => {
      if (currentIndex < words.length - 1) {
        awaitingAdvanceRef.current = false;
        setCurrentIndex(currentIndex + 1);
        setUserAnswer("");
        setIsSubmitted(false);
        setIsCorrect(null);
      } else {
        navigateToResult(nextScore, nextIncorrect, words.length, elapsedSecondsRef.current);
      }
    }, answerDelay * 1000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <img 
            src={new URL('@/assets/junsuk-08.png', import.meta.url).href} 
            alt="Junsuk surprised" 
            className="w-40 h-40 mx-auto mb-6 animate-bounce"
          />
          <p className="text-2xl font-semibold">로딩 중...</p>
        </div>
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <img 
            src={new URL('@/assets/junsuk-16.png', import.meta.url).href} 
            alt="Junsuk shy" 
            className="w-24 h-24 mx-auto mb-4"
          />
          <p className="mb-4">퀴즈할 단어가 없습니다.</p>
          <Button onClick={() => navigate(vocabIds.length > 1 ? "/vocabularies" : `/vocabularies/${id}`)}>
            돌아가기
          </Button>
        </div>
      </div>
    );
  }

  const currentWord = words[currentIndex];
  const progress = ((currentIndex + 1) / words.length) * 100;
  
  const questionSizeClass = fontSize === 'small' ? 'text-2xl' : fontSize === 'large' ? 'text-5xl' : 'text-3xl';
  const inputSizeClass = fontSize === 'small' ? 'text-base' : fontSize === 'large' ? 'text-2xl' : 'text-xl';
  const answerSizeClass = fontSize === 'small' ? 'text-lg' : fontSize === 'large' ? 'text-3xl' : 'text-2xl';

  const isWordToMeaning = questionType === "word-to-meaning";
  const questionText = isWordToMeaning ? currentWord.word : currentWord.meaning;
  const correctAnswer = isWordToMeaning ? currentWord.meaning : currentWord.word;
  const placeholderText = isWordToMeaning ? "뜻을 입력하세요" : "단어를 입력하세요";
  const promptText = isWordToMeaning 
    ? "다음 단어의 뜻을 입력하세요" 
    : "다음 뜻에 해당하는 단어를 입력하세요";

  return (
    <div className="min-h-screen bg-background">
      <Header
        title="주관식 퀴즈"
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
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">
              {currentIndex + 1} / {words.length}
            </span>
            <span className="text-sm font-medium">
              정답: {score} / {currentIndex + (isCorrect !== null ? 1 : 0)}
            </span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <Card className="p-8 text-center bg-gradient-card">
              <p className="text-sm text-muted-foreground mb-4">
                {promptText}
              </p>
              <h2 className={`font-bold mb-2 ${questionSizeClass}`}>{questionText}</h2>
            </Card>

            <div className="space-y-4">
              <Input
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !isSubmitted && !isChecking) {
                    handleSubmit();
                  }
                }}
                placeholder={placeholderText}
                className={`py-6 ${inputSizeClass}`}
                disabled={isSubmitted || isChecking}
                autoFocus
              />

              {isSubmitted && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className={`p-6 ${
                    isCorrect 
                      ? "bg-success/20 border-success" 
                      : "bg-destructive/20 border-destructive"
                  }`}>
                    <div className="flex items-center gap-3">
                      {isCorrect ? (
                        <Check className="w-6 h-6 text-success" />
                      ) : (
                        <X className="w-6 h-6 text-destructive" />
                      )}
                      <div className="flex-1">
                        <p className={`font-semibold ${fontSize === 'small' ? 'text-base' : fontSize === 'large' ? 'text-xl' : 'text-lg'}`}>
                          {isCorrect ? "정답입니다!" : "틀렸습니다"}
                        </p>
                        {!isCorrect && (
                          <p className={`mt-1 ${fontSize === 'small' ? 'text-sm' : fontSize === 'large' ? 'text-lg' : 'text-base'}`}>
                            정답: <span className={`font-semibold ${answerSizeClass}`}>{correctAnswer}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              )}

              {!isSubmitted && (
                <Button
                  onClick={handleSubmit}
                  disabled={!userAnswer.trim() || isChecking}
                  className="w-full"
                  size="lg"
                >
                  {isChecking ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      채점 중...
                    </span>
                  ) : "제출"}
                </Button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default QuizWriting;
