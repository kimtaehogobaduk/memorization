import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuizSound } from "@/hooks/useQuizSound";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { loadWordsWithOffline } from "@/services/offlineVocabularyService";
import {
  buildQuizScopeKey,
  clearActiveQuizSession,
  getActiveQuizSession,
  resolveVocabDisplayInfo,
  saveActiveQuizSession,
} from "@/lib/quizSessionStorage";
import { studyNotes } from "@/lib/studyNotes";
import { filterWordsByChapters, parseChapterIdsFromSearchParams, serializeChapterIds } from "@/lib/chapterFilter";

interface Word {
  id: string;
  word: string;
  meaning: string;
  vocabulary_id?: string | null;
}

interface MatchPair {
  id: string;
  word: Word;
  matched: boolean;
}

const DYNAMIC_SLOTS = 7;

const QuizMatching = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { playMatchSound, playIncorrectSound } = useQuizSound();

  const [allWords, setAllWords] = useState<Word[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [leftPairs, setLeftPairs] = useState<MatchPair[]>([]);
  const [rightPairs, setRightPairs] = useState<MatchPair[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [incorrectWords, setIncorrectWords] = useState<Word[]>([]);
  const dynamicMode = searchParams.get("dynamic") === "true";

  // ── Dynamic mode state ──
  const [dynLeft, setDynLeft] = useState<Word[]>([]);
  const [dynRight, setDynRight] = useState<Word[]>([]);
  const [dynUsedIds, setDynUsedIds] = useState<Set<string>>(new Set());
  const [dynFinished, setDynFinished] = useState(false);

  // ── Timer ──
  const [timer, setTimer] = useState(0);
  const [timerActive, setTimerActive] = useState(false);

  const timerRef = useRef(0);
  const skipNextStaticSetupRef = useRef(false);
  const skipNextDynamicInitRef = useRef(false);
  const skipNextTimerResetRef = useRef(false);
  const awaitingAdvanceRef = useRef(false);
  const completedRef = useRef(false);
  const vocabDisplayRef = useRef<{ vocabularyName: string; chapterName: string | null }>({
    vocabularyName: "단어장",
    chapterName: null,
  });

  const isRandom = searchParams.get("random") === "true";
  const chapterId = serializeChapterIds(parseChapterIdsFromSearchParams(searchParams));
  const wordsPerPage = 6;
  const isRetry = searchParams.get("retry") === "true";
  const incorrectIds = searchParams.get("incorrectIds")?.split(",") || [];
  const idsParam = searchParams.get("ids");
  const vocabIds = (idsParam ? idsParam.split(",") : [id]).filter((v): v is string => Boolean(v));
  const favoritesOnly = searchParams.get("favoritesOnly") === "true";

  const scopeKey = buildQuizScopeKey({
    quizType: "matching",
    vocabIds,
    chapterId,
    isRetry,
    incorrectIds,
    variant: `${dynamicMode ? "dynamic" : "static"}${favoritesOnly ? ":fav" : ""}`,
  });
  const resumeUrl = `${location.pathname}${location.search}`;

  const persistSnapshot = (overrides?: Partial<{
    allWords: Word[];
    currentPage: number;
    leftPairs: MatchPair[];
    rightPairs: MatchPair[];
    dynLeft: Word[];
    dynRight: Word[];
    dynUsedIds: string[];
    dynFinished: boolean;
    score: number;
    incorrectWords: Word[];
    elapsedSeconds: number;
    pendingCompletion: boolean;
  }>) => {
    const wordsList = overrides?.allWords ?? allWords;
    if (completedRef.current || wordsList.length === 0) return;
    const activeScore = overrides?.score ?? score;
    saveActiveQuizSession(user?.id, {
      version: 1,
      scopeKey,
      userKey: user?.id || "guest",
      quizType: "matching",
      vocabId: vocabIds.length > 1 || !id ? null : id,
      vocabIds,
      isMultiVocab: vocabIds.length > 1 || !id,
      vocabularyName: vocabDisplayRef.current.vocabularyName,
      chapterId: chapterId || null,
      chapterName: vocabDisplayRef.current.chapterName,
      resumeUrl,
      updatedAt: Date.now(),
      totalCount: wordsList.length,
      answeredCount: activeScore,
      score: activeScore,
      incorrectWords: overrides?.incorrectWords ?? incorrectWords,
      elapsedSeconds: overrides?.elapsedSeconds ?? timerRef.current,
      pendingCompletion: overrides?.pendingCompletion,
      words: wordsList,
      dynamicMode,
      currentPage: overrides?.currentPage ?? currentPage,
      leftPairs: overrides?.leftPairs ?? leftPairs,
      rightPairs: overrides?.rightPairs ?? rightPairs,
      dynLeft: overrides?.dynLeft ?? dynLeft,
      dynRight: overrides?.dynRight ?? dynRight,
      dynUsedIds: overrides?.dynUsedIds ?? Array.from(dynUsedIds),
      dynFinished: overrides?.dynFinished ?? dynFinished,
    });
  };

  useEffect(() => {
    if (!authLoading && (id || (vocabIds && vocabIds.length > 0))) {
      loadWords();
    }
  }, [id, idsParam, authLoading]);

  useEffect(() => {
    if (allWords.length > 0 && !dynamicMode) {
      if (skipNextStaticSetupRef.current) {
        skipNextStaticSetupRef.current = false;
        return;
      }
      setupStaticPage();
    }
  }, [currentPage, allWords, dynamicMode]);

  useEffect(() => {
    if (allWords.length > 0 && dynamicMode) {
      if (skipNextDynamicInitRef.current) {
        skipNextDynamicInitRef.current = false;
        return;
      }
      initDynamic();
    }
  }, [dynamicMode, allWords]);

  // Timer: start when words are loaded, stop when finished
  useEffect(() => {
    if (allWords.length > 0 && !loading) {
      if (skipNextTimerResetRef.current) {
        skipNextTimerResetRef.current = false;
      } else {
        setTimer(0);
        timerRef.current = 0;
      }
      setTimerActive(true);
    }
  }, [allWords.length, loading]);

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  useEffect(() => {
    if (!timerActive) return;
    const interval = setInterval(() => {
      if (!document.hidden) {
        setTimer(prev => {
          const next = prev + 1;
          timerRef.current = next;
          return next;
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [timerActive]);

  const latestFlushRef = useRef<() => void>(() => {});
  latestFlushRef.current = () => {
    if (allWords.length > 0 && !completedRef.current && !dynFinished && !awaitingAdvanceRef.current) {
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

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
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
        const restoredWords: Word[] = saved.words.map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null }));
        const restoredIncorrect: Word[] = (saved.incorrectWords || []).map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null }));
        const restoredElapsed = saved.elapsedSeconds || 0;

        if (saved.pendingCompletion) {
          goToResult(saved.score || 0, restoredIncorrect, restoredWords.length, restoredElapsed);
          return;
        }

        timerRef.current = restoredElapsed;
        skipNextTimerResetRef.current = true;
        setTimer(restoredElapsed);
        setScore(saved.score || 0);
        setIncorrectWords(restoredIncorrect);

        if (dynamicMode && saved.dynLeft && saved.dynRight) {
          skipNextDynamicInitRef.current = true;
          setDynLeft(saved.dynLeft.map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null })));
          setDynRight(saved.dynRight.map(w => ({ id: w.id, word: w.word, meaning: w.meaning, vocabulary_id: w.vocabulary_id ?? null })));
          setDynUsedIds(new Set(saved.dynUsedIds || []));
          setDynFinished(Boolean(saved.dynFinished));
          setAllWords(restoredWords);
          setLoading(false);
          return;
        }

        if (!dynamicMode && saved.leftPairs && saved.rightPairs) {
          const restoredPage = saved.currentPage || 0;
          const restoredLeft: MatchPair[] = saved.leftPairs.map(p => ({
            id: p.id,
            word: { id: p.word.id, word: p.word.word, meaning: p.word.meaning, vocabulary_id: p.word.vocabulary_id ?? null },
            matched: p.matched,
          }));
          const restoredRight: MatchPair[] = saved.rightPairs.map(p => ({
            id: p.id,
            word: { id: p.word.id, word: p.word.word, meaning: p.word.meaning, vocabulary_id: p.word.vocabulary_id ?? null },
            matched: p.matched,
          }));

          skipNextStaticSetupRef.current = true;
          setCurrentPage(restoredPage);
          setLeftPairs(restoredLeft);
          setRightPairs(restoredRight);
          setAllWords(restoredWords);
          setLoading(false);

          if (restoredLeft.length > 0 && restoredLeft.every(p => p.matched)) {
            const nextPage = restoredPage + 1;
            const totalPages = Math.ceil(restoredWords.length / wordsPerPage);
            if (nextPage < totalPages) {
              setCurrentPage(nextPage);
            } else {
              goToResult(saved.score || 0, restoredIncorrect, restoredWords.length, restoredElapsed);
            }
          }
          return;
        }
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
        vocabulary_id: word.vocabulary_id ?? (vocabIds.length === 1 ? vocabIds[0] : null),
      }));
      if (favoritesOnly) {
        const favIds = studyNotes.getFavoriteIdsForVocabularies(vocabIds);
        wordsData = wordsData.filter(word => favIds.has(word.id));
      }
      if (isRetry && incorrectIds.length > 0) wordsData = wordsData.filter(word => incorrectIds.includes(word.id));
      if (isRandom && !isRetry) wordsData = [...wordsData].sort(() => Math.random() - 0.5);
      setAllWords(wordsData);
    } catch (error) {
      console.error("Error loading words:", error);
      toast.error("단어를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // ── Static mode ──
  const setupStaticPage = () => {
    awaitingAdvanceRef.current = false;
    const start = currentPage * wordsPerPage;
    const pageWords = allWords.slice(start, start + wordsPerPage);

    const left: MatchPair[] = pageWords.map(w => ({ id: w.id, word: w, matched: false }));
    const right: MatchPair[] = [...pageWords]
      .sort(() => Math.random() - 0.5)
      .map(w => ({ id: w.id, word: w, matched: false }));

    setLeftPairs(left);
    setRightPairs(right);
    setSelectedLeft(null);
    setSelectedRight(null);
    persistSnapshot({
      allWords,
      currentPage,
      leftPairs: left,
      rightPairs: right,
    });
  };

  // ── Dynamic mode helpers ──
  const hasMatchablePair = useCallback((left: Word[], right: Word[]) => {
    const rightIds = new Set(right.map(w => w.id));
    return left.some(w => rightIds.has(w.id));
  }, []);

  const countMatchablePairs = useCallback((left: Word[], right: Word[]) => {
    const rightIds = new Set(right.map(w => w.id));
    return left.filter(w => rightIds.has(w.id)).length;
  }, []);

  // Board has ≥1 clickable matchable pair
  const boardHasMatch = (left: Word[], right: Word[]) => {
    const rSet = new Set(right.map(w => w.id));
    return left.some(w => rSet.has(w.id));
  };

  const initDynamic = () => {
    if (allWords.length < 2) {
      toast.error("동적 모드는 최소 2개 이상의 단어가 필요합니다.");
      return;
    }

    const slots = Math.min(DYNAMIC_SLOTS, allWords.length);
    const shuffled = [...allWords].sort(() => Math.random() - 0.5);
    const left = shuffled.slice(0, slots);

    // Shuffle right until: no positional alignment (L[i].id != R[i].id) AND ≥1 matchable pair
    let right: Word[] = [];
    for (let attempt = 0; attempt < 200; attempt++) {
      right = [...left].sort(() => Math.random() - 0.5);
      const noAlign = right.every((r, i) => r.id !== left[i].id);
      if (noAlign && boardHasMatch(left, right)) break;
    }
    // Fallback: rotate to guarantee no alignment
    if (right.some((r, i) => r.id === left[i].id) && left.length > 1) {
      right = left.map((_, i) => left[(i + 1) % left.length]);
    }

    setDynLeft(left);
    setDynRight(right);
    setDynUsedIds(new Set());
    setDynFinished(false);
    setScore(0);
    setIncorrectWords([]);
    setSelectedLeft(null);
    setSelectedRight(null);
    persistSnapshot({
      allWords,
      dynLeft: left,
      dynRight: right,
      dynUsedIds: [],
      dynFinished: false,
      score: 0,
      incorrectWords: [],
    });
  };

  const replaceDynamicSlots = (matchedId: string) => {
    // 1. Consume the matched pair permanently
    const used = new Set(dynUsedIds);
    used.add(matchedId);

    const leftIdx = dynLeft.findIndex(w => w.id === matchedId);
    const rightIdx = dynRight.findIndex(w => w.id === matchedId);
    const survivedLeft = dynLeft.filter(w => w.id !== matchedId);
    const survivedRight = dynRight.filter(w => w.id !== matchedId);

    const nextScore = score + 1;
    setScore(nextScore);

    // 2. All pool consumed → game clear
    if (used.size >= allWords.length) {
      setDynLeft(survivedLeft);
      setDynRight(survivedRight);
      setDynUsedIds(used);
      if (survivedLeft.length === 0 && survivedRight.length === 0) {
        completedRef.current = true;
        clearActiveQuizSession(user?.id, scopeKey);
        setTimeout(() => setDynFinished(true), 600);
      } else {
        persistSnapshot({
          dynLeft: survivedLeft,
          dynRight: survivedRight,
          dynUsedIds: Array.from(used),
          score: nextScore,
        });
      }
      return;
    }

    // 3. Candidate pool for refill (unused, not currently on same side)
    const leftScreenIds = new Set(survivedLeft.map(w => w.id));
    const rightScreenIds = new Set(survivedRight.map(w => w.id));
    const leftCands = allWords.filter(w => !used.has(w.id) && !leftScreenIds.has(w.id));
    const rightCands = allWords.filter(w => !used.has(w.id) && !rightScreenIds.has(w.id));

    // Late-game exception: pool nearly depleted → relax and shrink
    const remainingPool = allWords.length - used.size;
    const relaxed = remainingPool <= 3;

    if (leftCands.length === 0 || rightCands.length === 0) {
      // Cannot refill → shrink board
      setDynLeft(survivedLeft);
      setDynRight(survivedRight);
      setDynUsedIds(used);
      if (survivedLeft.length === 0 && survivedRight.length === 0) {
        completedRef.current = true;
        clearActiveQuizSession(user?.id, scopeKey);
        setTimeout(() => setDynFinished(true), 600);
      } else {
        persistSnapshot({
          dynLeft: survivedLeft,
          dynRight: survivedRight,
          dynUsedIds: Array.from(used),
          score: nextScore,
        });
      }
      return;
    }

    // 4. Search for a (newWord, newMeaning) pair satisfying all constraints
    let picked: { newWord: Word; newMeaning: Word } | null = null;
    const shufL = [...leftCands].sort(() => Math.random() - 0.5);
    const shufR = [...rightCands].sort(() => Math.random() - 0.5);

    outer: for (const nw of shufL) {
      for (const nm of shufR) {
        // Constraint 1: no direct cross-refill match
        if (!relaxed && nw.id === nm.id) continue;
        // Constraint 2: board after refill has ≥1 matchable pair
        const trialLeft = [...survivedLeft];
        const trialRight = [...survivedRight];
        trialLeft.splice(leftIdx, 0, nw);
        trialRight.splice(rightIdx, 0, nm);
        if (!relaxed && !boardHasMatch(trialLeft, trialRight)) continue;
        picked = { newWord: nw, newMeaning: nm };
        break outer;
      }
    }

    // Relaxed fallback: pick anything
    if (!picked) {
      picked = { newWord: shufL[0], newMeaning: shufR[0] };
    }

    const finalLeft = [...survivedLeft];
    const finalRight = [...survivedRight];
    finalLeft.splice(leftIdx, 0, picked.newWord);
    finalRight.splice(rightIdx, 0, picked.newMeaning);

    setDynLeft(finalLeft);
    setDynRight(finalRight);
    setDynUsedIds(used);
    persistSnapshot({
      dynLeft: finalLeft,
      dynRight: finalRight,
      dynUsedIds: Array.from(used),
      score: nextScore,
    });
  };

  // ── Click handlers ──
  const handleLeftClick = (clickedId: string) => {
    if (dynamicMode) {
      if (!dynLeft.some(w => w.id === clickedId)) return;
      setSelectedLeft(prev => prev === clickedId ? null : clickedId);
    } else {
      const pair = leftPairs.find(p => p.id === clickedId);
      if (pair?.matched) return;
      setSelectedLeft(prev => prev === clickedId ? null : clickedId);
    }
  };

  const handleRightClick = (clickedId: string) => {
    if (dynamicMode) {
      if (!dynRight.some(w => w.id === clickedId)) return;

      if (selectedLeft && selectedLeft === clickedId) {
        // Correct match
        playMatchSound();
        replaceDynamicSlots(selectedLeft);
        setSelectedLeft(null);
        setSelectedRight(null);
      } else if (selectedLeft && selectedLeft !== clickedId) {
        // Wrong match
        playIncorrectSound();
        const incorrectWord = allWords.find(w => w.id === selectedLeft);
        if (incorrectWord && !incorrectWords.find(w => w.id === incorrectWord.id)) {
          const nextIncorrect = [...incorrectWords, incorrectWord];
          setIncorrectWords(nextIncorrect);
          persistSnapshot({ incorrectWords: nextIncorrect });
        }
        setSelectedLeft(null);
        setSelectedRight(null);
      } else {
        setSelectedRight(prev => prev === clickedId ? null : clickedId);
      }
    } else {
      const pair = rightPairs.find(p => p.id === clickedId);
      if (pair?.matched) return;
      setSelectedRight(prev => prev === clickedId ? null : clickedId);

      if (selectedLeft && selectedLeft === clickedId) {
        playMatchSound();
        const nextLeft = leftPairs.map(p => p.id === clickedId ? { ...p, matched: true } : p);
        const nextRight = rightPairs.map(p => p.id === clickedId ? { ...p, matched: true } : p);
        const nextScore = score + 1;

        setLeftPairs(nextLeft);
        setRightPairs(nextRight);
        setScore(nextScore);
        setSelectedLeft(null);
        setSelectedRight(null);

        const allMatched = nextLeft.every(p => p.matched);
        const nextPage = currentPage + 1;
        const totalPages = Math.ceil(allWords.length / wordsPerPage);

        if (allMatched && nextPage >= totalPages) {
          awaitingAdvanceRef.current = true;
          persistSnapshot({
            leftPairs: nextLeft,
            rightPairs: nextRight,
            score: nextScore,
            pendingCompletion: true,
          });
        } else {
          if (allMatched) awaitingAdvanceRef.current = true;
          persistSnapshot({
            leftPairs: nextLeft,
            rightPairs: nextRight,
            score: nextScore,
          });
        }

        if (allMatched) {
          setTimeout(() => {
            if (nextPage < totalPages) {
              setCurrentPage(nextPage);
            } else {
              goToResult(nextScore);
            }
          }, 1000);
        }
      } else if (selectedLeft && selectedLeft !== clickedId) {
        playIncorrectSound();
        const incorrectWord = allWords.find(w => w.id === selectedLeft);
        if (incorrectWord && !incorrectWords.find(w => w.id === incorrectWord.id)) {
          const nextIncorrect = [...incorrectWords, incorrectWord];
          setIncorrectWords(nextIncorrect);
          persistSnapshot({ incorrectWords: nextIncorrect });
        }
        setSelectedLeft(null);
        setSelectedRight(null);
      }
    }
  };

  const goToResult = (
    finalScore: number,
    overrideIncorrect?: Word[],
    overrideTotal?: number,
    overrideElapsed?: number,
  ) => {
    completedRef.current = true;
    clearActiveQuizSession(user?.id, scopeKey);
    setTimerActive(false);
    const params = new URLSearchParams({
      score: finalScore.toString(),
      total: (overrideTotal ?? allWords.length).toString(),
      incorrect: encodeURIComponent(JSON.stringify(overrideIncorrect ?? incorrectWords)),
      quizType: "matching",
      delay: "2",
      time: (overrideElapsed ?? timerRef.current).toString(),
    });
    if (chapterId) params.append("chapter", chapterId);
    if (vocabIds.length > 1 || !id) {
      params.append("ids", vocabIds.join(","));
      navigate(`/quiz/multi/result?${params.toString()}`, { replace: true });
    } else {
      navigate(`/quiz/${id}/result?${params.toString()}`, { replace: true });
    }
  };


  // ── Render ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">로딩 중...</div>
      </div>
    );
  }

  if (allWords.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="mb-4">퀴즈할 단어가 없습니다.</p>
          <Button onClick={() => navigate(vocabIds.length > 1 ? "/vocabularies" : `/vocabularies/${id}`)}>
            돌아가기
          </Button>
        </div>
      </div>
    );
  }

  const backToQuizSetupUrl =
    vocabIds.length > 1 || !id
      ? idsParam
        ? `/quiz/multi?ids=${idsParam}`
        : "/vocabularies"
      : `/quiz/${id}`;

  if (dynamicMode && dynFinished) {
    return (
      <div className="min-h-screen bg-background">
        <Header title="단어 짝지기" showBack onBack={() => navigate(backToQuizSetupUrl)} />
        <div className="max-w-screen-xl mx-auto px-4 py-12 text-center">
          <h2 className="text-2xl font-bold mb-4">모든 단어를 매칭했습니다!</h2>
          <p className="text-muted-foreground mb-6">정답: {score} / {allWords.length}</p>
          <Button onClick={() => { completedRef.current = false; setDynFinished(false); initDynamic(); }}>다시 하기</Button>
        </div>
      </div>
    );
  }

  const totalPages = Math.ceil(allWords.length / wordsPerPage);
  const staticProgress = dynamicMode
    ? (score / allWords.length) * 100
    : ((currentPage * wordsPerPage + leftPairs.filter(p => p.matched).length) / allWords.length) * 100;

  const displayLeft = dynamicMode ? dynLeft.map(w => ({ id: w.id, word: w, matched: false })) : leftPairs;
  const displayRight = dynamicMode ? dynRight.map(w => ({ id: w.id, word: w, matched: false })) : rightPairs;

  return (
    <div className="min-h-screen bg-background">
      <Header title="단어 짝지기" showBack onBack={() => navigate(backToQuizSetupUrl)} />

      <div className="max-w-screen-xl mx-auto px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {dynamicMode
              ? "동적 교체 모드 ON"
              : `페이지 ${currentPage + 1} / ${totalPages}`}
          </span>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium px-3 py-1 rounded-full bg-primary/10 text-primary">
              ⏱ {formatTime(timer)}
            </span>
            <span className="text-sm font-medium">
              정답: {score} / {allWords.length}
            </span>
          </div>
        </div>

        <Progress value={staticProgress} className="h-2 mb-6" />

        <AnimatePresence mode="wait">
          <motion.div
            key={dynamicMode ? "dynamic" : currentPage}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-2 gap-4"
          >
            {/* Left side - Words */}
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {displayLeft.map((pair) => (
                  <motion.div
                    key={`left-${pair.id}`}
                    layout
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  >
                    <Card
                      className={cn(
                        "p-4 cursor-pointer transition-all",
                        pair.matched && "opacity-50 bg-success/20 border-success",
                        selectedLeft === pair.id && !pair.matched && "border-primary bg-primary/10"
                      )}
                      onClick={() => handleLeftClick(pair.id)}
                    >
                      <p className="font-semibold text-center">{pair.word.word}</p>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>


            {/* Right side - Meanings */}
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {displayRight.map((pair) => (
                  <motion.div
                    key={`right-${pair.id}`}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  >
                    <Card
                      className={cn(
                        "p-4 cursor-pointer transition-all",
                        pair.matched && "opacity-50 bg-success/20 border-success",
                        selectedRight === pair.id && !pair.matched && "border-primary bg-primary/10"
                      )}
                      onClick={() => handleRightClick(pair.id)}
                    >
                      <p className="text-sm text-center">{pair.word.meaning}</p>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

          </motion.div>
        </AnimatePresence>

        {dynamicMode && (
          <p className="mt-4 text-xs text-center text-muted-foreground">
            매칭 시 새 단어/뜻이 들어옵니다. 하나의 단어를 선택한 후 반대쪽 뜻을 클릭하세요.
          </p>
        )}
      </div>
    </div>
  );
};

export default QuizMatching;
