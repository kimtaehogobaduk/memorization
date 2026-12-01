import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Globe,
  Link2,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  X,
} from "lucide-react";
import type { ShareAccessScope, SharePermission } from "@/services/analyticsApi";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ShareSettingsCardProps {
  isPublic: boolean;
  linkShareEnabled: boolean;
  onLinkShareEnabledChange?: (enabled: boolean) => void;
  shareLinkToken: string | null;
  accessScope: ShareAccessScope;
  onAccessScopeChange: (scope: ShareAccessScope) => void;
  invitedEmails: string[];
  onInvitedEmailsChange: (emails: string[]) => void;
  sharePermission: SharePermission;
  onSharePermissionChange: (permission: SharePermission) => void;
  onRegenerateLink?: () => void;
  regenerating?: boolean;
  hideLinkToggle?: boolean;
}

const PERMISSION_OPTIONS: Array<{
  value: SharePermission;
  title: string;
  badge: string;
  description: string;
}> = [
  {
    value: "standard",
    title: "일반 단계",
    badge: "기본값",
    description: "공유 단어장에서만 보기·학습·퀴즈가 가능합니다. (내 단어장으로 옮기기·수정·다운로드 불가)",
  },
  {
    value: "restricted_copy",
    title: "제한적 허용 단계",
    badge: "보기+가져오기",
    description: "내 단어장으로 옮길 수 있지만, 수정 및 엑셀 다운로드·프린트는 할 수 없습니다.",
  },
  {
    value: "full",
    title: "완전 허용 단계",
    badge: "전체 허용",
    description: "내 단어장으로 옮겨서 수정, 엑셀 다운로드, 프린트를 모두 자유롭게 할 수 있습니다.",
  },
];

export const ShareSettingsCard = ({
  isPublic,
  linkShareEnabled,
  onLinkShareEnabledChange,
  shareLinkToken,
  accessScope,
  onAccessScopeChange,
  invitedEmails,
  onInvitedEmailsChange,
  sharePermission,
  onSharePermissionChange,
  onRegenerateLink,
  regenerating = false,
  hideLinkToggle = false,
}: ShareSettingsCardProps) => {
  const [emailInput, setEmailInput] = useState("");

  const addEmailsFromInput = () => {
    const tokens = emailInput
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (tokens.length === 0) return;

    const invalid = tokens.filter((t) => !EMAIL_RE.test(t));
    if (invalid.length > 0) {
      toast.error(`올바르지 않은 이메일 형식이 있습니다: ${invalid[0]}`);
      return;
    }

    const existing = new Set(invitedEmails.map((e) => e.toLowerCase()));
    const next = [...invitedEmails];
    let addedCount = 0;
    for (const email of tokens) {
      if (!existing.has(email)) {
        existing.add(email);
        next.push(email);
        addedCount++;
      }
    }

    if (addedCount > 0) {
      onInvitedEmailsChange(next);
      toast.success(`${addedCount}명의 이메일을 초대 목록에 추가했습니다.`);
    } else {
      toast.info("이미 초대 목록에 포함된 이메일입니다.");
    }
    setEmailInput("");
  };

  const removeEmail = (emailToRemove: string) => {
    onInvitedEmailsChange(invitedEmails.filter((e) => e !== emailToRemove));
  };

  const handleCopyPrivateLink = async () => {
    if (!shareLinkToken) return;
    const url = `${window.location.origin}/share/${shareLinkToken}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("비공개 공유 링크를 복사했습니다.");
    } catch {
      window.prompt("아래 링크를 복사하세요", url);
    }
  };

  const showPermissionSelector = isPublic || linkShareEnabled;

  return (
    <div className="space-y-4">
      {!isPublic && (
        <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
          {!hideLinkToggle && onLinkShareEnabledChange && (
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="link-share-enabled" className="flex items-center gap-1.5 font-semibold">
                  <Link2 className="w-4 h-4 text-primary" />
                  비공개 링크로 공유
                </Label>
                <p className="text-xs text-muted-foreground">
                  공개 단어장 목록에 올리지 않고 전용 링크를 통해 공유합니다.
                </p>
              </div>
              <Switch
                id="link-share-enabled"
                checked={linkShareEnabled}
                onCheckedChange={onLinkShareEnabledChange}
              />
            </div>
          )}

          {linkShareEnabled && (
            <div className="space-y-4 pt-2 border-t border-border">
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  일반 액세스 (누가 이 링크를 열 수 있나요?)
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onAccessScopeChange("anyone")}
                    className={`text-left rounded-lg border p-3 transition-all ${
                      accessScope === "anyone"
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-background hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <Globe className="w-4 h-4 text-primary" />
                        링크가 있는 모든 사용자
                      </span>
                      {accessScope === "anyone" && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      이 링크를 가진 누구나 단어장을 열 수 있습니다.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onAccessScopeChange("invited")}
                    className={`text-left rounded-lg border p-3 transition-all ${
                      accessScope === "invited"
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-background hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <Lock className="w-4 h-4 text-primary" />
                        초대된 사용자만
                      </span>
                      {accessScope === "invited" && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      아래 이메일로 초대되어 로그인한 사용자만 열 수 있습니다.
                    </p>
                  </button>
                </div>
              </div>

              {accessScope === "invited" && (
                <div className="space-y-2.5 rounded-lg border border-border bg-background p-3">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-primary" />
                    초대할 이메일 주소 ({invitedEmails.length}명)
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addEmailsFromInput();
                        }
                      }}
                      placeholder="user@example.com (여러 개는 쉼표로 구분)"
                      className="text-sm"
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={addEmailsFromInput}>
                      <Plus className="w-4 h-4 mr-1" />
                      추가
                    </Button>
                  </div>

                  {invitedEmails.length === 0 ? (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      초대된 이메일이 없으면 작성자와 관리자만 이 링크를 열 수 있습니다.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-1">
                      {invitedEmails.map((email) => (
                        <span
                          key={email}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2 py-1 text-xs"
                        >
                          <span>{email}</span>
                          <button
                            type="button"
                            onClick={() => removeEmail(email)}
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={`${email} 삭제`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {shareLinkToken ? (
                <div className="space-y-2 pt-1">
                  <Label className="text-xs font-medium text-muted-foreground">공유 링크</Label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Input
                      readOnly
                      value={`${window.location.origin}/share/${shareLinkToken}`}
                      className="text-xs bg-background flex-1 min-w-[180px]"
                    />
                    <Button type="button" variant="outline" size="sm" onClick={handleCopyPrivateLink}>
                      <Copy className="w-3.5 h-3.5 mr-1" />
                      복사
                    </Button>
                    {onRegenerateLink && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={regenerating}
                        onClick={onRegenerateLink}
                      >
                        <RefreshCw className="w-3.5 h-3.5 mr-1" />
                        재발급
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">저장하면 전용 비공개 링크가 생성됩니다.</p>
              )}
            </div>
          )}
        </div>
      )}

      {showPermissionSelector && (
        <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-4 h-4 text-primary" />
              공유 허용 단계
            </Label>
            <p className="text-xs text-muted-foreground">
              {isPublic
                ? "공개 단어장을 보는 다른 사용자에게 허용할 범위를 선택합니다."
                : "비공개 링크를 연 사용자에게 허용할 범위를 선택합니다."}
            </p>
          </div>

          <div className="space-y-2">
            {PERMISSION_OPTIONS.map((opt) => {
              const selected = sharePermission === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onSharePermissionChange(opt.value)}
                  className={`w-full text-left rounded-lg border p-3 transition-all ${
                    selected
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{opt.title}</span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">
                        {opt.badge}
                      </span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-primary shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground">{opt.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
