import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useTutorial } from "@/hooks/useTutorial";
import { BottomNav } from "@/components/layout/BottomNav";
import { Header } from "@/components/layout/Header";
import { TutorialOverlay } from "@/components/tutorial/TutorialOverlay";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { LogOut, User, Upload, Settings as SettingsIcon, Zap, BookOpen, TrendingUp, Award, Users, Type, Lock, Eye, EyeOff, HelpCircle, ShieldCheck, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { compressImage, uploadImageWithRetry, validateImageFile } from "@/utils/imageUpload";
import { motion } from "framer-motion";
import { getLocalSettings, saveLocalSettings } from "@/utils/localVocabHelper";
import { getPrivacySettings, updatePrivacySettings } from "@/services/analyticsApi";

const Settings = () => {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { showTutorial, completeTutorial, closeTutorial, restartTutorial } = useTutorial();
  
  // Profile state
  const [profile, setProfile] = useState<any>(null);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  
  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  // Quiz settings state
  const [answerDelay, setAnswerDelay] = useState(2.0);
  const [autoPlayAudio, setAutoPlayAudio] = useState(false);
  const [quizFontSize, setQuizFontSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [smartReview, setSmartReview] = useState(false);
  const [newDeviceEmailNotify, setNewDeviceEmailNotify] = useState(false);
  const [newDeviceVerify, setNewDeviceVerify] = useState(true);
  const [hideNameInSharedVocab, setHideNameInSharedVocab] = useState(false);
  const [privacySaving, setPrivacySaving] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(false);
  
  // Stats state
  const [stats, setStats] = useState({
    vocabularies: 0,
    words: 0,
    memorized: 0,
    groups: 0,
  });

  useEffect(() => {
    if (!loading) {
      if (user) {
        loadProfile();
        loadUserSettings();
        loadStats();
      } else {
        // Load from localStorage for non-logged-in users
        const local = getLocalSettings();
        setAnswerDelay(local.answer_reveal_delay);
        setAutoPlayAudio(local.auto_play_audio);
        setQuizFontSize(local.quiz_font_size as 'small' | 'medium' | 'large');
        setSmartReview(local.smart_review);
      }
    }
  }, [user, loading]);

  const loadProfile = async () => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user?.id)
        .single();

      if (error && error.code !== "PGRST116") throw error;

      if (data) {
        setProfile(data);
        setFullName(data.full_name || "");
        setUsername(data.username || "");
        setStatusMessage(data.status_message || "");
        setAvatarPreview(data.avatar_url);
      }
    } catch (error) {
      console.error("Error loading profile:", error);
    }
  };

  const loadUserSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", user?.id)
        .single();

      if (error && error.code !== "PGRST116") throw error;

      if (data) {
        setAnswerDelay(data.answer_reveal_delay || 2.0);
        setAutoPlayAudio(data.auto_play_audio || false);
        setQuizFontSize((data.quiz_font_size as 'small' | 'medium' | 'large') || 'medium');
        setNewDeviceEmailNotify((data as any).new_device_email_notify ?? false);
        setNewDeviceVerify((data as any).new_device_verify_enabled ?? true);
      }
      // smart_review is always stored in localStorage (not in user_settings table)
      const local = getLocalSettings();
      setSmartReview(local.smart_review);
      setHideNameInSharedVocab(local.hide_name_in_shared_vocab ?? false);

      try {
        const privacy = await getPrivacySettings();
        setHideNameInSharedVocab(privacy.hideNameInSharedVocab);
        saveLocalSettings({ hide_name_in_shared_vocab: privacy.hideNameInSharedVocab });
      } catch {
        // Keep local fallback if offline or request fails
      }
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  };

  const handleToggleHideName = async (checked: boolean) => {
    const previous = hideNameInSharedVocab;
    setHideNameInSharedVocab(checked);
    setPrivacySaving(true);
    try {
      const updated = await updatePrivacySettings(checked);
      setHideNameInSharedVocab(updated.hideNameInSharedVocab);
      saveLocalSettings({ hide_name_in_shared_vocab: updated.hideNameInSharedVocab });
      toast.success(
        updated.hideNameInSharedVocab
          ? "이제 타인 공유 단어장에서 내 이름이 숨겨집니다. (관리자만 확인 가능)"
          : "이제 타인 공유 단어장에서 내 이름이 표시됩니다.",
      );
    } catch (error) {
      console.error("Error updating privacy setting:", error);
      setHideNameInSharedVocab(previous);
      toast.error("이름 공개 설정 저장에 실패했습니다.");
    } finally {
      setPrivacySaving(false);
    }
  };

  const fileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("File read failed"));
      reader.readAsDataURL(file);
    });

  const uploadAvatarFile = async (file: File): Promise<string | null> => {
    const currentUser = user || (await supabase.auth.getUser()).data.user;
    if (!currentUser) {
      toast.error("로그인이 필요합니다.");
      return null;
    }

    const uniquePath = `${currentUser.id}/avatar-${Date.now()}.jpg`;
    const storageUrl = await uploadImageWithRetry("avatars", uniquePath, file, {
      compress: true,
      maxSize: 800,
      maxRetries: 1,
      showToast: false,
      upsert: false,
    });
    if (storageUrl) return storageUrl;

    try {
      let fileToSend = file;
      try {
        fileToSend = await compressImage(file, 800);
      } catch {
        fileToSend = file;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return null;

      const dataBase64 = await fileToDataUrl(fileToSend);
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/app-api/profile/avatar`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          dataBase64,
          mimeType: fileToSend.type || "image/jpeg",
        }),
      });
      if (!res.ok) return null;
      const payload = (await res.json()) as { url?: string };
      return payload.url || null;
    } catch (error) {
      console.error("Fallback avatar upload error:", error);
      return null;
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!validateImageFile(file, 5)) return;
    if (!navigator.onLine) {
      toast.error("프로필 이미지는 인터넷 연결 후 업로드할 수 있어요.");
      return;
    }

    const previousAvatar = profile?.avatar_url || (avatarPreview && !avatarPreview.startsWith("blob:") ? avatarPreview : null);
    const objectUrl = URL.createObjectURL(file);
    setAvatarFile(file);
    setAvatarPreview(objectUrl);
    setAvatarUploading(true);

    try {
      const uploadedUrl = await uploadAvatarFile(file);
      if (!uploadedUrl) {
        setAvatarPreview(previousAvatar);
        setAvatarFile(null);
        toast.error("프로필 이미지 업로드에 실패했습니다. 다른 이미지로 다시 시도해주세요.");
        return;
      }

      const currentUser = user || (await supabase.auth.getUser()).data.user;
      if (currentUser) {
        const { error } = await supabase
          .from("profiles")
          .upsert({
            id: currentUser.id,
            avatar_url: uploadedUrl,
            updated_at: new Date().toISOString(),
          });
        if (error) throw error;
      }

      setAvatarPreview(uploadedUrl);
      setProfile((prev: any) => ({ ...(prev || {}), avatar_url: uploadedUrl }));
      setAvatarFile(null);
      toast.success("프로필 이미지가 업로드되었습니다!");
    } catch (error) {
      console.error("Error uploading avatar:", error);
      setAvatarPreview(previousAvatar);
      setAvatarFile(null);
      toast.error("프로필 이미지 업로드에 실패했습니다.");
    } finally {
      URL.revokeObjectURL(objectUrl);
      setAvatarUploading(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (avatarUploading) {
      toast.info("이미지 업로드가 완료될 때까지 잠시 기다려주세요.");
      return;
    }
    setProfileLoading(true);

    try {
      let avatarUrl: string | null =
        avatarPreview && !avatarPreview.startsWith("blob:")
          ? avatarPreview
          : profile?.avatar_url || null;

      if (avatarFile) {
        const uploadedUrl = await uploadAvatarFile(avatarFile);
        if (!uploadedUrl) {
          toast.error("프로필 이미지 업로드에 실패했습니다.");
          setProfileLoading(false);
          return;
        }
        avatarUrl = uploadedUrl;
      }

      const { error } = await supabase
        .from("profiles")
        .upsert({
          id: user?.id,
          full_name: fullName.trim() || null,
          username: username.trim() || null,
          status_message: statusMessage.trim() || null,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setAvatarFile(null);
      if (avatarUrl) setAvatarPreview(avatarUrl);
      toast.success("프로필이 업데이트되었습니다!");
      loadProfile();
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("프로필 업데이트에 실패했습니다.");
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSettingsUpdate = async () => {
    setSettingsLoading(true);

    try {
      if (!user) {
        // Save to localStorage for non-logged-in users
        saveLocalSettings({
          answer_reveal_delay: answerDelay,
          auto_play_audio: autoPlayAudio,
          quiz_font_size: quizFontSize,
          smart_review: smartReview,
        });
        toast.success("설정이 저장되었습니다!");
        setSettingsLoading(false);
        return;
      }

      // First check if settings exist
      const { data: existingSettings } = await supabase
        .from("user_settings")
        .select("id")
        .eq("user_id", user?.id)
        .single();

      if (existingSettings) {
        const { error } = await supabase
          .from("user_settings")
          .update({
            answer_reveal_delay: answerDelay,
            auto_play_audio: autoPlayAudio,
            quiz_font_size: quizFontSize,
            new_device_email_notify: newDeviceEmailNotify,
            new_device_verify_enabled: newDeviceVerify,
            updated_at: new Date().toISOString(),
          } as any)
          .eq("user_id", user?.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("user_settings")
          .insert({
            user_id: user?.id,
            answer_reveal_delay: answerDelay,
            auto_play_audio: autoPlayAudio,
            quiz_font_size: quizFontSize,
            new_device_email_notify: newDeviceEmailNotify,
            new_device_verify_enabled: newDeviceVerify,
          } as any);

        if (error) throw error;
      }

      // smart_review is always stored in localStorage
      saveLocalSettings({ smart_review: smartReview });

      toast.success("설정이 저장되었습니다!");
    } catch (error) {
      console.error("Error updating settings:", error);
      toast.error("설정 저장에 실패했습니다.");
    } finally {
      setSettingsLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const [vocabResult, groupsResult, progressResult] = await Promise.all([
        supabase.from("vocabularies").select("id", { count: "exact" }).eq("user_id", user?.id),
        supabase.from("group_members").select("id", { count: "exact" }).eq("user_id", user?.id),
        supabase.from("study_progress").select("id, is_memorized", { count: "exact" }).eq("user_id", user?.id),
      ]);

      const memorizedCount = progressResult.data?.filter(p => p.is_memorized).length || 0;

      setStats({
        vocabularies: vocabResult.count || 0,
        words: progressResult.count || 0,
        memorized: memorizedCount,
        groups: groupsResult.count || 0,
      });
    } catch (error) {
      console.error("Error loading stats:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <Header title="설정" />
      
      {/* Junsuk welcome */}
      <div className="max-w-screen-xl mx-auto px-4 pt-4">
        <div className="bg-gradient-card rounded-lg p-4 mb-4 flex items-center gap-4">
          <img 
            src={new URL('@/assets/junsuk-15.png', import.meta.url).href} 
            alt="Junsuk happy" 
            className="w-16 h-16"
          />
          <div>
            <p className="font-semibold text-sm">환영합니다!</p>
            <p className="text-xs text-muted-foreground">설정을 변경하여 나만의 학습 환경을 만들어보세요</p>
          </div>
        </div>
      </div>
      
      <div className="max-w-screen-xl mx-auto px-4 py-6">
        <Tabs defaultValue={user ? "profile" : "quiz"} className="space-y-6">
          <TabsList className={`grid w-full ${user ? "grid-cols-3" : "grid-cols-1"}`}>
            {user && (
              <TabsTrigger value="profile">
                <User className="w-4 h-4 mr-2" />
                프로필
              </TabsTrigger>
            )}
            {user && (
              <TabsTrigger value="stats">
                <TrendingUp className="w-4 h-4 mr-2" />
                통계
              </TabsTrigger>
            )}
            <TabsTrigger value="quiz">
              <Zap className="w-4 h-4 mr-2" />
              퀴즈 설정
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            <form onSubmit={handleProfileUpdate} className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>프로필 정보</CardTitle>
                  <CardDescription>
                    다른 사용자에게 표시되는 프로필 정보입니다
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="프로필"
                          className="w-24 h-24 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                          <User className="w-12 h-12 text-primary" />
                        </div>
                      )}
                    </div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarChange}
                      className="sr-only"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={avatarUploading}
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      {avatarUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          업로드 중...
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4 mr-2" />
                          이미지 변경
                        </>
                      )}
                    </Button>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <Label htmlFor="email">이메일</Label>
                    <Input
                      id="email"
                      value={user?.email || ""}
                      disabled
                      className="bg-muted"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="fullName">이름</Label>
                    <Input
                      id="fullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="이름을 입력하세요"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="username">사용자명</Label>
                    <Input
                      id="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="사용자명을 입력하세요"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="statusMessage">상태 메시지</Label>
                    <Textarea
                      id="statusMessage"
                      value={statusMessage}
                      onChange={(e) => setStatusMessage(e.target.value)}
                      placeholder="상태 메시지를 입력하세요"
                      rows={3}
                    />
                  </div>
                </CardContent>
              </Card>

              <Button type="submit" className="w-full" disabled={profileLoading || avatarUploading}>
                {profileLoading ? "저장 중..." : avatarUploading ? "이미지 업로드 중..." : "프로필 저장"}
              </Button>
            </form>

            {/* Password Change Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="w-5 h-5" />
                  비밀번호 변경
                </CardTitle>
                <CardDescription>
                  계정 보안을 위해 비밀번호를 정기적으로 변경해주세요
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">현재 비밀번호</Label>
                  <div className="relative">
                    <Input
                      id="currentPassword"
                      type={showCurrentPassword ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="현재 비밀번호 입력"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newPassword">새 비밀번호</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="새 비밀번호 입력 (6자 이상)"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">새 비밀번호 확인</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="새 비밀번호 다시 입력"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  onClick={async () => {
                    if (!currentPassword || !newPassword || !confirmPassword) {
                      toast.error("모든 필드를 입력해주세요.");
                      return;
                    }
                    if (newPassword.length < 6) {
                      toast.error("새 비밀번호는 6자 이상이어야 합니다.");
                      return;
                    }
                    if (newPassword !== confirmPassword) {
                      toast.error("새 비밀번호가 일치하지 않습니다.");
                      return;
                    }

                    setPasswordLoading(true);
                    try {
                      // First verify current password by re-authenticating
                      const { error: signInError } = await supabase.auth.signInWithPassword({
                        email: user?.email || "",
                        password: currentPassword,
                      });

                      if (signInError) {
                        toast.error("현재 비밀번호가 올바르지 않습니다.");
                        setPasswordLoading(false);
                        return;
                      }

                      // Update password
                      const { error } = await supabase.auth.updateUser({
                        password: newPassword,
                      });

                      if (error) throw error;

                      toast.success("비밀번호가 변경되었습니다!");
                      setCurrentPassword("");
                      setNewPassword("");
                      setConfirmPassword("");
                    } catch (error: any) {
                      console.error("Error changing password:", error);
                      toast.error("비밀번호 변경에 실패했습니다: " + error.message);
                    } finally {
                      setPasswordLoading(false);
                    }
                  }}
                  className="w-full"
                  disabled={passwordLoading}
                >
                  {passwordLoading ? "변경 중..." : "비밀번호 변경"}
                </Button>
              </CardContent>
            </Card>

            {/* Login security card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" />
                  로그인 보안
                </CardTitle>
                <CardDescription>
                  새 기기에서 로그인할 때의 동작을 설정하세요
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1 pr-4">
                    <Label htmlFor="newDeviceEmailNotify">새 기기 로그인 시 이메일 알림</Label>
                    <p className="text-sm text-muted-foreground">
                      새로운 기기에서 로그인하면 알림 메일을 보내드려요
                    </p>
                  </div>
                  <Switch
                    id="newDeviceEmailNotify"
                    checked={newDeviceEmailNotify}
                    onCheckedChange={setNewDeviceEmailNotify}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-1 pr-4">
                    <Label htmlFor="newDeviceVerify">새 기기 로그인 시 인증하기</Label>
                    <p className="text-sm text-muted-foreground">
                      새 기기에서 로그인할 때 이메일로 받은 6자리 코드 입력을 요구해요 (권장)
                    </p>
                  </div>
                  <Switch
                    id="newDeviceVerify"
                    checked={newDeviceVerify}
                    onCheckedChange={setNewDeviceVerify}
                  />
                </div>

                <Button
                  onClick={handleSettingsUpdate}
                  className="w-full"
                  disabled={settingsLoading}
                >
                  {settingsLoading ? "저장 중..." : "보안 설정 저장"}
                </Button>
              </CardContent>
            </Card>

            {/* Shared vocabulary privacy card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <EyeOff className="w-5 h-5" />
                  공유 단어장 개인정보
                </CardTitle>
                <CardDescription>
                  다른 사용자의 공유 단어장에 접속했을 때 계정 이름 표시 여부를 설정합니다
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="hideNameInSharedVocab">타인 공유 단어장에서 내 이름 숨기기</Label>
                    <p className="text-sm text-muted-foreground">
                      기본값은 꺼짐(공유자에게 표시됨)입니다. 켜면 공유자에게는 비공개로 표시되며 관리자만 확인할 수 있습니다.
                    </p>
                  </div>
                  <Switch
                    id="hideNameInSharedVocab"
                    checked={hideNameInSharedVocab}
                    onCheckedChange={handleToggleHideName}
                    disabled={privacySaving}
                  />
                </div>
              </CardContent>
            </Card>



            <Card>
              <CardContent className="p-4">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={signOut}
                >
                  <LogOut className="w-5 h-5 mr-3" />
                  로그아웃
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="stats" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>학습 통계</CardTitle>
                <CardDescription>내 학습 현황을 한눈에 확인하세요</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { icon: BookOpen, label: "내 단어장", value: stats.vocabularies, color: "text-primary" },
                    { icon: TrendingUp, label: "학습한 단어", value: stats.words, color: "text-success" },
                    { icon: Award, label: "외운 단어", value: stats.memorized, color: "text-warning" },
                    { icon: Users, label: "참여 그룹", value: stats.groups, color: "text-accent" },
                  ].map((stat, index) => (
                    <motion.div
                      key={stat.label}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <Card className="bg-gradient-card">
                        <CardContent className="p-6">
                          <stat.icon className={`w-8 h-8 mb-3 ${stat.color}`} />
                          <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                          <p className="text-2xl font-bold">{stat.value}</p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="quiz" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>퀴즈 설정</CardTitle>
                <CardDescription>
                  퀴즈 학습 시 적용되는 설정입니다
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label>오답 시 정답 표시 시간</Label>
                      <p className="text-sm text-muted-foreground">
                        틀렸을 때 정답을 보여주는 시간: {answerDelay}초
                      </p>
                    </div>
                  </div>
                  <Slider
                    value={[answerDelay]}
                    onValueChange={(values) => setAnswerDelay(values[0])}
                    min={1.0}
                    max={5.0}
                    step={0.5}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>1초</span>
                    <span>5초</span>
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <Type className="w-4 h-4" />
                      퀴즈 글자 크기
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      문제와 보기의 글자 크기를 조절합니다
                    </p>
                  </div>
                  <RadioGroup value={quizFontSize} onValueChange={(value) => setQuizFontSize(value as 'small' | 'medium' | 'large')}>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="small" id="small" />
                      <Label htmlFor="small" className="font-normal cursor-pointer">
                        작게
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="medium" id="medium" />
                      <Label htmlFor="medium" className="font-normal cursor-pointer">
                        보통 (기본)
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="large" id="large" />
                      <Label htmlFor="large" className="font-normal cursor-pointer">
                        크게
                      </Label>
                    </div>
                  </RadioGroup>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="autoPlayAudio">자동 음성 재생</Label>
                    <p className="text-sm text-muted-foreground">
                      단어 표시 시 자동으로 발음 재생
                    </p>
                  </div>
                  <Switch
                    id="autoPlayAudio"
                    checked={autoPlayAudio}
                    onCheckedChange={setAutoPlayAudio}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label htmlFor="smartReview">스마트 반복 복습</Label>
                    <p className="text-sm text-muted-foreground">
                      틀린 단어를 더 자주, 외운 단어는 덜 자주 출제합니다
                    </p>
                  </div>
                  <Switch
                    id="smartReview"
                    checked={smartReview}
                    onCheckedChange={setSmartReview}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label>발음 기호 가이드</Label>
                    <p className="text-sm text-muted-foreground">
                      IPA 발음 기호 읽는 법 배우기
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate("/phonetic-guide")}
                  >
                    보기
                  </Button>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="flex items-center gap-2">
                      <HelpCircle className="w-4 h-4" />
                      튜토리얼 다시 보기
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      앱 사용법과 기능 소개를 다시 확인하세요
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={restartTutorial}
                  >
                    보기
                  </Button>
                </div>

                <Button
                  onClick={handleSettingsUpdate}
                  className="w-full"
                  disabled={settingsLoading}
                >
                  {settingsLoading ? "저장 중..." : "설정 저장"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <BottomNav />
      
      {/* Tutorial Overlay */}
      <TutorialOverlay 
        isOpen={showTutorial} 
        onClose={closeTutorial} 
        onComplete={completeTutorial} 
      />
    </div>
  );
};

export default Settings;
