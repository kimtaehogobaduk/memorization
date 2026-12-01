import { useEffect, useState } from "react";
import { useParams, Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Lock, LogIn, ShieldAlert } from "lucide-react";
import {
  resolveShareTokenDetailed,
  storeActiveShareToken,
  type ShareAccessDeniedReason,
} from "@/services/analyticsApi";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ShareVocabulary = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "ok" | "denied">("loading");
  const [deniedReason, setDeniedReason] = useState<ShareAccessDeniedReason>("not_found");
  const [deniedMessage, setDeniedMessage] = useState<string>("");
  const [vocabId, setVocabId] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    (async () => {
      setStatus("loading");
      if (!id) {
        setDeniedReason("not_found");
        setStatus("denied");
        return;
      }
      // 1) Try public vocabulary via UUID or friendly share_code
      const query = supabase
        .from("vocabularies")
        .select("id, is_public");
      let data: { id: string; is_public: boolean | null } | null = null;
      if (UUID_RE.test(id)) {
        data = (await query.eq("id", id).maybeSingle()).data;
      } else {
        data = (await query.eq("share_code", id).maybeSingle()).data;
        if (!data && id.endsWith("-1")) {
          data = (await query.eq("share_code", id.slice(0, -2)).maybeSingle()).data;
        }
      }
      if (!active) return;

      if (data?.is_public) {
        sessionStorage.setItem("share_mode_vocab", data.id);
        setVocabId(data.id);
        setShareToken(null);
        setStatus("ok");
        return;
      }

      // 2) Try private link-only share token (with auth header for invited links)
      try {
        const resolved = await resolveShareTokenDetailed(id);
        if (!active) return;
        if (resolved.ok) {
          storeActiveShareToken(resolved.data.vocabId, resolved.data.token);
          sessionStorage.setItem("share_mode_vocab", resolved.data.vocabId);
          setVocabId(resolved.data.vocabId);
          setShareToken(resolved.data.token);
          setStatus("ok");
          return;
        } else if ("reason" in resolved) {
          setDeniedReason(resolved.reason);
          setDeniedMessage(resolved.message || "");
        }
      } catch {
        if (!active) return;
        setDeniedReason("not_found");
      }

      if (active) setStatus("denied");
    })();
    return () => { active = false; };
  }, [id, authLoading, user?.id]);

  if (status === "loading" || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        단어장을 여는 중...
      </div>
    );
  }

  if (status === "denied" || !vocabId) {
    const sharePath = `/share/${id || ""}`;
    if (deniedReason === "auth_required") {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-background">
          <Card className="max-w-sm w-full">
            <CardContent className="p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-base">초대된 사용자만 볼 수 있습니다</p>
                <p className="text-sm text-muted-foreground">
                  {deniedMessage || "이 단어장은 이메일로 초대된 사용자만 접근할 수 있습니다. 초대받은 계정으로 로그인해 주세요."}
                </p>
              </div>
              <Button
                className="w-full"
                onClick={() => navigate(`/auth?redirect=${encodeURIComponent(sharePath)}`)}
              >
                <LogIn className="w-4 h-4 mr-2" />
                로그인하고 계속하기
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (deniedReason === "not_invited") {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-background">
          <Card className="max-w-sm w-full">
            <CardContent className="p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-base">접근 권한이 없습니다</p>
                <p className="text-sm text-muted-foreground">
                  {user?.email
                    ? `현재 로그인된 계정(${user.email})은 이 단어장에 초대되지 않았습니다.`
                    : deniedMessage || "초대된 이메일 계정이 아닙니다."}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    navigate(`/auth?redirect=${encodeURIComponent(sharePath)}`);
                  }}
                >
                  다른 계정으로 로그인
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => navigate("/vocabularies")}>
                  내 단어장으로 이동
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <Card className="max-w-sm w-full">
          <CardContent className="p-6 text-center space-y-2">
            <p className="font-semibold">링크를 열 수 없어요</p>
            <p className="text-sm text-muted-foreground">
              이 단어장은 공유가 해제되었거나 존재하지 않습니다.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const target = shareToken
    ? `/vocabularies/${vocabId}?shareToken=${encodeURIComponent(shareToken)}`
    : `/vocabularies/${vocabId}`;

  return <Navigate to={target} replace />;
};

export default ShareVocabulary;
