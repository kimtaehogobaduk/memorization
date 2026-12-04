import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Check, X, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isLocalVocab, loadLocalWords } from "@/utils/localVocabHelper";
import { useQuizSound } from "@/hooks/useQuizSound";
import { apiGradeSentence } from "@/services/api";
import { studyNotes } from "@/lib/studyNotes";
import {
  buildQuizScopeKey,
  clearActiveQuizSession,
  getActiveQuizSession,
  resolveVocabDisplayInfo,
  saveActiveQuizSession,
} from "@/lib/quizSessionStorage";
import { filterWordsByChapters, parseChapterIdsFromSearchParams, serializeChapterIds } from "@/lib/chapterFilter";

interface Word { id: string; word: string; meaning: string; vocabulary_id?: string | null; }

const QuizSentence = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { playCorrectSound, playIncorrectSound } = useQuizSound();

  const [words, setWords] = useState<Word[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sentence, setSentence] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<{ correct: boolean; reason: string } | null>(null);
  const [score, setScore] = useState(0);
  const [incorrectWords, setIncorrectWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);

  const elapsedSecondsRef = useRef(0);
  const completedRef = useRef(false);
  const vocabDisplayRef = useRef<{ vocabularyName: string; chapterName: string | null }>({
    vocabularyName: "단어장",
    chapterName: null,
  });

  const isRandom = searchParams.get("random") === "true";
  const chapterIds = parseChapterIdsFromSearchParams(searchParams);
  const chapterId = serializeChapterIds(chapterIds);
  const isRetry = searchParams.get("retry") === "true";
  const incorrectIds = searchParams.get("incorrectIds")?.split(",") || [];
  const idsParam = searchParams.get("ids");
  const vocabIds = (idsParam ? idsParam.split(",") : [id]).filter((v): v is string => Boolean(v));
  const questionCountParam = searchParams.get("count");
  const favoritesOnly = searchParams.get("favoritesOnly") === "true";

  const scopeKey = buildQuizScopeKey({
    quizType: "sentence",
    vocabIds,
    chapterId,
    isRetry,
    incorrectIds,
    variant: `${questionCountParam || "all"}${favoritesOnly ? ":fav" : ""}`,
  });
  const resumeUrl = `${location.pathname}${location.search}`;

  const persistSnapshot = (overrides?: Partial<{
    words: Word[];
    currentIndex: number;
    sentence: string;
    sentenceResult: { correct: boolean; reason: string } | null;
    score: number;
    incorrectWords: Word[];
    answeredCount: number;
  }>) => {
    const activeWords = overrides?.words ?? words;
    if (completedRef.current || activeWords.length === 0) return;
    const idx = overrides?.currentIndex ?? currentIndex;
    const activeRes = overrides?.sentenceResult !== undefined ? overrides.sentenceResult : result;
    saveActiveQuizSession(user?.id, {
      version: 1,
      scopeKey,
      userKey: user?.id || "guest",
      quizType: "sentence",
      vocabId: vocabIds.length > 1 || !id ? null : id,
      vocabIds,
      isMultiVocab: vocabIds.length > 1 || !id,
      vocabularyName: vocabDisplayRef.current.vocabularyName,
      chapterId: chapterId || null,
      chapterName: vocabDisplayRef.current.chapterName,
      resumeUrl,
      updatedAt: Date.now(),
      totalCount: activeWords.length,
      answeredCount: overrides?.answeredCount ?? (idx + (activeRes ? 1 : 0)),
      score: overrides?.score ?? score,
      incorrectWords: overrides?.incorrectWords ?? incorrectWords,
      elapsedSeconds: elapsedSecondsRef.current,
      words: activeWords,
      currentIndex: idx,
      sentence: overrides?.sentence ?? sentence,
      sentenceResult: activeRes,
    });
  };

  useEffect(() => {
    if (words.length > 0 && !loading) {
      const interval = setInterval(() => {
        if (!document.hidden && !result) {
          elapsedSecondsRef.current += 1;
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [words.length, loading, result]);

  useEffect(() => {
    if (words.length > 0 && !completedRef.current) {
      persistSnapshot();
    }
  }, [words, currentIndex, sentence, result, score, incorrectWords, user?.id]);

  const latestFlushRef = useRef<() => void>(() => {});
  latestFlushRef.current = () => {
    if (words.length > 0 && !completedRef.current) {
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
    if (!authLoading && vocabIds.length > 0) {
      loadWords();
    }
  }, [id, idsParam, authLoading]);

  const loadWords = async () => {
    try {
      setLoading(true);

      const saved = getActiveQuizSession(user?.id, scopeKey);
      if (saved && saved.words && saved.words.length > 0) {
        vocabDisplayRef.current = {
          vocabularyName: saved.vocabularyName || "단어장",
          chapterName: saved.chapterName ?? null,
        };
        const restoredWords: Word[] = saved.words.map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null }));
        const restoredIdx = Math.min(Math.max(0, saved.currentIndex ?? 0), restoredWords.length - 1);
        elapsedSecondsRef.current = saved.elapsedSeconds || 0;
        setScore(saved.score || 0);
        setIncorrectWords((saved.incorrectWords || []).map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null })));
        setSentence(saved.sentence || "");
        setResult(saved.sentenceResult ?? null);
        setCurrentIndex(restoredIdx);
        setWords(restoredWords);
        setLoading(false);
        return;
      }

      const displayInfo = await resolveVocabDisplayInfo(user?.id, vocabIds, chapterId);
      vocabDisplayRef.current = displayInfo;

      const hasLocal = vocabIds.some(vid => vid && isLocalVocab(vid));
      let wordsData: Word[] = [];
      if (hasLocal) {
        for (const vid of vocabIds) {
          if (vid && isLocalVocab(vid)) {
            wordsData.push(
              ...filterWordsByChapters(loadLocalWords(vid), chapterIds)
                .map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: vid })),
            );
          }
        }
      } else {
        let q = supabase.from("words").select("id, word, meaning, vocabulary_id").in("vocabulary_id", vocabIds).order("order_index", { ascending: true }).order("created_at", { ascending: true }).limit(10000);
        if (chapterIds.length > 0) q = q.in("chapter_id", chapterIds);
        if (isRetry && incorrectIds.length > 0) q = q.in("id", incorrectIds);
        const { data, error } = await q;
        if (error) throw error;
        wordsData = data || [];
        if (wordsData.length === 0 && vocabIds.length === 1 && vocabIds[0]) {
          const { fetchLinkSharedVocabulary, getActiveShareToken } = await import("@/services/analyticsApi");
          const shareToken = getActiveShareToken(vocabIds[0]);
          if (shareToken) {
            const bundle = await fetchLinkSharedVocabulary(vocabIds[0], shareToken).catch(() => null);
            if (bundle?.words?.length) {
              wordsData = filterWordsByChapters(
                bundle.words.map((w) => ({
                  ...w,
                  chapter_id: typeof w.chapter_id === "string" ? w.chapter_id : null,
                })),
                chapterIds,
              )
                .map(w => ({
                  id: String(w.id ?? ""),
                  word: String(w.word ?? ""),
                  meaning: String(w.meaning ?? ""),
                  vocabulary_id: typeof w.vocabulary_id === "string" ? w.vocabulary_id : vocabIds[0],
                }));
            }
          }
        }
      }
      if (favoritesOnly) {
        const favIds = studyNotes.getFavoriteIdsForVocabularies(vocabIds);
        wordsData = wordsData.filter(w => favIds.has(w.id));
      }
      if (isRetry && incorrectIds.length > 0) wordsData = wordsData.filter(w => incorrectIds.includes(w.id));
      if (isRandom && !isRetry) wordsData = [...wordsData].sort(() => Math.random() - 0.5);
      if (questionCountParam && !isRetry) {
        const c = parseInt(questionCountParam);
        if (!isNaN(c) && c > 0) wordsData = wordsData.slice(0, c);
      }
      setWords(wordsData);
      if (wordsData.length > 0) {
        persistSnapshot({
          words: wordsData,
          currentIndex: 0,
          sentence: "",
          sentenceResult: null,
          score: 0,
          incorrectWords: [],
          answeredCount: 0,
        });
      }
    } catch (e) {
      console.error(e);
      toast.error("단어를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (isChecking || result || !sentence.trim()) return;
    const cw = words[currentIndex];
    setIsChecking(true);
    try {
      const res = await apiGradeSentence(cw.word, cw.meaning, sentence.trim()) as { correct: boolean; reason: string; fallback?: boolean };
      const gradedResult = { correct: res.correct, reason: res.reason };
      setResult(gradedResult);
      const nextScore = res.correct ? score + 1 : score;
      const nextIncorrect = res.correct ? incorrectWords : [...incorrectWords, cw];
      if (res.correct) { playCorrectSound(); setScore(nextScore); }
      else { playIncorrectSound(); setIncorrectWords(nextIncorrect); }
      persistSnapshot({
        sentenceResult: gradedResult,
        score: nextScore,
        incorrectWords: nextIncorrect,
        answeredCount: currentIndex + 1,
      });
    } catch (e) {
      console.error(e);
      toast.error("채점에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setIsChecking(false);
    }
  };

  const handleNext = () => {
    if (!result) return;
    if (currentIndex < words.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setSentence("");
      setResult(null);
      persistSnapshot({
        currentIndex: nextIdx,
        sentence: "",
        sentenceResult: null,
        answeredCount: nextIdx,
      });
    } else {
      completedRef.current = true;
      clearActiveQuizSession(user?.id, scopeKey);
      const params = new URLSearchParams({
        score: score.toString(),
        total: words.length.toString(),
        incorrect: encodeURIComponent(JSON.stringify(incorrectWords)),
        quizType: "sentence",
        time: elapsedSecondsRef.current.toString(),
      });
      if (chapterId) params.append("chapter", chapterId);
      if (vocabIds.length > 1 || !id) {
        params.append("ids", vocabIds.join(","));
        navigate(`/quiz/multi/result?${params.toString()}`, { replace: true });
      } else {
        navigate(`/quiz/${id}/result?${params.toString()}`, { replace: true });
      }
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-10 h-10 animate-spin" /></div>;
  }
  const backToQuizSetupUrl =
    vocabIds.length > 1 || !id
      ? idsParam
        ? `/quiz/multi?ids=${idsParam}`
        : "/vocabularies"
      : `/quiz/${id}`;

  if (words.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="mb-4">퀴즈할 단어가 없습니다.</p>
          <Button onClick={() => navigate(backToQuizSetupUrl)}>돌아가기</Button>
        </div>
      </div>
    );
  }

  const current = words[currentIndex];
  const progress = ((currentIndex + 1) / words.length) * 100;

  return (
    <div className="min-h-screen bg-background">
      <Header title="문장 작성 퀴즈" showBack onBack={() => navigate(backToQuizSetupUrl)} />
      <div className="max-w-screen-md mx-auto px-4 py-6">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">{currentIndex + 1} / {words.length}</span>
            <span className="text-sm font-medium">정답: {score}</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={currentIndex} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <Card className="p-8 text-center bg-primary text-primary-foreground mb-4">
              <p className="text-sm opacity-80 mb-2">아래 단어로 영어 문장을 만들어보세요</p>
              <h2 className="font-bold text-4xl">{current.word}</h2>
            </Card>

            <Textarea
              value={sentence}
              onChange={(e) => setSentence(e.target.value)}
              placeholder="이 단어를 사용한 영어 문장을 입력하세요..."
              disabled={!!result || isChecking}
              rows={4}
              className="text-lg"
            />

            {!result ? (
              <Button
                className="w-full mt-4 h-12"
                onClick={handleSubmit}
                disabled={isChecking || !sentence.trim()}
              >
                {isChecking ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />AI 채점 중...</> : "제출"}
              </Button>
            ) : (
              <>
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
                  <Card className={`p-4 ${result.correct ? "bg-success/10 border-success" : "bg-destructive/10 border-destructive"}`}>
                    <div className="flex items-center gap-2 mb-2">
                      {result.correct ? <Check className="w-5 h-5 text-success" /> : <X className="w-5 h-5 text-destructive" />}
                      <span className="font-bold">{result.correct ? "정답!" : "오답"}</span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{result.reason}</p>
                  </Card>
                </motion.div>
                <Button className="w-full mt-4 h-12" onClick={handleNext}>
                  <Check className="w-4 h-4 mr-2" />
                  {currentIndex < words.length - 1 ? "다음 문제" : "결과 보기"}
                </Button>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default QuizSentence;
