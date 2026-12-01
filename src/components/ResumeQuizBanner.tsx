import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Play, Trash2, Clock, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  ActiveQuizSession,
  QUIZ_SESSIONS_CHANGED_EVENT,
  clearActiveQuizSession,
  findActiveQuizSessionForMultiVocab,
  findActiveQuizSessionForVocab,
  formatQuizDuration,
  getAllActiveQuizSessions,
  getQuizSessionStats,
  getQuizTypeLabel,
} from "@/lib/quizSessionStorage";

interface ResumeQuizBannerProps {
  userId?: string | null;
  vocabId?: string;
  chapterId?: string | null;
  vocabIds?: string[];
  className?: string;
}

export const ResumeQuizBanner = ({
  userId,
  vocabId,
  chapterId,
  vocabIds,
  className,
}: ResumeQuizBannerProps) => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<ActiveQuizSession[]>([]);
  const [showAll, setShowAll] = useState(false);
  const vocabIdsKey = vocabIds?.join(",") ?? "";

  const refreshSessions = useCallback(() => {
    if (vocabId) {
      const found = findActiveQuizSessionForVocab(userId, vocabId, chapterId);
      setSessions(found ? [found] : []);
      return;
    }
    const parsedIds = vocabIdsKey ? vocabIdsKey.split(",").filter(Boolean) : [];
    if (parsedIds.length > 0) {
      const found = findActiveQuizSessionForMultiVocab(userId, parsedIds);
      setSessions(found ? [found] : []);
      return;
    }
    setSessions(getAllActiveQuizSessions(userId));
  }, [userId, vocabId, chapterId, vocabIdsKey]);

  useEffect(() => {
    refreshSessions();
    const handleUpdate = () => refreshSessions();
    window.addEventListener(QUIZ_SESSIONS_CHANGED_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(QUIZ_SESSIONS_CHANGED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [refreshSessions]);

  if (sessions.length === 0) return null;

  const visibleSessions = showAll ? sessions : sessions.slice(0, 1);

  const handleDiscard = (scopeKey: string) => {
    clearActiveQuizSession(userId, scopeKey);
    toast.success("진행 중이던 퀴즈 기록을 정리했습니다.");
  };

  return (
    <div className={cn("space-y-3", className)}>
      {visibleSessions.map((session, idx) => {
        const stats = getQuizSessionStats(session);
        const typeLabel = getQuizTypeLabel(session.quizType);

        return (
          <Card
            key={session.scopeKey}
            className="border-2 border-primary/40 bg-primary/5 shadow-md"
          >
            <CardContent className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <Badge variant="default" className="text-xs">
                      {idx === 0 ? "진행 중인 퀴즈" : "이전 퀴즈"}
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      {typeLabel}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3.5 h-3.5" />
                      {formatQuizDuration(session.elapsedSeconds)}
                    </span>
                  </div>
                  <p className="font-bold text-base truncate">
                    {session.vocabularyName}
                    {session.chapterName ? ` · ${session.chapterName}` : ""}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                  onClick={() => handleDiscard(session.scopeKey)}
                  title="진행 기록 삭제"
                  aria-label="진행 기록 삭제"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">
                    진행률 {stats.answeredCount} / {stats.totalCount} ({stats.progressPercent}%)
                  </span>
                  <span className="text-muted-foreground">
                    정답 <strong className="text-success">{stats.correctCount}</strong> · 오답{" "}
                    <strong className="text-destructive">{stats.wrongCount}</strong>{" "}
                    (오답률 {stats.wrongRate}%)
                  </span>
                </div>
                <Progress value={stats.progressPercent} className="h-2" />
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <Button
                  type="button"
                  size="sm"
                  className="flex-1 font-semibold"
                  onClick={() => navigate(session.resumeUrl)}
                >
                  <Play className="w-4 h-4 mr-1.5" />
                  이어서 풀기
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleDiscard(session.scopeKey)}
                >
                  그만하기
                </Button>
              </div>

              {idx === 0 && sessions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="w-full flex items-center justify-center gap-1 pt-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showAll ? (
                    <>
                      접기 <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      진행 중인 다른 퀴즈 {sessions.length - 1}개 더보기{" "}
                      <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};
