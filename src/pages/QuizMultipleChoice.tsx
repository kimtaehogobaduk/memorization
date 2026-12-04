import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuizSound } from "@/hooks/useQuizSound";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getLocalSettings } from "@/utils/localVocabHelper";
import { loadWordsWithOffline } from "@/services/offlineVocabularyService";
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

const QuizMultipleChoice = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { playCorrectSound, playIncorrectSound } = useQuizSound();
  
  const [words, setWords] = useState<Word[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [choices, setChoices] = useState<string[]>([]);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [timer, setTimer] = useState(0);
  const [incorrectWords, setIncorrectWords] = useState<Word[]>([]);
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>('medium');

  const elapsedSecondsRef = useRef(0);
  const timerRef = useRef(0);
  const skipNextQuestionResetRef = useRef(false);
  const awaitingAdvanceRef = useRef(false);
  const completedRef = useRef(false);
  const vocabDisplayRef = useRef<{ vocabularyName: string; chapterName: string | null }>({
    vocabularyName: "단어장",
    chapterName: null,
  });

  const questionType = searchParams.get("type") || "meaning-to-word";
  const choiceCount = parseInt(searchParams.get("choices") || "4");
  const isRandom = searchParams.get("random") === "true";
  const answerDelay = parseFloat(searchParams.get("delay") || "2");
  const chapterId = serializeChapterIds(parseChapterIdsFromSearchParams(searchParams));
  const isRetry = searchParams.get("retry") === "true";
  const incorrectIds = searchParams.get("incorrectIds")?.split(",") || [];
  const idsParam = searchParams.get("ids");
  const vocabIds = (idsParam ? idsParam.split(",") : [id]).filter((v): v is string => Boolean(v));
  const questionCountParam = searchParams.get("count");
  const favoritesOnly = searchParams.get("favoritesOnly") === "true";

  const scopeKey = buildQuizScopeKey({
    quizType: "multiple",
    vocabIds,
    chapterId,
    isRetry,
    incorrectIds,
    variant: `${questionType}:${choiceCount}:${questionCountParam || "all"}${favoritesOnly ? ":fav" : ""}`,
  });
  const resumeUrl = `${location.pathname}${location.search}`;

  const navigateToResult = (finalScore: number, finalIncorrect: Word[], totalWords: number, elapsedSeconds: number) => {
    completedRef.current = true;
    clearActiveQuizSession(user?.id, scopeKey);
    const params = new URLSearchParams({
      score: finalScore.toString(),
      total: totalWords.toString(),
      incorrect: encodeURIComponent(JSON.stringify(finalIncorrect)),
      quizType: "multiple",
      questionType,
      choices: choiceCount.toString(),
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
    choices: string[];
    score: number;
    incorrectWords: Word[];
    answeredCount: number;
    questionTimer: number;
    pendingCompletion: boolean;
  }>) => {
    const activeWords = overrides?.words ?? words;
    if (completedRef.current || activeWords.length === 0) return;
    const idx = overrides?.currentIndex ?? currentIndex;
    saveActiveQuizSession(user?.id, {
      version: 1,
      scopeKey,
      userKey: user?.id || "guest",
      quizType: "multiple",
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
      questionTimer: overrides?.questionTimer ?? timerRef.current,
      pendingCompletion: overrides?.pendingCompletion,
      words: activeWords,
      currentIndex: idx,
      choices: overrides?.choices ?? choices,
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

  useEffect(() => {
    if (words.length > 0 && currentIndex < words.length) {
      awaitingAdvanceRef.current = false;
      if (skipNextQuestionResetRef.current) {
        skipNextQuestionResetRef.current = false;
        return;
      }
      const nextChoices = generateChoices();
      setTimer(0);
      timerRef.current = 0;
      persistSnapshot({
        words,
        currentIndex,
        choices: nextChoices,
        answeredCount: currentIndex,
        questionTimer: 0,
      });
    }
  }, [currentIndex, words]);

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  useEffect(() => {
    if (selectedAnswer === null && words.length > 0) {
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
  }, [selectedAnswer, words]);

  const latestFlushRef = useRef<() => void>(() => {});
  latestFlushRef.current = () => {
    if (words.length > 0 && !completedRef.current && !awaitingAdvanceRef.current && selectedAnswer === null) {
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
            (saved.incorrectWords || []).map(w => ({
              id: w.id,
              word: w.word,
              meaning: w.meaning,
              part_of_speech: w.part_of_speech ?? null,
              vocabulary_id: w.vocabulary_id ?? null,
            })),
            saved.words.length,
            saved.elapsedSeconds || 0,
          );
          return;
        }

        const restoredWords: Word[] = saved.words.map(w => ({
          id: w.id,
          word: w.word,
          meaning: w.meaning,
          part_of_speech: w.part_of_speech ?? null,
          vocabulary_id: w.vocabulary_id ?? null,
        }));
        const restoredIdx = Math.min(Math.max(0, saved.currentIndex ?? 0), restoredWords.length - 1);
        const restoredChoices = Array.isArray(saved.choices) ? saved.choices : [];

        elapsedSecondsRef.current = saved.elapsedSeconds || 0;
        const restoredQuestionTimer = saved.questionTimer || 0;
        timerRef.current = restoredQuestionTimer;
        setTimer(restoredQuestionTimer);
        setScore(saved.score || 0);
        setIncorrectWords(
          (saved.incorrectWords || []).map(w => ({
            id: w.id,
            word: w.word,
            meaning: w.meaning,
            part_of_speech: w.part_of_speech ?? null,
            vocabulary_id: w.vocabulary_id ?? null,
          })),
        );
        if (restoredChoices.length > 0) {
          skipNextQuestionResetRef.current = true;
          setChoices(restoredChoices);
        }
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
    } catch (error) {
      console.error("Error loading words:", error);
      toast.error("단어를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const generateChoices = (): string[] => {
    const currentWord = words[currentIndex];
    const correctAnswer = questionType === "meaning-to-word" ? currentWord.word : currentWord.meaning;
    
    const otherWords = words.filter((_, i) => i !== currentIndex);
    const shuffled = otherWords.sort(() => Math.random() - 0.5);
    const wrongChoices = shuffled
      .slice(0, choiceCount - 1)
      .map(w => questionType === "meaning-to-word" ? w.word : w.meaning);

    const allChoices = [correctAnswer, ...wrongChoices].sort(() => Math.random() - 0.5);
    setChoices(allChoices);
    setSelectedAnswer(null);
    setIsCorrect(null);
    return allChoices;
  };

  const handleAnswer = (answer: string) => {
    if (selectedAnswer !== null) return;
    awaitingAdvanceRef.current = true;

    const currentWord = words[currentIndex];
    const correctAnswer = questionType === "meaning-to-word" ? currentWord.word : currentWord.meaning;
    const correct = answer === correctAnswer;

    setSelectedAnswer(answer);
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
        choices: [],
        score: nextScore,
        incorrectWords: nextIncorrect,
        answeredCount: currentIndex + 1,
        questionTimer: 0,
      });
    } else {
      persistSnapshot({
        currentIndex,
        choices: [],
        score: nextScore,
        incorrectWords: nextIncorrect,
        answeredCount: words.length,
        questionTimer: 0,
        pendingCompletion: true,
      });
    }

    setTimeout(() => {
      if (currentIndex < words.length - 1) {
        setCurrentIndex(currentIndex + 1);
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
  const question = questionType === "meaning-to-word" ? currentWord.meaning : currentWord.word;
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  const questionSizeClass = fontSize === 'small' ? 'text-2xl' : fontSize === 'large' ? 'text-5xl' : 'text-4xl';
  const choiceSizeClass = fontSize === 'small' ? 'text-base' : fontSize === 'large' ? 'text-2xl' : 'text-lg';

  return (
    <div className="min-h-screen bg-background">
      <Header
        title="객관식 퀴즈"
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
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium px-3 py-1 rounded-full bg-primary/10 text-primary">
                ⏱ {formatTime(timer)}
              </span>
              <span className="text-sm font-medium">
                정답: {score} / {currentIndex + (isCorrect !== null ? 1 : 0)}
              </span>
            </div>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <div className="space-y-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Card className="p-8 text-center bg-primary text-primary-foreground">
                <p className="text-sm opacity-80 mb-4">
                  {questionType === "meaning-to-word" ? "뜻에 해당하는 단어는?" : "단어의 뜻은?"}
                </p>
                <h2 className={cn("font-bold mb-2", questionSizeClass)}>{question}</h2>
                {currentWord.part_of_speech && questionType === "word-to-meaning" && (
                  <p className={cn("opacity-90 mt-2", fontSize === 'small' ? 'text-base' : fontSize === 'large' ? 'text-xl' : 'text-lg')}>{currentWord.part_of_speech}</p>
                )}
              </Card>

              <div className="grid grid-cols-1 gap-3 mt-6">
                {choices.map((choice, index) => {
                  const correctAnswer = questionType === "meaning-to-word" ? currentWord.word : currentWord.meaning;
                  const isThisCorrect = choice === correctAnswer;
                  const isSelected = choice === selectedAnswer;
                  
                  let bgColor = "bg-card hover:bg-muted/50";
                  if (selectedAnswer !== null) {
                    if (isThisCorrect) {
                      bgColor = "bg-success/20 border-success";
                    } else if (isSelected && !isThisCorrect) {
                      bgColor = "bg-destructive/20 border-destructive";
                    }
                  }

                  return (
                    <Button
                      key={index}
                      variant="outline"
                      className={cn(
                        "w-full h-auto py-4 justify-start",
                        choiceSizeClass,
                        bgColor,
                        selectedAnswer !== null && "cursor-default"
                      )}
                      onClick={() => handleAnswer(choice)}
                      disabled={selectedAnswer !== null}
                    >
                      <span className="font-semibold mr-3 text-muted-foreground">
                        {String.fromCharCode(65 + index)}.
                      </span>
                      <span className="flex-1 text-left">{choice}</span>
                      {selectedAnswer !== null && isThisCorrect && (
                        <Check className="w-5 h-5 text-success ml-2" />
                      )}
                      {selectedAnswer !== null && isSelected && !isThisCorrect && (
                        <X className="w-5 h-5 text-destructive ml-2" />
                      )}
                    </Button>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default QuizMultipleChoice;
