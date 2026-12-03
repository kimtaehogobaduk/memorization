import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { uploadImageWithRetry, validateImageFile } from "@/utils/imageUpload";
import { apiGetWordMeaning } from "@/services/api";
import { Plus, Trash2, Sparkles, Loader2, Upload, List, SlidersHorizontal } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { WordManager } from "@/components/WordManager";
import { isLocalVocab, loadLocalWords, loadLocalVocabulary } from "@/utils/localVocabHelper";
import { localStorageService } from "@/services/localStorageService";
import { getOfflineVocabularyBundle, mutateVocabularyData } from "@/services/offlineVocabularyService";
import {
  getShareLinkStatus,
  getVocabRestriction,
  syncShareLinkIfActive,
  updateSharePolicy,
  upsertShareLink,
  type ShareAccessScope,
  type SharePermission,
} from "@/services/analyticsApi";
import { ShareSettingsCard } from "@/components/ShareSettingsCard";
import {
  DEFAULT_SHARED_QUIZ_SETTINGS,
  encodeSharedQuizDefaults,
  parseSharedQuizDefaults,
  type SharedQuizDefaults,
} from "@/lib/sharedQuizDefaults";

interface Chapter {
  id: string;
  name: string;
  description: string;
  order_index: number;
}

interface Word {
  id: string;
  chapter_id: string | null;
  word: string;
  meaning: string;
  example: string;
  note: string;
  part_of_speech: string;
  order_index: number;
}

interface Derivative {
  word: string;
  meaning: string;
}

interface NewWordInput {
  word: string;
  meaning: string;
  example: string;
  note: string;
  part_of_speech: string;
  pronunciation: string;
  frequency: number;
  difficulty: number;
  image_url: string;
  synonyms: string;
  antonyms: string;
  derivatives: Derivative[];
}

const emptyNewWord = (): NewWordInput => ({
  word: "",
  meaning: "",
  example: "",
  note: "",
  part_of_speech: "",
  pronunciation: "",
  frequency: 0,
  difficulty: 0,
  image_url: "",
  synonyms: "",
  antonyms: "",
  derivatives: [],
});

const EditVocabulary = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState("english");
  const [isPublic, setIsPublic] = useState(false);
  const [linkShareEnabled, setLinkShareEnabled] = useState(false);
  const [shareLinkToken, setShareLinkToken] = useState<string | null>(null);
  const [accessScope, setAccessScope] = useState<ShareAccessScope>("anyone");
  const [invitedEmails, setInvitedEmails] = useState<string[]>([]);
  const [sharePermission, setSharePermission] = useState<SharePermission>("standard");
  const [regeneratingLink, setRegeneratingLink] = useState(false);
  const [isRestrictedCopy, setIsRestrictedCopy] = useState(false);
  const [isSharedInGroup, setIsSharedInGroup] = useState(false);
  const [existingCoverImageUrl, setExistingCoverImageUrl] = useState<string | null>(null);
  const [useCustomQuizDefaults, setUseCustomQuizDefaults] = useState(false);
  const [quizDefaults, setQuizDefaults] = useState<SharedQuizDefaults>(DEFAULT_SHARED_QUIZ_SETTINGS);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [activeTab, setActiveTab] = useState("info");
  const [aiAutoMeaning, setAiAutoMeaning] = useState(false);
  const [newWord, setNewWord] = useState<NewWordInput>(emptyNewWord());
  const [addingWord, setAddingWord] = useState(false);
  const [fetchingNewMeaning, setFetchingNewMeaning] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [wordInputMode, setWordInputMode] = useState<"single" | "bulk">("single");
  const [bulkText, setBulkText] = useState("");
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [bulkTotal, setBulkTotal] = useState(0);
  const [bulkResults, setBulkResults] = useState<Array<{ word: string; status: "pending" | "loading" | "done" | "error"; error?: string }>>([]);
  const isLocal = isLocalVocab(id);

  useEffect(() => { if (id) { if (isLocal) loadLocalVocab(); else if (user?.id) loadVocabulary(); } }, [id, user?.id]);

  const loadLocalVocab = () => {
    const vocab = loadLocalVocabulary(id!);
    if (vocab) {
      if (vocab.share_restriction === "restricted_copy") {
        setIsRestrictedCopy(true);
        toast.error("제한적 허용 단계로 가져온 단어장은 수정할 수 없습니다.");
        navigate(`/vocabularies/${id}`, { replace: true });
        return;
      }
      setName(vocab.name);
      setDescription(vocab.description || "");
      setLanguage(vocab.language);
    }
    const localWords = loadLocalWords(id!);
    setWords(localWords.map(w => ({ id: w.id, chapter_id: w.chapter_id ?? null, word: w.word, meaning: w.meaning, example: w.example || "", note: w.note || "", part_of_speech: w.part_of_speech || "", order_index: w.order_index })));
  };

  const applyLoadedQuizDefaults = (coverImageUrl: string | null | undefined) => {
    setExistingCoverImageUrl(coverImageUrl ?? null);
    const parsed = parseSharedQuizDefaults(coverImageUrl);
    if (parsed) {
      setUseCustomQuizDefaults(true);
      setQuizDefaults(parsed);
    } else {
      setUseCustomQuizDefaults(false);
      setQuizDefaults(DEFAULT_SHARED_QUIZ_SETTINGS);
    }
  };

  const loadCachedVocabulary = async () => {
    if (!user || !id) return false;
    const cached = await getOfflineVocabularyBundle(user.id, id);
    if (!cached) return false;
    setName(cached.vocabulary.name);
    setDescription(cached.vocabulary.description || "");
    setLanguage(cached.vocabulary.language);
    setIsPublic(cached.vocabulary.is_public || false);
    applyLoadedQuizDefaults(cached.vocabulary.cover_image_url);
    setChapters(cached.chapters as any);
    setWords(cached.words as any);
    return true;
  };

  const loadVocabulary = async () => {
    try {
      if (id) {
        const restriction = await getVocabRestriction(id);
        if (restriction?.permission === "restricted_copy") {
          setIsRestrictedCopy(true);
          toast.error("제한적 허용 단계로 가져온 단어장은 수정할 수 없습니다.");
          navigate(`/vocabularies/${id}`, { replace: true });
          return;
        }
      }
      if (!navigator.onLine && await loadCachedVocabulary()) return;
      const { data: vocab, error } = await supabase.from("vocabularies").select("*").eq("id", id).single();
      if (error) throw error;
      if (vocab) {
        setName(vocab.name);
        setDescription(vocab.description || "");
        setLanguage(vocab.language);
        setIsPublic(vocab.is_public || false);
        applyLoadedQuizDefaults(vocab.cover_image_url);
        if (id) {
          const linkStatus = await getShareLinkStatus(id).catch(() => null);
          if (linkStatus) {
            setLinkShareEnabled(Boolean(linkStatus.enabled));
            setShareLinkToken(linkStatus.token || null);
            setAccessScope(linkStatus.accessScope || "anyone");
            setInvitedEmails(linkStatus.invitedEmails || []);
            setSharePermission(linkStatus.sharePermission || "standard");
          }
          if (!vocab.is_public) {
            const [{ data: gv }, { data: grp }] = await Promise.all([
              supabase.from("group_vocabularies").select("id").eq("vocabulary_id", id).limit(1),
              supabase.from("groups").select("id").eq("vocabulary_id", id).limit(1),
            ]);
            setIsSharedInGroup(Boolean((gv && gv.length > 0) || (grp && grp.length > 0)));
          } else {
            setIsSharedInGroup(false);
          }
        }
      }
      const { data: chaptersData } = await supabase.from("chapters").select("*").eq("vocabulary_id", id).order("order_index");
      setChapters(chaptersData || []);
      const { data: wordsData } = await supabase.from("words").select("*").eq("vocabulary_id", id).order("order_index");
      setWords(wordsData || []);
    } catch (error) {
      console.error("Error loading vocabulary:", error);
      if (await loadCachedVocabulary()) return;
      toast.error("단어장을 불러오는데 실패했습니다.");
    }
  };

  const fetchAIMeaningForNew = useCallback(async (wordText: string) => {
    const trimmedWord = wordText.trim();
    if (!trimmedWord || !aiAutoMeaning || !navigator.onLine) return;
    setFetchingNewMeaning(true);
    try {
      const data: any = await apiGetWordMeaning(trimmedWord);

      setNewWord(prev => ({
        ...prev,
        meaning: data?.meaning || prev.meaning,
        example: data?.example || prev.example,
        part_of_speech: data?.part_of_speech || prev.part_of_speech,
        pronunciation: data?.pronunciation || prev.pronunciation,
        frequency: data?.frequency || prev.frequency,
        difficulty: data?.difficulty || prev.difficulty,
        synonyms: data?.synonyms || prev.synonyms,
        antonyms: data?.antonyms || prev.antonyms,
        derivatives: Array.isArray(data?.derivatives) && data.derivatives.length > 0
          ? data.derivatives
          : prev.derivatives,
      }));
    } catch (error) {
      console.error("Error fetching AI meaning:", error);
      toast.error("AI 뜻 자동입력에 실패했습니다.");
    } finally {
      setFetchingNewMeaning(false);
    }
  }, [aiAutoMeaning]);

  const handleNewWordChange = (value: string) => {
    setNewWord(prev => ({ ...prev, word: value }));
    const trimmed = value.trim();
    if (aiAutoMeaning && trimmed.length >= 3) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => { fetchAIMeaningForNew(trimmed); }, 1500);
    }
  };

  const handleImageUpload = async (file: File) => {
    if (!file) return;
    if (!navigator.onLine) { toast.error("이미지 업로드는 인터넷 연결 후 사용할 수 있어요."); return; }
    if (!validateImageFile(file, 5)) return;
    try {
      setUploadingImage(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast.error("로그인이 필요합니다."); setUploadingImage(false); return; }
      const fileName = `${Date.now()}-${Math.random()}.jpg`;
      const filePath = `${user.id}/${fileName}`;
      const publicUrl = await uploadImageWithRetry('word-images', filePath, file, { compress: true, maxSize: 600 });
      if (!publicUrl) { setUploadingImage(false); return; }
      setNewWord(prev => ({ ...prev, image_url: publicUrl }));
      toast.success("이미지가 업로드되었습니다!");
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("이미지 업로드에 실패했습니다.");
    } finally {
      setUploadingImage(false);
    }
  };

  const addDerivative = () => {
    setNewWord(prev => ({ ...prev, derivatives: [...prev.derivatives, { word: "", meaning: "" }] }));
  };

  const updateDerivative = (index: number, field: "word" | "meaning", value: string) => {
    setNewWord(prev => {
      const newDerivatives = [...prev.derivatives];
      newDerivatives[index] = { ...newDerivatives[index], [field]: value };
      return { ...prev, derivatives: newDerivatives };
    });
  };

  const removeDerivative = (index: number) => {
    setNewWord(prev => ({
      ...prev,
      derivatives: prev.derivatives.filter((_, i) => i !== index),
    }));
  };

  const handleBulkProcess = async () => {
    if (!navigator.onLine) {
      toast.error("AI 일괄 입력은 인터넷 연결 후 사용할 수 있어요.");
      return;
    }
    const wordList = bulkText
      .split("\n")
      .map(w => w.trim())
      .filter(w => w.length > 0 && w.length < 100);

    if (wordList.length === 0) {
      toast.error("단어를 입력해주세요.");
      return;
    }
    if (wordList.length > 2000) {
      toast.error("최대 2000개까지 입력 가능합니다.");
      return;
    }

    setBulkProcessing(true);
    setBulkTotal(wordList.length);
    setBulkProgress(0);
    setBulkResults(wordList.map(w => ({ word: w, status: "pending" as const })));

    let successCount = 0;
    const batchSize = 3;

    for (let i = 0; i < wordList.length; i += batchSize) {
      const batch = wordList.slice(i, i + batchSize);
      const promises = batch.map(async (wordText, batchIdx) => {
        const globalIdx = i + batchIdx;
        setBulkResults(prev => prev.map((r, ri) => ri === globalIdx ? { ...r, status: "loading" } : r));

        try {
          // Fetch AI meaning
          let aiData: any = {};
          try {
            aiData = await apiGetWordMeaning(wordText) as any;
          } catch {}

          if (!user) throw new Error("로그인이 필요합니다.");
          await mutateVocabularyData(user.id, {
            table: "words",
            operation: "insert",
            payload: {
              id: crypto.randomUUID(),
              vocabulary_id: id,
              chapter_id: null,
              word: wordText,
              meaning: aiData.meaning || wordText,
              example: aiData.example || null,
              part_of_speech: aiData.part_of_speech || null,
              order_index: words.length + globalIdx,
              frequency: aiData.frequency || 0,
              difficulty: aiData.difficulty || 0,
              synonyms: aiData.synonyms || null,
              antonyms: aiData.antonyms || null,
              derivatives: Array.isArray(aiData.derivatives) && aiData.derivatives.length > 0
                ? JSON.stringify(aiData.derivatives) : null,
            },
          });

          successCount++;
          setBulkResults(prev => prev.map((r, ri) => ri === globalIdx ? { ...r, status: "done" } : r));
        } catch (err) {
          setBulkResults(prev => prev.map((r, ri) => ri === globalIdx ? { ...r, status: "error", error: "실패" } : r));
        }

        setBulkProgress(prev => prev + 1);
      });

      await Promise.all(promises);
      if (i + batchSize < wordList.length) {
        await new Promise(r => setTimeout(r, 500));
      }
    }

    toast.success(`${successCount}/${wordList.length}개 단어가 추가되었습니다!`);
    setBulkProcessing(false);
    setBulkText("");
    await syncShareLinkIfActive(id);
    loadVocabulary();
  };

  const handleAddWord = async () => {
    if (!newWord.word.trim() || !newWord.meaning.trim()) { toast.error("단어와 뜻을 입력해주세요."); return; }
    setAddingWord(true);
    try {
      if (isLocal) {
        localStorageService.saveWords([{ vocabulary_id: id!, chapter_id: null, word: newWord.word.trim(), meaning: newWord.meaning.trim(), example: newWord.example.trim() || null, note: newWord.note.trim() || null, part_of_speech: newWord.part_of_speech.trim() || null, order_index: words.length }]);
        toast.success("단어가 추가되었습니다!");
        setNewWord(emptyNewWord());
        loadLocalVocab();
      } else {
        if (!user) throw new Error("로그인이 필요합니다.");
        const result = await mutateVocabularyData(user.id, { table: "words", operation: "insert", payload: { id: crypto.randomUUID(), vocabulary_id: id, chapter_id: null, word: newWord.word.trim(), meaning: newWord.meaning.trim(), example: newWord.example.trim() || null, part_of_speech: newWord.part_of_speech.trim() || null, note: newWord.note.trim() || null, order_index: words.length, image_url: newWord.image_url || null, frequency: newWord.frequency || 0, difficulty: newWord.difficulty || 0, synonyms: newWord.synonyms.trim() || null, antonyms: newWord.antonyms.trim() || null, derivatives: newWord.derivatives.length > 0 ? JSON.stringify(newWord.derivatives) : null } });
        toast.success(result.offline ? "기기에 저장했어요. 인터넷 연결 시 자동 동기화됩니다." : "단어가 추가되었습니다!");
        setNewWord(emptyNewWord());
        await syncShareLinkIfActive(id);
        loadVocabulary();
      }
    } catch (error) {
      console.error("Error adding word:", error);
      toast.error("단어 추가에 실패했습니다.");
    } finally {
      setAddingWord(false);
    }
  };

  const handleSave = async () => {
    if (isRestrictedCopy) {
      toast.error("제한적 허용 단계로 가져온 단어장은 수정할 수 없습니다.");
      return;
    }
    setLoading(true);
    try {
      if (isLocal) {
        localStorageService.updateVocabulary(id!, { name, description, language });
        toast.success("단어장이 수정되었습니다!");
      } else {
        if (!user) throw new Error("로그인이 필요합니다.");
        const isSharedVocab = isPublic || isSharedInGroup || linkShareEnabled;
        const coverImagePayload = isSharedVocab
          ? encodeSharedQuizDefaults(useCustomQuizDefaults ? quizDefaults : null, existingCoverImageUrl)
          : encodeSharedQuizDefaults(null, existingCoverImageUrl);
        const result = await mutateVocabularyData(user.id, {
          table: "vocabularies",
          operation: "update",
          payload: {
            name,
            description,
            language,
            is_public: isPublic,
            cover_image_url: coverImagePayload,
          },
          match: { id },
        });
        if (id && navigator.onLine) {
          if (isPublic) {
            await updateSharePolicy(id, sharePermission);
            if (linkShareEnabled) {
              await upsertShareLink(id, false, { accessScope, invitedEmails, sharePermission });
            }
          } else {
            const updatedLink = await upsertShareLink(id, linkShareEnabled, {
              accessScope,
              invitedEmails,
              sharePermission,
            });
            if (linkShareEnabled && !updatedLink.enabled) {
              throw new Error("비공개 링크 공유를 켜는 중 서버 반영에 실패했습니다.");
            }
          }
        }
        toast.success(result.offline ? "기기에 저장했어요. 인터넷 연결 시 자동 동기화됩니다." : "단어장이 수정되었습니다!");
      }
      navigate(`/vocabularies/${id}`);
    } catch (error) {
      console.error("Error updating vocabulary:", error);
      toast.error("단어장 수정에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegeneratePrivateLink = async () => {
    if (!id || isLocal || isRestrictedCopy) return;
    setRegeneratingLink(true);
    try {
      const updated = await upsertShareLink(id, true, {
        regenerate: true,
        accessScope,
        invitedEmails,
        sharePermission,
      });
      setShareLinkToken(updated.token);
      toast.success("새로운 비공개 공유 링크가 발급되었습니다.");
    } catch {
      toast.error("링크 재발급에 실패했습니다.");
    } finally {
      setRegeneratingLink(false);
    }
  };

  const addChapter = async () => {
    try {
      if (isLocal) return;
      if (!user) throw new Error("로그인이 필요합니다.");
      const chapter = { id: crypto.randomUUID(), vocabulary_id: id, name: `Chapter ${chapters.length + 1}`, description: "", order_index: chapters.length };
      await mutateVocabularyData(user.id, { table: "chapters", operation: "insert", payload: chapter });
      setChapters([...chapters, chapter]);
      await syncShareLinkIfActive(id);
      toast.success("챕터가 추가되었습니다!");
    } catch (error) {
      console.error("Error adding chapter:", error);
      toast.error("챕터 추가에 실패했습니다.");
    }
  };

  const deleteChapter = async (chapterId: string) => {
    try {
      if (isLocal) return;
      if (!user) throw new Error("로그인이 필요합니다.");
      await mutateVocabularyData(user.id, { table: "chapters", operation: "delete", payload: {}, match: { id: chapterId } });
      setChapters(chapters.filter(c => c.id !== chapterId));
      await syncShareLinkIfActive(id);
      toast.success("챕터가 삭제되었습니다!");
    } catch (error) {
      console.error("Error deleting chapter:", error);
      toast.error("챕터 삭제에 실패했습니다.");
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <Header title="단어장 수정" showBack onBack={() => navigate(`/vocabularies/${id}`)} />
      <div className="max-w-screen-xl mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className={`grid w-full ${isLocal ? 'grid-cols-2' : 'grid-cols-3'} mb-6`}>
            <TabsTrigger value="info">정보</TabsTrigger>
            {!isLocal && <TabsTrigger value="chapters">챕터</TabsTrigger>}
            <TabsTrigger value="words">단어</TabsTrigger>
          </TabsList>
          <TabsContent value="info">
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">단어장 이름</Label>
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="단어장 이름" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">설명</Label>
                  <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="단어장 설명" rows={3} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="language">언어</Label>
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="english">영어</SelectItem>
                      <SelectItem value="chinese">중국어</SelectItem>
                      <SelectItem value="japanese">일본어</SelectItem>
                      <SelectItem value="korean">한국어</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="is-public">공개 단어장</Label>
                  <Switch id="is-public" checked={isPublic} onCheckedChange={setIsPublic} />
                </div>

                {!isLocal && (
                  <ShareSettingsCard
                    isPublic={isPublic}
                    linkShareEnabled={linkShareEnabled}
                    onLinkShareEnabledChange={setLinkShareEnabled}
                    shareLinkToken={shareLinkToken}
                    accessScope={accessScope}
                    onAccessScopeChange={setAccessScope}
                    invitedEmails={invitedEmails}
                    onInvitedEmailsChange={setInvitedEmails}
                    sharePermission={sharePermission}
                    onSharePermissionChange={setSharePermission}
                    onRegenerateLink={handleRegeneratePrivateLink}
                    regenerating={regeneratingLink}
                  />
                )}

                {!isLocal && (isPublic || isSharedInGroup || linkShareEnabled) && (
                  <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <Label htmlFor="use-custom-quiz-defaults" className="flex items-center gap-1.5 font-semibold">
                          <SlidersHorizontal className="w-4 h-4 text-primary" />
                          공유 단어장 기본 퀴즈 설정
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          다른 사용자가 이 단어장의 퀴즈를 열 때 적용할 기본 설정을 지정합니다. (사용자가 직접 변경 가능)
                        </p>
                      </div>
                      <Switch
                        id="use-custom-quiz-defaults"
                        checked={useCustomQuizDefaults}
                        onCheckedChange={setUseCustomQuizDefaults}
                      />
                    </div>

                    {useCustomQuizDefaults && (
                      <div className="space-y-4 pt-2 border-t border-border">
                        <div className="space-y-2">
                          <Label>기본 퀴즈 유형</Label>
                          <Select
                            value={quizDefaults.quizType}
                            onValueChange={(v) => setQuizDefaults((prev) => ({ ...prev, quizType: v as SharedQuizDefaults["quizType"] }))}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="multiple">객관식</SelectItem>
                              <SelectItem value="writing">주관식</SelectItem>
                              <SelectItem value="matching">단어 짝짓기</SelectItem>
                              <SelectItem value="sentence">단어로 문장 작성</SelectItem>
                              <SelectItem value="random">모든 유형 랜덤풀기</SelectItem>
                              <SelectItem value="ai">AI로 출제</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {(quizDefaults.quizType === "multiple" || quizDefaults.quizType === "writing") && (
                          <div className="space-y-2">
                            <Label>기본 문제 유형</Label>
                            <Select
                              value={quizDefaults.questionType}
                              onValueChange={(v) => setQuizDefaults((prev) => ({ ...prev, questionType: v as SharedQuizDefaults["questionType"] }))}
                            >
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="meaning-to-word">뜻 → 단어</SelectItem>
                                <SelectItem value="word-to-meaning">단어 → 뜻</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        )}

                        {(quizDefaults.quizType === "multiple" || quizDefaults.quizType === "random") && (
                          <div className="space-y-2">
                            <Label>기본 보기 개수: {quizDefaults.choiceCount}개</Label>
                            <Slider
                              value={[quizDefaults.choiceCount]}
                              onValueChange={(v) => setQuizDefaults((prev) => ({ ...prev, choiceCount: v[0] }))}
                              min={3}
                              max={6}
                              step={1}
                            />
                          </div>
                        )}

                        {quizDefaults.quizType === "matching" && (
                          <div className="flex items-center justify-between">
                            <div>
                              <Label className="block">동적 교체 모드</Label>
                              <p className="text-xs text-muted-foreground">맞춘 단어가 사라지고 새 단어가 들어옵니다</p>
                            </div>
                            <Switch
                              checked={quizDefaults.dynamicMatching}
                              onCheckedChange={(checked) => setQuizDefaults((prev) => ({ ...prev, dynamicMatching: checked }))}
                            />
                          </div>
                        )}

                        {quizDefaults.quizType === "ai" && (
                          <div className="space-y-3">
                            <div className="space-y-2">
                              <Label>기본 AI 난이도</Label>
                              <Select
                                value={quizDefaults.aiDifficulty}
                                onValueChange={(v) => setQuizDefaults((prev) => ({ ...prev, aiDifficulty: v as SharedQuizDefaults["aiDifficulty"] }))}
                              >
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="하">하</SelectItem>
                                  <SelectItem value="중">중</SelectItem>
                                  <SelectItem value="상">상</SelectItem>
                                  <SelectItem value="극상">극상</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label>기본 AI 요청사항 (선택)</Label>
                              <Textarea
                                value={quizDefaults.aiCustomRequest}
                                onChange={(e) => setQuizDefaults((prev) => ({ ...prev, aiCustomRequest: e.target.value }))}
                                placeholder="예: 빈칸 채우기 위주로 출제해줘"
                                rows={2}
                                className="resize-none"
                              />
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          <Label>기본 문항 수 (비워두면 전체 단어)</Label>
                          <Input
                            type="number"
                            min={1}
                            max={Math.max(1, words.length || 999)}
                            placeholder={words.length > 0 ? `${words.length} (전체)` : "전체 단어"}
                            value={quizDefaults.questionCount ?? ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "") {
                                setQuizDefaults((prev) => ({ ...prev, questionCount: null }));
                              } else {
                                const num = parseInt(val, 10);
                                if (!isNaN(num) && num > 0) {
                                  setQuizDefaults((prev) => ({ ...prev, questionCount: num }));
                                }
                              }
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between">
                          <Label>랜덤 순서</Label>
                          <Switch
                            checked={quizDefaults.isRandomOrder}
                            onCheckedChange={(checked) => setQuizDefaults((prev) => ({ ...prev, isRandomOrder: checked }))}
                          />
                        </div>

                        {quizDefaults.quizType !== "matching" && (
                          <div className="space-y-2">
                            <Label>답 표시 후 대기 시간: {quizDefaults.answerDelay}초</Label>
                            <Slider
                              value={[quizDefaults.answerDelay]}
                              onValueChange={(v) => setQuizDefaults((prev) => ({ ...prev, answerDelay: v[0] }))}
                              min={1.5}
                              max={3}
                              step={0.5}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <Button onClick={handleSave} disabled={loading} className="w-full">{loading ? "저장 중..." : "저장"}</Button>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="chapters"><div className="space-y-4"><Button onClick={addChapter} className="w-full"><Plus className="w-4 h-4 mr-2" />챕터 추가</Button>{chapters.map((chapter) => (<Card key={chapter.id}><CardContent className="p-4 flex items-center justify-between"><div><h3 className="font-semibold">{chapter.name}</h3>{chapter.description && <p className="text-sm text-muted-foreground">{chapter.description}</p>}</div><Button variant="ghost" size="icon" onClick={() => deleteChapter(chapter.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button></CardContent></Card>))}</div></TabsContent>
          <TabsContent value="words"><div className="space-y-4"><div className="flex gap-2"><Button type="button" variant={wordInputMode === "single" ? "default" : "outline"} className="flex-1 flex items-center gap-2" onClick={() => setWordInputMode("single")}><Plus className="w-4 h-4" />단어 하나씩 추가</Button><Button type="button" variant={wordInputMode === "bulk" ? "default" : "outline"} className="flex-1 flex items-center gap-2" onClick={() => setWordInputMode("bulk")}><List className="w-4 h-4" />단어 일괄 입력 (AI)</Button></div>{wordInputMode === "bulk" ? <Card><CardContent className="p-6 space-y-4"><h3 className="text-lg font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4" />단어 일괄 입력 (AI 자동 채우기)</h3><p className="text-sm text-muted-foreground">한 줄에 단어 하나씩 입력하세요. AI가 뜻, 품사, 예문 등을 자동으로 채워줍니다. (최대 200개)</p><Textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={"apple\nbanana\ncomprehensive\nambiguous"} rows={10} disabled={bulkProcessing} /><div className="text-sm text-muted-foreground text-right">{bulkText.split("\n").filter(l => l.trim()).length}개 단어</div>{bulkProcessing && <div className="space-y-2"><Progress value={bulkTotal > 0 ? (bulkProgress / bulkTotal) * 100 : 0} /><p className="text-sm text-center text-muted-foreground">{bulkProgress} / {bulkTotal} 처리 중...</p></div>}{bulkResults.length > 0 && <div className="max-h-48 overflow-y-auto space-y-1">{bulkResults.map((r, i) => (<div key={i} className="flex items-center gap-2 text-sm"><span className={r.status === "done" ? "text-green-500" : r.status === "error" ? "text-destructive" : r.status === "loading" ? "text-primary" : "text-muted-foreground"}>{r.status === "done" ? "✓" : r.status === "error" ? "✗" : r.status === "loading" ? "⟳" : "·"}</span><span>{r.word}</span>{r.status === "loading" && <Loader2 className="w-3 h-3 animate-spin" />}</div>))}</div>}<Button onClick={handleBulkProcess} disabled={bulkProcessing || !bulkText.trim()} className="w-full">{bulkProcessing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> AI 처리 중...</> : <><Sparkles className="w-4 h-4 mr-2" /> AI로 일괄 추가</>}</Button></CardContent></Card> : <><Button type="button" variant={aiAutoMeaning ? "default" : "outline"} className="w-full flex items-center gap-2" onClick={() => setAiAutoMeaning(!aiAutoMeaning)}><Sparkles className="w-4 h-4" />AI 자동 입력 (뜻/빈도/난이도/유의어/반의어/파생어){aiAutoMeaning && <span className="ml-auto text-xs">켜짐</span>}</Button><Card><CardContent className="p-6 space-y-4"><h3 className="text-lg font-semibold flex items-center gap-2"><Plus className="w-4 h-4" />새 단어 추가</h3><div className="grid grid-cols-1 md:grid-cols-3 gap-4"><div className="space-y-2"><Label>이미지 (선택)</Label>{newWord.image_url && <img src={newWord.image_url} alt="Preview" className="w-full h-32 object-cover rounded-lg mb-2" />}<label><div className="h-32 border-2 border-dashed border-border rounded-lg flex items-center justify-center bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors"><div className="text-center text-sm text-muted-foreground">{uploadingImage ? <div>업로드 중...</div> : <><Upload className="w-6 h-6 mx-auto mb-2" /><div>단어 이미지를</div><div>지정해 주세요</div></>}</div></div><input type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleImageUpload(file); }} disabled={uploadingImage} /></label></div><div className="md:col-span-2 space-y-3"><div className="space-y-2"><Label className="flex items-center gap-2">사용빈도{fetchingNewMeaning && <Loader2 className="w-3 h-3 animate-spin text-primary" />}</Label><div className="flex gap-1">{[1, 2, 3, 4, 5].map((star) => (<button key={star} type="button" onClick={() => setNewWord(prev => ({ ...prev, frequency: star }))} className="transition-colors"><span className={`text-2xl ${newWord.frequency >= star ? 'text-warning' : 'text-muted'}`}>{newWord.frequency >= star ? '★' : '☆'}</span></button>))}</div></div><div className="space-y-2"><Label>난이도</Label><div className="flex gap-1">{[1, 2, 3, 4, 5].map((star) => (<button key={star} type="button" onClick={() => setNewWord(prev => ({ ...prev, difficulty: star }))} className="transition-colors"><span className={`text-2xl ${newWord.difficulty >= star ? 'text-warning' : 'text-muted'}`}>{newWord.difficulty >= star ? '★' : '☆'}</span></button>))}</div></div></div></div><div className="space-y-2"><Label>단어</Label><Input value={newWord.word} onChange={(e) => handleNewWordChange(e.target.value)} /></div><div className="space-y-2"><Label>뜻</Label><Input value={newWord.meaning} onChange={(e) => setNewWord(prev => ({ ...prev, meaning: e.target.value }))} /></div><div className="space-y-2"><Label>예문 (선택)</Label><Input value={newWord.example} onChange={(e) => setNewWord(prev => ({ ...prev, example: e.target.value }))} /></div><div className="space-y-2"><Label>품사 (선택)</Label><Input value={newWord.part_of_speech} onChange={(e) => setNewWord(prev => ({ ...prev, part_of_speech: e.target.value }))} /></div><div className="space-y-2"><Label>유의어 (선택)</Label><Input value={newWord.synonyms} onChange={(e) => setNewWord(prev => ({ ...prev, synonyms: e.target.value }))} /></div><div className="space-y-2"><Label>반의어 (선택)</Label><Input value={newWord.antonyms} onChange={(e) => setNewWord(prev => ({ ...prev, antonyms: e.target.value }))} /></div><div className="space-y-2"><Label>메모 (선택)</Label><Input value={newWord.note} onChange={(e) => setNewWord(prev => ({ ...prev, note: e.target.value }))} /></div><Button onClick={handleAddWord} disabled={addingWord} className="w-full">{addingWord ? "추가 중..." : "추가"}</Button></CardContent></Card></>}</div></TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default EditVocabulary;
