import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams, useParams } from "react-router-dom";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle, Star } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import junsuk30 from "@/assets/junsuk-30.png";
import junsuk01 from "@/assets/junsuk-01.png";
import junsuk27 from "@/assets/junsuk-27.png";
import junsuk04 from "@/assets/junsuk-04.png";
import junsuk13 from "@/assets/junsuk-13.png";
import junsuk15 from "@/assets/junsuk-15.png";
import { studyNotes, STUDY_FAVORITES_CHANGED_EVENT } from "@/lib/studyNotes";

interface IncorrectWord {
  id: string;
  word: string;
  meaning: string;
  vocabulary_id?: string | null;
  vocabularyId?: string | null;
}

const QuizResult = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const [score, setScore] = useState(0);
  const [total, setTotal] = useState(0);
  const [incorrectWords, setIncorrectWords] = useState<IncorrectWord[]>([]);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [allFavorited, setAllFavorited] = useState(false);

  const idsParam = searchParams.get("ids");
  const chapterParam = searchParams.get("chapter");
  const backToVocabUrl = id
    ? `/vocabularies/${id}${chapterParam ? `?chapter=${chapterParam}` : ""}`
    : "/vocabularies";

  useEffect(() => {
    const scoreParam = parseInt(searchParams.get("score") || "0");
    const totalParam = parseInt(searchParams.get("total") || "0");
    const incorrectParam = searchParams.get("incorrect");
    const timeParam = parseInt(searchParams.get("time") || "0");
    setScore(scoreParam);
    setTotal(totalParam);
    setElapsedTime(timeParam);
    if (incorrectParam) {
      try {
        const parsed = JSON.parse(decodeURIComponent(incorrectParam));
        setIncorrectWords(Array.isArray(parsed) ? parsed : []);
      } catch (error) {
        console.error("Error parsing incorrect words:", error);
      }
    }
  }, [searchParams]);

  const uniqueIncorrectWords = useMemo(() => {
    const map = new Map<string, IncorrectWord>();
    for (const w of incorrectWords) {
      if (w?.id && !map.has(w.id)) {
        map.set(w.id, w);
      }
    }
    return Array.from(map.values());
  }, [incorrectWords]);

  const syncFavoriteStatus = useCallback(() => {
    if (uniqueIncorrectWords.length === 0) {
      setAllFavorited(false);
      return;
    }
    setAllFavorited(
      uniqueIncorrectWords.every((word) =>
        studyNotes.isFavorite(word.id, word.vocabulary_id ?? word.vocabularyId ?? id ?? null),
      ),
    );
  }, [uniqueIncorrectWords, id]);

  useEffect(() => {
    syncFavoriteStatus();
    window.addEventListener(STUDY_FAVORITES_CHANGED_EVENT, syncFavoriteStatus);
    window.addEventListener("storage", syncFavoriteStatus);
    return () => {
      window.removeEventListener(STUDY_FAVORITES_CHANGED_EVENT, syncFavoriteStatus);
      window.removeEventListener("storage", syncFavoriteStatus);
    };
  }, [syncFavoriteStatus]);

  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const correctCount = score;
  const incorrectCount = total - score;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const avgTimePerWord = total > 0 ? Math.round((elapsedTime / total) * 10) / 10 : 0;

  const getJunsukImage = () => {
    if (percentage === 100) return junsuk15;
    if (percentage >= 90) return junsuk30;
    if (percentage >= 70) return junsuk01;
    if (percentage >= 50) return junsuk27;
    if (percentage >= 30) return junsuk04;
    return junsuk13;
  };

  const getJunsukMessage = () => {
    if (percentage === 100) return "완벽해요! 최고예요! 🌟";
    if (percentage >= 90) return "완벽해요! 🎉";
    if (percentage >= 70) return "잘했어요! 👏";
    if (percentage >= 50) return "조금만 더 힘내요! 💪";
    if (percentage >= 30) return "다시 한번 도전해봐요! 📚";
    return "천천히 복습해봐요! 🔄";
  };

  const handleRetryIncorrect = () => {
    if (uniqueIncorrectWords.length === 0) return;
    const quizType = searchParams.get("quizType") || "multiple";
    const questionType = searchParams.get("questionType") || "meaning-to-word";
    const choices = searchParams.get("choices") || "4";
    const delay = searchParams.get("delay") || "2";
    const chapter = searchParams.get("chapter");
    const incorrectIds = uniqueIncorrectWords.map(w => w.id).join(",");
    const params = new URLSearchParams({ retry: "true", incorrectIds, delay });
    if (chapter) params.append("chapter", chapter);
    if (!id && idsParam) params.append("ids", idsParam);

    const prefix = id ? `/quiz/${id}` : "/quiz/multi";
    if (quizType === "multiple") {
      params.append("type", questionType);
      params.append("choices", choices);
      navigate(`${prefix}/multiple?${params.toString()}`);
    } else if (quizType === "writing") {
      params.append("type", questionType);
      navigate(`${prefix}/writing?${params.toString()}`);
    } else if (quizType === "matching") {
      navigate(`${prefix}/matching?${params.toString()}`);
    } else if (quizType === "random") {
      params.append("choices", choices);
      navigate(`${prefix}/random?${params.toString()}`);
    } else if (quizType === "sentence") {
      navigate(`${prefix}/sentence?${params.toString()}`);
    }
  };

  const handleStudyIncorrect = () => {
    if (uniqueIncorrectWords.length === 0) return;
    const targetVocabId =
      id ||
      uniqueIncorrectWords.find((w) => w.vocabulary_id || w.vocabularyId)?.vocabulary_id ||
      uniqueIncorrectWords.find((w) => w.vocabularyId)?.vocabularyId ||
      idsParam?.split(",")[0];
    if (!targetVocabId) {
      toast.info("단어장 화면에서 즐겨찾기한 단어를 바로 학습할 수 있습니다.");
      return;
    }
    const incorrectIds = uniqueIncorrectWords.map(w => w.id).join(",");
    const chapter = searchParams.get("chapter");
    const params = new URLSearchParams({ incorrectIds });
    if (chapter) params.append("chapter", chapter);
    navigate(`/study/${targetVocabId}?${params.toString()}`);
  };

  const handleSaveFavorites = () => {
    if (uniqueIncorrectWords.length === 0) return;
    const fallbackVocabId = id || (idsParam && !idsParam.includes(",") ? idsParam : null);
    const { addedCount, totalSaved } = studyNotes.addFavorites(
      uniqueIncorrectWords.map((word) => ({
        id: word.id,
        word: word.word,
        meaning: word.meaning,
        vocabularyId: word.vocabulary_id ?? word.vocabularyId ?? fallbackVocabId,
      })),
    );
    setAllFavorited(true);
    if (addedCount > 0) {
      toast.success(`틀린 단어 ${addedCount}개를 즐겨찾기에 저장했습니다!`);
    } else if (totalSaved > 0) {
      toast.info("이미 모두 즐겨찾기에 저장되어 있습니다.");
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <Header title="퀴즈 결과" showBack onBack={() => navigate(backToVocabUrl)} />
      <div className="max-w-screen-xl mx-auto px-4 py-6 space-y-6">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }}>
          <Card className="p-8 bg-gradient-junsuk border-2 border-junsuk-blue/30 shadow-junsuk">
            <div className="text-center space-y-6">
              <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.2, type: "spring", stiffness: 180, damping: 12 }} whileHover={{ scale: 1.1, rotate: 5 }} className="w-40 h-40 mx-auto">
                <img src={getJunsukImage()} alt="준섹이" className="w-full h-full object-contain drop-shadow-2xl" />
              </motion.div>
              <div>
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4, type: "spring", stiffness: 200 }} className="text-7xl font-extrabold text-junsuk-blue mb-2">{percentage}%</motion.div>
                <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="text-2xl font-bold text-foreground">{getJunsukMessage()}</motion.p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 text-base">
                <div className="flex items-center gap-2 bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-md">
                  <CheckCircle2 className="w-5 h-5 text-success" />
                  <span>학습수: <span className="font-bold">{correctCount}/{total}</span></span>
                </div>
                <div className="flex items-center gap-2 bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-md">
                  <XCircle className="w-5 h-5 text-destructive" />
                  <span>복습수: <span className="font-bold">{incorrectCount}/{total}</span></span>
                </div>
                <div className="flex items-center gap-2 bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-md">
                  <span className="text-lg">⏱</span>
                  <span>총 시간: <span className="font-bold">{formatTime(elapsedTime)}</span></span>
                </div>
                <div className="flex items-center gap-2 bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-md">
                  <span className="text-lg">⏱</span>
                  <span>단어당 평균: <span className="font-bold">{avgTimePerWord}초</span></span>
                </div>
              </div>
            </div>
          </Card>
        </motion.div>

        {uniqueIncorrectWords.length > 0 && (
          <div className="grid grid-cols-1 gap-3 pt-4">
            <Button onClick={handleRetryIncorrect} className="w-full" size="lg">틀린단어 다시풀기</Button>
            <Button onClick={handleStudyIncorrect} className="w-full" size="lg" variant="outline">틀린단어 공부하기</Button>
            <Button
              onClick={handleSaveFavorites}
              className="w-full"
              size="lg"
              variant={allFavorited ? "outline" : "secondary"}
            >
              <Star className={`w-4 h-4 mr-2 ${allFavorited ? "fill-yellow-500 text-yellow-500" : ""}`} />
              {allFavorited
                ? `즐겨찾기 저장 완료 (${uniqueIncorrectWords.length}개)`
                : `틀린단어 즐겨찾기 저장 (${uniqueIncorrectWords.length}개)`}
            </Button>
            {allFavorited && id && (
              <Button
                onClick={() => navigate(`/vocabularies/${id}?favorites=true`)}
                className="w-full"
                size="lg"
                variant="ghost"
              >
                저장된 즐겨찾기 단어 보러가기
              </Button>
            )}
          </div>
        )}

        {uniqueIncorrectWords.length === 0 && (
          <div className="text-center py-8">
            <p className="text-lg font-semibold text-success mb-4">🎉 완벽합니다!</p>
            <p className="text-muted-foreground mb-6">모든 문제를 맞히셨습니다.</p>
            <Button onClick={() => navigate(backToVocabUrl)}>단어장으로 돌아가기</Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuizResult;
