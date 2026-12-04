import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Edit, FileText, Brain, Play, Volume2, Star, Plus, Trash2, ArrowRightLeft, CheckSquare, X, Pencil, Printer, RotateCw, Link2, Eye, Monitor, Clock, User, FolderPlus, Lock, LogIn, ShieldAlert, Settings2, ShieldCheck, Layers } from "lucide-react";
import { PrintWordList } from "@/components/PrintWordList";
import { ShareSettingsCard } from "@/components/ShareSettingsCard";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isLocalVocab, loadLocalWords, loadLocalVocabulary, loadLocalChapters } from "@/utils/localVocabHelper";
import { localStorageService } from "@/services/localStorageService";
import { studyNotes, STUDY_FAVORITES_CHANGED_EVENT, type FavoriteWord } from "@/lib/studyNotes";
import { WordManager } from "@/components/WordManager";
import { InstallAppButton } from "@/components/InstallAppButton";
import { cacheVocabularyBundle, getOfflineVocabularyBundle, mutateVocabularyData } from "@/services/offlineVocabularyService";
import { filterWordsByChapters, formatChapterSummary, parseChapterIdsFromSearchParams, serializeChapterIds } from "@/lib/chapterFilter";
import {
  fetchLinkSharedVocabularyDetailed,
  formatKstTimestamp,
  getActiveShareToken,
  getShareLinkStatus,
  getSharePolicy,
  getVocabRestriction,
  getVocabViewStats,
  recordSharedVocabView,
  registerClonedVocab,
  storeActiveShareToken,
  syncShareLinkIfActive,
  updateSharePolicy,
  upsertShareLink,
  type ShareAccessDeniedReason,
  type ShareAccessScope,
  type ShareLinkStatus,
  type SharePermission,
  type VocabViewStats,
} from "@/services/analyticsApi";

interface Word {
  id: string;
  word: string;
  meaning: string;
  example: string | null;
  note: string | null;
  part_of_speech: string | null;
  chapter_id: string | null;
  synonyms: string | null;
  antonyms: string | null;
  frequency: number | null;
  difficulty: number | null;
  derivatives: any | null;
  image_url?: string | null;
}

interface Chapter {
  id: string;
  name: string;
  description: string | null;
  order_index: number;
}

interface Vocabulary {
  id: string;
  name: string;
  description: string | null;
  language: string;
  user_id: string;
  is_public?: boolean | null;
  cover_image_url?: string | null;
}

const VocabularyDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [vocabulary, setVocabulary] = useState<Vocabulary | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [multiChapterMode, setMultiChapterMode] = useState<boolean>(false);
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState<boolean>(false);
  const [dictionaryWord, setDictionaryWord] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [vocabFavorites, setVocabFavorites] = useState<FavoriteWord[]>([]);
  const [selectedWordIds, setSelectedWordIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [chapterActionOpen, setChapterActionOpen] = useState(false);
  const [chapterActionMode, setChapterActionMode] = useState<"copy" | "move">("copy");
  const [chapterActionTarget, setChapterActionTarget] = useState<string>("");
  const [showAddWord, setShowAddWord] = useState(false);
  const [newWord, setNewWord] = useState("");
  const [newMeaning, setNewMeaning] = useState("");
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [newChapterName, setNewChapterName] = useState("");
  const [newChapterDescription, setNewChapterDescription] = useState("");
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editingChapterName, setEditingChapterName] = useState("");
  const [printOpen, setPrintOpen] = useState(false);
  const [flashcardWord, setFlashcardWord] = useState<Word | null>(null);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [highlightWordId, setHighlightWordId] = useState<string | null>(null);
  const [isLinkSharedAccess, setIsLinkSharedAccess] = useState(false);
  const [linkShareStatus, setLinkShareStatus] = useState<ShareLinkStatus | null>(null);
  const [sharePermission, setSharePermission] = useState<SharePermission>("standard");
  const [clonedRestriction, setClonedRestriction] = useState<"restricted_copy" | "full" | null>(null);
  const [accessDeniedReason, setAccessDeniedReason] = useState<ShareAccessDeniedReason | null>(null);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string>("");
  const [copyingToMyVocab, setCopyingToMyVocab] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [draftLinkEnabled, setDraftLinkEnabled] = useState(false);
  const [draftAccessScope, setDraftAccessScope] = useState<ShareAccessScope>("anyone");
  const [draftInvitedEmails, setDraftInvitedEmails] = useState<string[]>([]);
  const [draftSharePermission, setDraftSharePermission] = useState<SharePermission>("standard");
  const [savingShareSettings, setSavingShareSettings] = useState(false);
  const [regeneratingLink, setRegeneratingLink] = useState(false);
  const [viewStats, setViewStats] = useState<VocabViewStats | null>(null);
  const shareDraftDirtyRef = useRef(false);
  const wordRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [searchParams, setSearchParams] = useSearchParams();

  // Arriving from All Play (?word=<id>): scroll to that word's row and flag it.
  const jumpedWordId = useRef<string | null>(null);
  useEffect(() => {
    if (loading || words.length === 0) return;
    const targetId = searchParams.get("word");
    if (!targetId || jumpedWordId.current === targetId) return;
    jumpedWordId.current = targetId;
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("word");
      return next;
    }, { replace: true });
    if (!words.some((w) => w.id === targetId)) return;
    setSelectedChapter(null);
    setMultiChapterMode(false);
    setSelectedChapters([]);
    setShowFavoritesOnly(false);
    setHighlightWordId(targetId);
    const scrollTimer = window.setTimeout(() => {
      wordRefs.current[targetId]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);
    const clearTimer = window.setTimeout(() => setHighlightWordId(null), 3200);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [loading, words, searchParams, setSearchParams]);

  useEffect(() => {
    if (searchParams.get("favorites") === "true" || searchParams.get("tab") === "favorites") {
      setSelectedChapter(null);
      setMultiChapterMode(false);
      setSelectedChapters([]);
      setShowFavoritesOnly(true);
    }
  }, [searchParams]);

  const appliedInitialChapterForVocabRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !id || chapters.length === 0) return;
    if (appliedInitialChapterForVocabRef.current === id) return;
    appliedInitialChapterForVocabRef.current = id;
    if (
      searchParams.get("word") ||
      searchParams.get("favorites") === "true" ||
      searchParams.get("tab") === "favorites"
    ) {
      return;
    }
    const validIds = parseChapterIdsFromSearchParams(searchParams).filter((cid) =>
      chapters.some((ch) => ch.id === cid),
    );
    if (validIds.length === 1) {
      setMultiChapterMode(false);
      setSelectedChapter(validIds[0]);
      setSelectedChapters([]);
      setShowFavoritesOnly(false);
    } else if (validIds.length > 1) {
      setMultiChapterMode(true);
      setSelectedChapter(null);
      setSelectedChapters(validIds);
      setShowFavoritesOnly(false);
    }
  }, [loading, id, chapters, searchParams]);

  useEffect(() => {
    const shareTokenParam = searchParams.get("shareToken");
    if (shareTokenParam && id) {
      storeActiveShareToken(id, shareTokenParam);
    }
  }, [id, searchParams]);

  useEffect(() => {
    if (id && !authLoading) loadVocabulary();
  }, [id, authLoading, user?.id]);

  const refreshFavorites = useCallback(() => {
    const allFavs = studyNotes.getFavorites();
    const scopedFavs = studyNotes.getFavoritesByVocabulary(id);
    const mergedIds = new Set<string>();
    allFavs.forEach((f) => mergedIds.add(f.id));
    scopedFavs.forEach((f) => mergedIds.add(f.id));
    setFavoriteIds(mergedIds);
    setVocabFavorites(scopedFavs);
  }, [id]);

  useEffect(() => {
    refreshFavorites();
    window.addEventListener(STUDY_FAVORITES_CHANGED_EVENT, refreshFavorites);
    window.addEventListener("storage", refreshFavorites);
    return () => {
      window.removeEventListener(STUDY_FAVORITES_CHANGED_EVENT, refreshFavorites);
      window.removeEventListener("storage", refreshFavorites);
    };
  }, [refreshFavorites]);

  const isOwner = isLocalVocab(id) || vocabulary?.user_id === user?.id;
  const isRestrictedCopy = clonedRestriction === "restricted_copy";
  const canEdit = isOwner && !isRestrictedCopy;
  const canManageSharing = Boolean(!isLocalVocab(id) && vocabulary?.user_id === user?.id && !clonedRestriction);
  const activeShareToken = searchParams.get("shareToken") || getActiveShareToken(id);
  const isSharedView = !user && (sessionStorage.getItem("share_mode_vocab") === id || Boolean(activeShareToken));
  const isViewingOtherShared = Boolean(
    vocabulary && !isOwner && (vocabulary.is_public || isLinkSharedAccess || activeShareToken),
  );
  const canCopyToMyVocab =
    isViewingOtherShared && (sharePermission === "restricted_copy" || sharePermission === "full");
  const canPrint =
    (isOwner && !isRestrictedCopy) || (isViewingOtherShared && sharePermission === "full");

  const copyShareLink = async () => {
    const code = (vocabulary as any)?.share_code || id;
    const url = `${window.location.origin}/share/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("공유 링크를 복사했습니다");
    } catch {
      window.prompt("아래 링크를 복사하세요", url);
    }
  };

  const copyPrivateShareLink = async (token: string) => {
    const url = `${window.location.origin}/share/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("비공개 공유 링크를 복사했습니다");
    } catch {
      window.prompt("아래 링크를 복사하세요", url);
    }
  };

  const openShareSettingsDialog = () => {
    shareDraftDirtyRef.current = false;
    setDraftLinkEnabled(Boolean(linkShareStatus?.enabled || linkShareStatus?.token));
    setDraftAccessScope(linkShareStatus?.accessScope || "anyone");
    setDraftInvitedEmails(linkShareStatus?.invitedEmails || []);
    setDraftSharePermission(linkShareStatus?.sharePermission || sharePermission || "standard");
    setShareDialogOpen(true);

    if (id && !isLocalVocab(id)) {
      getShareLinkStatus(id)
        .then((freshStatus) => {
          setLinkShareStatus(freshStatus);
          if (!shareDraftDirtyRef.current) {
            setDraftLinkEnabled(Boolean(freshStatus.enabled || freshStatus.token));
            setDraftAccessScope(freshStatus.accessScope || "anyone");
            setDraftInvitedEmails(freshStatus.invitedEmails || []);
            setDraftSharePermission(freshStatus.sharePermission || sharePermission || "standard");
          }
        })
        .catch(() => {
          // Keep current state if background refresh fails
        });
    }
  };

  const handleSaveShareSettings = async () => {
    if (!id || !vocabulary) return;
    setSavingShareSettings(true);
    try {
      if (vocabulary.is_public) {
        await updateSharePolicy(id, draftSharePermission);
        setSharePermission(draftSharePermission);
        setLinkShareStatus((prev) =>
          prev
            ? { ...prev, sharePermission: draftSharePermission }
            : {
                enabled: false,
                token: null,
                accessScope: "anyone",
                invitedEmails: [],
                sharePermission: draftSharePermission,
                updatedAt: new Date().toISOString(),
              },
        );
        toast.success("공개 단어장 허용 단계를 저장했습니다.");
      } else {
        const requestedEnabled = Boolean(draftLinkEnabled);
        const next = await upsertShareLink(id, requestedEnabled, {
          accessScope: draftAccessScope,
          invitedEmails: draftInvitedEmails,
          sharePermission: draftSharePermission,
        });
        if (requestedEnabled && !next.enabled) {
          throw new Error("비공개 링크 공유를 켜는 중 서버 반영에 실패했습니다. 다시 시도해 주세요.");
        }
        setLinkShareStatus(next);
        setSharePermission(next.sharePermission);
        toast.success(
          next.enabled
            ? "비공개 공유 설정을 저장했습니다."
            : "비공개 링크 공유를 껐습니다.",
        );
      }
      setShareDialogOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "공유 설정 저장에 실패했습니다.");
    } finally {
      setSavingShareSettings(false);
    }
  };

  const handleRegenerateShareToken = async () => {
    if (!id) return;
    setRegeneratingLink(true);
    try {
      const next = await upsertShareLink(id, true, {
        regenerate: true,
        accessScope: draftAccessScope,
        invitedEmails: draftInvitedEmails,
        sharePermission: draftSharePermission,
      });
      setLinkShareStatus(next);
      setSharePermission(next.sharePermission);
      toast.success("새 비공개 공유 링크를 발급했습니다.");
    } catch {
      toast.error("링크 재발급에 실패했습니다.");
    } finally {
      setRegeneratingLink(false);
    }
  };

  const handleCopyToMyVocabulary = async () => {
    if (!vocabulary || !id || !canCopyToMyVocab || copyingToMyVocab) return;
    setCopyingToMyVocab(true);
    try {
      const policy = await getSharePolicy(id, activeShareToken);
      if (policy.sharePermission === "standard") {
        setSharePermission("standard");
        toast.error("일반 단계 공유 단어장은 내 단어장으로 옮길 수 없습니다.");
        return;
      }

      if (!user) {
        const localVocab = localStorageService.saveVocabulary({
          name: vocabulary.name,
          description: vocabulary.description,
          language: vocabulary.language,
          share_restriction: policy.sharePermission === "restricted_copy" ? "restricted_copy" : "full",
          source_vocab_id: id,
        });
        const chapterIdMap = new Map<string, string>();
        if (chapters.length > 0) {
          const localChaptersToSave = chapters.map((ch, idx) => {
            const newChId = `local_ch_${crypto.randomUUID()}`;
            chapterIdMap.set(ch.id, newChId);
            return {
              id: newChId,
              vocabulary_id: localVocab.id,
              name: ch.name,
              description: ch.description,
              order_index: typeof ch.order_index === "number" ? ch.order_index : idx,
            };
          });
          localStorageService.saveChapters(localChaptersToSave);
        }
        if (words.length > 0) {
          localStorageService.saveWords(
            words.map((w, idx) => ({
              vocabulary_id: localVocab.id,
              chapter_id: w.chapter_id ? chapterIdMap.get(w.chapter_id) ?? null : null,
              word: w.word,
              meaning: w.meaning,
              example: w.example,
              note: w.note,
              part_of_speech: w.part_of_speech,
              pronunciation: (w as any).pronunciation ?? null,
              synonyms: w.synonyms ?? null,
              antonyms: w.antonyms ?? null,
              frequency: w.frequency ?? null,
              difficulty: w.difficulty ?? null,
              derivatives: w.derivatives ?? null,
              order_index: idx,
            })),
          );
        }
        await registerClonedVocab(localVocab.id, id, activeShareToken).catch(() => {});
        toast.success(
          policy.sharePermission === "restricted_copy"
            ? "내 단어장으로 가져왔습니다. (제한적 허용: 수정·다운로드 불가)"
            : "내 단어장으로 가져왔습니다!",
        );
        navigate(`/vocabularies/${localVocab.id}`);
        return;
      }

      const { data: createdVocab, error: createVocabErr } = await supabase
        .from("vocabularies")
        .insert({
          user_id: user.id,
          name: vocabulary.name,
          description: vocabulary.description,
          language: vocabulary.language,
          is_public: false,
          cover_image_url: vocabulary.cover_image_url ?? null,
        })
        .select("id")
        .single();

      if (createVocabErr || !createdVocab) throw createVocabErr || new Error("단어장 생성 실패");
      const newVocabId = createdVocab.id;

      try {
        const chapterIdMap = new Map<string, string>();
        if (chapters.length > 0) {
          for (let i = 0; i < chapters.length; i++) {
            const ch = chapters[i];
            const newChId = crypto.randomUUID();
            chapterIdMap.set(ch.id, newChId);
          }
          const chapterRows = chapters.map((ch, idx) => ({
            id: chapterIdMap.get(ch.id)!,
            vocabulary_id: newVocabId,
            name: ch.name,
            description: ch.description,
            order_index: typeof ch.order_index === "number" ? ch.order_index : idx,
          }));
          const { error: chErr } = await supabase.from("chapters").insert(chapterRows);
          if (chErr) throw chErr;
        }

        if (words.length > 0) {
          const wordRows = words.map((w, idx) => ({
            id: crypto.randomUUID(),
            vocabulary_id: newVocabId,
            chapter_id: w.chapter_id ? chapterIdMap.get(w.chapter_id) ?? null : null,
            word: w.word,
            meaning: w.meaning,
            example: w.example,
            note: w.note,
            part_of_speech: w.part_of_speech,
            synonyms: w.synonyms,
            antonyms: w.antonyms,
            frequency: w.frequency,
            difficulty: w.difficulty,
            derivatives: w.derivatives,
            image_url: w.image_url ?? null,
            order_index: idx,
          }));
          for (let i = 0; i < wordRows.length; i += 100) {
            const { error: wErr } = await supabase.from("words").insert(wordRows.slice(i, i + 100));
            if (wErr) throw wErr;
          }
        }

        await registerClonedVocab(newVocabId, id, activeShareToken);
      } catch (cloneErr) {
        try {
          await supabase.from("vocabularies").delete().eq("id", newVocabId);
        } catch {
          // Ignore rollback cleanup failure
        }
        throw cloneErr;
      }

      toast.success(
        policy.sharePermission === "restricted_copy"
          ? "내 단어장으로 가져왔습니다. (제한적 허용: 수정·다운로드 불가)"
          : "내 단어장으로 가져왔습니다!",
      );
      navigate(`/vocabularies/${newVocabId}`);
    } catch (err) {
      console.error("Failed to copy shared vocabulary:", err);
      toast.error(err instanceof Error ? err.message : "내 단어장으로 가져오는데 실패했습니다.");
    } finally {
      setCopyingToMyVocab(false);
    }
  };

  const vocabFavoriteWords = useMemo(() => {
    const vocabFavIdSet = new Set(vocabFavorites.map((f) => f.id));
    const matchedWords = words.filter(
      (w) => favoriteIds.has(w.id) || vocabFavIdSet.has(w.id),
    );
    const matchedIds = new Set(matchedWords.map((w) => w.id));
    const fallbackWords: Word[] = vocabFavorites
      .filter((f) => !matchedIds.has(f.id))
      .map((f) => ({
        id: f.id,
        word: f.word,
        meaning: f.meaning,
        example: null,
        note: null,
        part_of_speech: null,
        chapter_id: null,
        synonyms: null,
        antonyms: null,
        frequency: null,
        difficulty: null,
        derivatives: null,
      }));
    return [...matchedWords, ...fallbackWords];
  }, [words, favoriteIds, vocabFavorites]);

  const activeChapterIds = useMemo(() => {
    if (showFavoritesOnly) return [];
    if (multiChapterMode) {
      return chapters.filter((ch) => selectedChapters.includes(ch.id)).map((ch) => ch.id);
    }
    return selectedChapter ? [selectedChapter] : [];
  }, [showFavoritesOnly, multiChapterMode, chapters, selectedChapters, selectedChapter]);

  const activeChapterParam = useMemo(
    () => serializeChapterIds(activeChapterIds),
    [activeChapterIds],
  );

  const activeChapterSummary = useMemo(
    () => formatChapterSummary(chapters, activeChapterIds),
    [chapters, activeChapterIds],
  );

  const chapterWordCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of words) {
      if (w.chapter_id) {
        counts.set(w.chapter_id, (counts.get(w.chapter_id) || 0) + 1);
      }
    }
    return counts;
  }, [words]);

  const filteredWords = useMemo(() => {
    if (showFavoritesOnly) return vocabFavoriteWords;
    if (multiChapterMode) {
      return selectedChapters.length > 0 ? filterWordsByChapters(words, selectedChapters) : words;
    }
    return selectedChapter ? words.filter((w) => w.chapter_id === selectedChapter) : words;
  }, [showFavoritesOnly, vocabFavoriteWords, multiChapterMode, selectedChapters, selectedChapter, words]);

  const loadCachedVocabulary = async () => {
    if (!user || !id) return false;
    const cached = await getOfflineVocabularyBundle(user.id, id);
    if (!cached) return false;
    const orphanWords = cached.words.filter((word: any) => !word.chapter_id);
    if (orphanWords.length > 0) {
      let defaultChapter = cached.chapters.find((chapter: any) => chapter.name === "Chapter 1");
      if (!defaultChapter) {
        defaultChapter = { id: crypto.randomUUID(), vocabulary_id: id, name: "Chapter 1", description: null, order_index: cached.chapters.length };
        await mutateVocabularyData(user.id, { table: "chapters", operation: "insert", payload: defaultChapter });
        cached.chapters.push(defaultChapter);
      }
      for (const word of orphanWords) {
        await mutateVocabularyData(user.id, { table: "words", operation: "update", payload: { chapter_id: defaultChapter.id }, match: { id: word.id } });
        word.chapter_id = defaultChapter.id;
      }
    }
    setVocabulary(cached.vocabulary as any);
    setChapters(cached.chapters as any);
    setWords(cached.words as any);
    return true;
  };

  const loadVocabulary = async () => {
    try {
      setLoading(true);
      setIsLinkSharedAccess(false);
      setAccessDeniedReason(null);
      setAccessDeniedMessage("");
      setClonedRestriction(null);
      setSharePermission("standard");

      if (isLocalVocab(id)) {
        const vocab = loadLocalVocabulary(id!);
        if (!vocab) { setVocabulary(null); return; }
        setVocabulary({ id: vocab.id, name: vocab.name, description: vocab.description, language: vocab.language, user_id: vocab.user_id } as any);
        setClonedRestriction(vocab.share_restriction || null);
        setChapters(loadLocalChapters(id!) as any);
        setWords(loadLocalWords(id!) as any);
        return;
      }
      if (user && !navigator.onLine && await loadCachedVocabulary()) {
        if (id) {
          const cachedRestriction = await getVocabRestriction(id).catch(() => null);
          setClonedRestriction(cachedRestriction?.permission || null);
        }
        return;
      }

      const shareToken = searchParams.get("shareToken") || getActiveShareToken(id);
      if (searchParams.get("shareToken") && id) {
        storeActiveShareToken(id, searchParams.get("shareToken")!);
      }

      const { data: vocabData, error: vocabError } = await supabase.from("vocabularies").select("*").eq("id", id).maybeSingle();
      if (vocabError) throw vocabError;
      if (!vocabData) {
        if (shareToken && id) {
          const res = await fetchLinkSharedVocabularyDetailed(id, shareToken);
          if (res.ok) {
            setVocabulary(res.data.vocabulary as unknown as Vocabulary);
            setChapters((res.data.chapters || []) as unknown as Chapter[]);
            setWords((res.data.words || []) as unknown as Word[]);
            setSharePermission(res.data.sharePermission || "standard");
            setIsLinkSharedAccess(true);
            return;
          } else if ("reason" in res && (res.reason === "auth_required" || res.reason === "not_invited")) {
            setAccessDeniedReason(res.reason);
            setAccessDeniedMessage(res.message || "");
            setVocabulary(null);
            return;
          }
        }
        throw new Error("단어장을 찾을 수 없습니다.");
      }

      const { data: chaptersData } = await supabase.from("chapters").select("*").eq("vocabulary_id", id).order("order_index", { ascending: true });
      const { data: wordsData } = await supabase.from("words").select("*").eq("vocabulary_id", id).order("order_index", { ascending: true });
      setVocabulary(vocabData);

      let loadedChapters = chaptersData || [];
      let loadedWords = wordsData || [];

      const ownRestriction = id && vocabData.user_id === user?.id
        ? await getVocabRestriction(id).catch(() => null)
        : null;
      const effectiveRestriction = ownRestriction?.permission || null;
      setClonedRestriction(effectiveRestriction);

      // Auto-assign orphan words to "Chapter 1" if unrestricted owner
      if (vocabData.user_id === user?.id && effectiveRestriction !== "restricted_copy") {
        const orphanWords = loadedWords.filter(w => !w.chapter_id);
        if (orphanWords.length > 0) {
          let defaultChapter = loadedChapters.find(c => c.name === "Chapter 1");
          if (!defaultChapter) {
            const { data: newCh } = await supabase.from("chapters").insert({
              vocabulary_id: id,
              name: "Chapter 1",
              description: null,
              order_index: loadedChapters.length,
            }).select().single();
            if (newCh) {
              defaultChapter = newCh;
              loadedChapters = [...loadedChapters, newCh];
            }
          }
          if (defaultChapter) {
            const orphanIds = orphanWords.map(w => w.id);
            for (let i = 0; i < orphanIds.length; i += 200) {
              await supabase.from("words").update({ chapter_id: defaultChapter!.id } as any).in("id", orphanIds.slice(i, i + 200));
            }
            loadedWords = loadedWords.map(w => w.chapter_id ? w : { ...w, chapter_id: defaultChapter!.id });
          }
        }
      }

      setChapters(loadedChapters);
      setWords(loadedWords);
      if (user) await cacheVocabularyBundle(user.id, vocabData, loadedChapters, loadedWords);

      if (id && (vocabData.user_id === user?.id || isAdmin) && !effectiveRestriction) {
        const status = await getShareLinkStatus(id).catch(() => null);
        setLinkShareStatus(status);
        if (status?.sharePermission) {
          setSharePermission(status.sharePermission);
        }
      } else {
        setLinkShareStatus(null);
        if (id && (vocabData.is_public || shareToken)) {
          const policy = await getSharePolicy(id, shareToken).catch(() => null);
          if (policy?.sharePermission) {
            setSharePermission(policy.sharePermission);
          }
        }
      }
    } catch {
      if (await loadCachedVocabulary()) return;
      toast.error("단어장을 불러오는데 실패했습니다.");
      setVocabulary(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (loading || !vocabulary || !id || isLocalVocab(id)) return;
    const isSharedVocab = Boolean(vocabulary.is_public || activeShareToken || isLinkSharedAccess);
    if (isSharedVocab && !isOwner) {
      recordSharedVocabView(id, activeShareToken).catch(() => {});
    }
  }, [loading, vocabulary?.id, vocabulary?.is_public, id, isOwner, user?.id, activeShareToken, isLinkSharedAccess]);

  useEffect(() => {
    if (loading || !vocabulary || !id || isLocalVocab(id)) return;
    if (!isOwner && !isAdmin) {
      setViewStats(null);
      return;
    }
    const isSharedVocab = Boolean(vocabulary.is_public || linkShareStatus?.enabled || isLinkSharedAccess);
    if (!isSharedVocab) {
      setViewStats(null);
      return;
    }
    getVocabViewStats(id)
      .then(setViewStats)
      .catch(() => setViewStats(null));
  }, [loading, vocabulary?.id, vocabulary?.is_public, id, isOwner, isAdmin, linkShareStatus?.enabled, isLinkSharedAccess]);

  const toggleFavorite = (word: Word) => {
    const added = studyNotes.toggleFavorite({
      id: word.id,
      word: word.word,
      meaning: word.meaning,
      vocabularyId: id || null,
      vocabularyName: vocabulary?.name || null,
    });
    refreshFavorites();
    toast.success(added ? "즐겨찾기에 추가했습니다" : "즐겨찾기에서 해제했습니다");
  };

  const handleDeleteWord = async (wordId: string) => {
    if (isLocalVocab(id)) {
      localStorageService.deleteWord(wordId);
      setWords(loadLocalWords(id!) as any);
    } else {
      if (user) await mutateVocabularyData(user.id, { table: "words", operation: "delete", payload: {}, match: { id: wordId } });
      setWords(prev => prev.filter(w => w.id !== wordId));
      await syncShareLinkIfActive(id);
    }
    setSelectedWordIds(prev => prev.filter(v => v !== wordId));
  };

  const handleSaveWord = async (wordId: string, payload: Partial<Word>) => {
    if (isLocalVocab(id)) {
      localStorageService.updateWord(wordId, payload as any);
      setWords(loadLocalWords(id!) as any);
    } else {
      if (user) await mutateVocabularyData(user.id, { table: "words", operation: "update", payload, match: { id: wordId } });
      await loadVocabulary();
    }
    setEditingWordId(null);
    toast.success("단어가 수정되었습니다");
  };

  const handleMoveCopy = async () => {
    if (selectedWordIds.length === 0) return;
    if (chapterActionMode === "move") {
      if (isLocalVocab(id)) {
        localStorageService.bulkUpdateWords(selectedWordIds, { chapter_id: chapterActionTarget || null } as any);
        setWords(loadLocalWords(id!) as any);
      } else {
        if (user) await Promise.all(selectedWordIds.map(wordId => mutateVocabularyData(user.id, { table: "words", operation: "update", payload: { chapter_id: chapterActionTarget || null }, match: { id: wordId } })));
        await loadVocabulary();
      }
    } else {
      const selected = words.filter(w => selectedWordIds.includes(w.id));
      if (isLocalVocab(id)) {
        localStorageService.saveWords(selected.map((w, idx) => ({
          vocabulary_id: id!,
          chapter_id: chapterActionTarget || null,
          word: w.word,
          meaning: w.meaning,
          example: w.example,
          note: w.note,
          part_of_speech: w.part_of_speech,
          pronunciation: (w as any).pronunciation ?? null,
          synonyms: w.synonyms ?? null,
          antonyms: w.antonyms ?? null,
          frequency: w.frequency ?? null,
          difficulty: w.difficulty ?? null,
          derivatives: w.derivatives ?? null,
          order_index: words.length + idx,
        } as any)));
        setWords(loadLocalWords(id!) as any);
      } else {
        const copies = selected.map((w, index) => ({
          id: crypto.randomUUID(),
          vocabulary_id: id,
          chapter_id: chapterActionTarget || null,
          word: w.word,
          meaning: w.meaning,
          example: w.example,
          note: w.note,
          part_of_speech: w.part_of_speech,
          synonyms: w.synonyms,
          antonyms: w.antonyms,
          frequency: w.frequency,
          difficulty: w.difficulty,
          derivatives: w.derivatives,
          image_url: w.image_url,
          order_index: words.length + index,
        }));
        if (user) {
          for (const copy of copies) {
            await mutateVocabularyData(user.id, { table: "words", operation: "insert", payload: copy });
          }
        }
        await loadVocabulary();
      }
      await syncShareLinkIfActive(id);
    }
    setSelectedWordIds([]);
    setSelectionMode(false);
    setChapterActionOpen(false);
    setChapterActionTarget("");
    toast.success(chapterActionMode === "copy" ? "단어를 복사했습니다" : "단어를 이동했습니다");
  };

  const addChapter = async () => {
    if (!newChapterName.trim()) return;
    if (isLocalVocab(id)) {
      const [created] = localStorageService.saveChapters([{
        vocabulary_id: id!,
        name: newChapterName.trim(),
        description: newChapterDescription.trim() || null,
        order_index: chapters.length,
      }]);
      setChapters([...chapters, created as any]);
      setShowAddChapter(false);
      setNewChapterName("");
      setNewChapterDescription("");
      return;
    }
    if (!user) return;
    const chapter = { id: crypto.randomUUID(), vocabulary_id: id, name: newChapterName.trim(), description: newChapterDescription.trim() || null, order_index: chapters.length };
    await mutateVocabularyData(user.id, { table: "chapters", operation: "insert", payload: chapter });
    setChapters([...chapters, chapter]);
    await syncShareLinkIfActive(id);
    setShowAddChapter(false);
    setNewChapterName("");
    setNewChapterDescription("");
  };

  const renameChapter = async (chapterId: string) => {
    if (!editingChapterName.trim()) return;
    if (isLocalVocab(id)) {
      localStorageService.updateChapter(chapterId, { name: editingChapterName.trim() });
      setChapters(prev => prev.map(c => c.id === chapterId ? { ...c, name: editingChapterName.trim() } : c));
      setEditingChapterId(null);
      setEditingChapterName("");
      toast.success("챕터 이름이 수정되었습니다");
      return;
    }
    if (user) await mutateVocabularyData(user.id, { table: "chapters", operation: "update", payload: { name: editingChapterName.trim() }, match: { id: chapterId } });
    setChapters(prev => prev.map(c => c.id === chapterId ? { ...c, name: editingChapterName.trim() } : c));
    await syncShareLinkIfActive(id);
    setEditingChapterId(null);
    setEditingChapterName("");
    toast.success("챕터 이름이 수정되었습니다");
  };

  const deleteChapter = async (chapterId: string) => {
    if (isLocalVocab(id)) {
      localStorageService.deleteChapter(chapterId);
      if (selectedChapter === chapterId) setSelectedChapter(null);
      setSelectedChapters(prev => prev.filter(cid => cid !== chapterId));
      await loadVocabulary();
      toast.success("챕터가 삭제되었습니다");
      return;
    }
    // Move words to null chapter before deleting
    if (user) {
      await mutateVocabularyData(user.id, { table: "words", operation: "update", payload: { chapter_id: null }, match: { chapter_id: chapterId } });
      await mutateVocabularyData(user.id, { table: "chapters", operation: "delete", payload: {}, match: { id: chapterId } });
    }
    if (selectedChapter === chapterId) setSelectedChapter(null);
    setSelectedChapters(prev => prev.filter(cid => cid !== chapterId));
    await loadVocabulary();
    await syncShareLinkIfActive(id);
    toast.success("챕터가 삭제되었습니다");
  };

  const speak = (text: string) => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      window.speechSynthesis.speak(utterance);
    }
  };

  const toggleSelectionMode = () => {
    if (selectionMode) {
      setSelectionMode(false);
      setSelectedWordIds([]);
    } else {
      setSelectionMode(true);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="text-center">로딩 중...</div></div>;
  if (!vocabulary && accessDeniedReason === "auth_required") {
    const returnUrl = `/vocabularies/${id || ""}${activeShareToken ? `?shareToken=${encodeURIComponent(activeShareToken)}` : ""}`;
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
                {accessDeniedMessage || "이 단어장은 이메일로 초대된 사용자만 접근할 수 있습니다."}
              </p>
            </div>
            <Button
              className="w-full"
              onClick={() => navigate(`/auth?redirect=${encodeURIComponent(returnUrl)}`)}
            >
              <LogIn className="w-4 h-4 mr-2" />
              로그인하고 계속하기
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  if (!vocabulary && accessDeniedReason === "not_invited") {
    const returnUrl = `/vocabularies/${id || ""}${activeShareToken ? `?shareToken=${encodeURIComponent(activeShareToken)}` : ""}`;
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
                  : accessDeniedMessage || "초대된 이메일 계정이 아닙니다."}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={async () => {
                  await supabase.auth.signOut();
                  navigate(`/auth?redirect=${encodeURIComponent(returnUrl)}`);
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
  if (!vocabulary) return <div className="min-h-screen flex items-center justify-center"><div className="text-center"><p>단어장을 찾을 수 없습니다.</p></div></div>;

  return (
    <div className="min-h-screen bg-background pb-6">
      <Header
        title={vocabulary.name}
        showBack={!isSharedView}
        onBack={() => navigate("/vocabularies")}
        action={canEdit ? <Button variant="ghost" size="icon" onClick={() => navigate(`/vocabularies/${id}/edit`)}><Edit className="w-5 h-5" /></Button> : undefined}
      />
      <div className="max-w-screen-xl mx-auto px-4 py-6">
        {isRestrictedCopy && (
          <Card className="mb-4 border-amber-500/40 bg-amber-500/5">
            <CardContent className="p-3.5 flex items-center gap-2.5 text-xs sm:text-sm text-amber-700 dark:text-amber-300">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                <strong>제한적 허용 단계</strong>로 가져온 단어장입니다. 학습·퀴즈는 가능하지만 수정, 엑셀 다운로드, 프린트는 할 수 없습니다.
              </span>
            </CardContent>
          </Card>
        )}

        {isViewingOtherShared && (
          <Card className="mb-4 border-primary/25 bg-primary/5">
            <CardContent className="p-3.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                <span>
                  {sharePermission === "standard" && (
                    <><strong>일반 단계</strong> · 공유 단어장에서만 보기·학습·퀴즈가 가능합니다.</>
                  )}
                  {sharePermission === "restricted_copy" && (
                    <><strong>제한적 허용 단계</strong> · 내 단어장으로 옮길 수 있지만 수정·다운로드는 제한됩니다.</>
                  )}
                  {sharePermission === "full" && (
                    <><strong>완전 허용 단계</strong> · 내 단어장으로 옮겨서 수정·엑셀 다운로드·프린트까지 모두 가능합니다.</>
                  )}
                </span>
              </div>
              {canCopyToMyVocab && (
                <Button size="sm" onClick={handleCopyToMyVocabulary} disabled={copyingToMyVocab}>
                  <FolderPlus className="w-4 h-4 mr-1.5" />
                  {copyingToMyVocab ? "옮기는 중..." : "내 단어장으로 옮기기"}
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {vocabulary.description && <Card className="mb-6"><CardContent className="p-4"><p className="text-muted-foreground">{vocabulary.description}</p></CardContent></Card>}
        <div className="flex gap-3 mb-4">
          <Button
            variant={!selectedChapter && !multiChapterMode && !showFavoritesOnly ? "default" : "outline"}
            className="flex-1"
            onClick={() => {
              setSelectedChapter(null);
              setMultiChapterMode(false);
              setSelectedChapters([]);
              setShowFavoritesOnly(false);
            }}
          >
            <FileText className="w-4 h-4 mr-2" />All List
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            disabled={showFavoritesOnly ? vocabFavoriteWords.length === 0 : Boolean(activeChapterParam) && filteredWords.length === 0}
            onClick={() => {
              if (showFavoritesOnly) {
                navigate(`/quiz/${id}?favoritesOnly=true`);
              } else if (activeChapterParam) {
                navigate(`/quiz/${id}?chapter=${activeChapterParam}`);
              } else {
                navigate(`/quiz/${id}`);
              }
            }}
          >
            <Brain className="w-4 h-4 mr-2" />
            {showFavoritesOnly
              ? "즐겨찾기 Quiz"
              : activeChapterIds.length > 1
                ? `선택 퀴즈 (${activeChapterIds.length})`
                : activeChapterIds.length === 1
                  ? "챕터 퀴즈"
                  : "All Quiz"}
          </Button>
          <Button
            className="flex-1 bg-primary"
            disabled={showFavoritesOnly ? vocabFavoriteWords.length === 0 : Boolean(activeChapterParam) && filteredWords.length === 0}
            onClick={() => {
              if (showFavoritesOnly) {
                navigate(`/study/${id}?favoritesOnly=true`);
              } else if (activeChapterParam) {
                navigate(`/study/${id}?chapter=${activeChapterParam}`);
              } else {
                navigate(`/study/${id}`);
              }
            }}
          >
            <Play className="w-4 h-4 mr-2" />
            {showFavoritesOnly
              ? "즐겨찾기 Play"
              : activeChapterIds.length > 1
                ? `선택 Play (${activeChapterIds.length})`
                : activeChapterIds.length === 1
                  ? "챕터 Play"
                  : "All Play"}
          </Button>
        </div>

        {/* Favorites & chapter filter tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2 items-center">
          <Button
            size="sm"
            variant={showFavoritesOnly ? "default" : "outline"}
            onClick={() => {
              setSelectedChapter(null);
              setMultiChapterMode(false);
              setSelectedChapters([]);
              setShowFavoritesOnly((prev) => !prev);
            }}
            className="whitespace-nowrap shrink-0"
          >
            <Star className={`w-3.5 h-3.5 mr-1.5 ${showFavoritesOnly ? "fill-current" : vocabFavoriteWords.length > 0 ? "fill-yellow-500 text-yellow-500" : ""}`} />
            즐겨찾기 ({vocabFavoriteWords.length})
          </Button>
          {chapters.length > 1 && (
            <Button
              size="sm"
              variant={multiChapterMode && !showFavoritesOnly ? "secondary" : "outline"}
              onClick={() => {
                setShowFavoritesOnly(false);
                if (multiChapterMode) {
                  setMultiChapterMode(false);
                  if (selectedChapters.length === 1) {
                    setSelectedChapter(selectedChapters[0]);
                  } else {
                    setSelectedChapter(null);
                  }
                  setSelectedChapters([]);
                } else {
                  setMultiChapterMode(true);
                  setSelectedChapters(selectedChapter ? [selectedChapter] : []);
                  setSelectedChapter(null);
                }
              }}
              className="whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5 mr-1.5" />
              {multiChapterMode ? "단일 선택" : "여러 챕터 선택"}
            </Button>
          )}
          {chapters.map(ch => {
            const count = chapterWordCounts.get(ch.id) || 0;
            const isSelectedSingle = !showFavoritesOnly && !multiChapterMode && selectedChapter === ch.id;
            const isSelectedMulti = !showFavoritesOnly && multiChapterMode && selectedChapters.includes(ch.id);
            return (
              <div key={ch.id} className="flex items-center gap-1 shrink-0">
                {editingChapterId === ch.id ? (
                  <div className="flex items-center gap-1">
                    <Input
                      value={editingChapterName}
                      onChange={e => setEditingChapterName(e.target.value)}
                      className="h-8 w-32 text-sm"
                      onKeyDown={e => { if (e.key === "Enter") renameChapter(ch.id); if (e.key === "Escape") setEditingChapterId(null); }}
                      autoFocus
                    />
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => renameChapter(ch.id)}>
                      <CheckSquare className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingChapterId(null)}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center">
                    <Button
                      size="sm"
                      variant={isSelectedSingle || isSelectedMulti ? "default" : "outline"}
                      onClick={() => {
                        setShowFavoritesOnly(false);
                        if (multiChapterMode) {
                          setSelectedChapters((prev) =>
                            prev.includes(ch.id) ? prev.filter((cid) => cid !== ch.id) : [...prev, ch.id],
                          );
                        } else {
                          setSelectedChapter((prev) => (prev === ch.id ? null : ch.id));
                        }
                      }}
                      className="whitespace-nowrap"
                    >
                      {multiChapterMode && isSelectedMulti && <CheckSquare className="w-3.5 h-3.5 mr-1.5" />}
                      {ch.name} ({count})
                    </Button>
                    {canEdit && isSelectedSingle && (
                      <div className="flex ml-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingChapterId(ch.id); setEditingChapterName(ch.name); }}>
                          <Pencil className="w-3 h-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => { if (confirm("이 챕터를 삭제하시겠습니까?")) deleteChapter(ch.id); }}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!showFavoritesOnly && !multiChapterMode && selectedChapter && (
          <div className="flex flex-wrap gap-2 mb-4 p-3 rounded-lg border border-primary/30 bg-primary/5 items-center justify-between">
            <span className="text-sm font-medium">
              {activeChapterSummary || "선택된 챕터"} ({filteredWords.length}개 단어)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={filteredWords.length === 0}
                onClick={() => navigate(`/study/${id}?chapter=${selectedChapter}`)}
              >
                <Play className="w-3.5 h-3.5 mr-1" />이 챕터 학습
              </Button>
              <Button
                size="sm"
                disabled={filteredWords.length === 0}
                onClick={() => navigate(`/quiz/${id}?chapter=${selectedChapter}`)}
              >
                <Brain className="w-3.5 h-3.5 mr-1" />이 챕터 퀴즈
              </Button>
            </div>
          </div>
        )}

        {!showFavoritesOnly && multiChapterMode && (
          <div className="flex flex-wrap gap-2 mb-4 p-3 rounded-lg border border-primary/30 bg-primary/5 items-center justify-between">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">
                {activeChapterIds.length > 0
                  ? `${activeChapterSummary} (${activeChapterIds.length}개 챕터 · ${filteredWords.length}개 단어)`
                  : "묶어서 학습/퀴즈 볼 챕터를 선택하세요"}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedChapters(chapters.map((c) => c.id))}
                >
                  전체 선택
                </Button>
                {selectedChapters.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => setSelectedChapters([])}
                  >
                    선택 해제
                  </Button>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!activeChapterParam || filteredWords.length === 0}
                onClick={() => activeChapterParam && navigate(`/study/${id}?chapter=${activeChapterParam}`)}
              >
                <Play className="w-3.5 h-3.5 mr-1" />선택 챕터 학습
              </Button>
              <Button
                size="sm"
                disabled={!activeChapterParam || filteredWords.length === 0}
                onClick={() => activeChapterParam && navigate(`/quiz/${id}?chapter=${activeChapterParam}`)}
              >
                <Brain className="w-3.5 h-3.5 mr-1" />선택 챕터 퀴즈
              </Button>
            </div>
          </div>
        )}

        {showFavoritesOnly && vocabFavoriteWords.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4 p-3 rounded-lg border border-yellow-500/30 bg-yellow-500/5 items-center justify-between">
            <span className="text-sm font-medium">
              이 단어장의 즐겨찾기 단어 {vocabFavoriteWords.length}개
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => navigate(`/study/${id}?favoritesOnly=true`)}>
                <Play className="w-3.5 h-3.5 mr-1" />즐겨찾기만 학습
              </Button>
              <Button size="sm" onClick={() => navigate(`/quiz/${id}?favoritesOnly=true`)}>
                <Brain className="w-3.5 h-3.5 mr-1" />즐겨찾기만 퀴즈
              </Button>
            </div>
          </div>
        )}

        {/* Print, app install & share buttons */}
        <div className="flex gap-2 mb-4 flex-wrap">
          <InstallAppButton compact />
          {canPrint && (
            <Button variant="outline" size="sm" onClick={() => setPrintOpen(true)}>
              <Printer className="w-4 h-4 mr-1" />단어 리스트 프린트
            </Button>
          )}
          {vocabulary.is_public && !isRestrictedCopy && (
            <Button variant="outline" size="sm" onClick={copyShareLink}>
              <Link2 className="w-4 h-4 mr-1" />공유 링크 복사
            </Button>
          )}
          {!vocabulary.is_public && canManageSharing && linkShareStatus?.enabled && linkShareStatus.token && (
            <Button variant="outline" size="sm" onClick={() => copyPrivateShareLink(linkShareStatus.token!)}>
              <Link2 className="w-4 h-4 mr-1" />비공개 공유 링크 복사
            </Button>
          )}
          {canManageSharing && (
            <Button variant="outline" size="sm" onClick={openShareSettingsDialog}>
              <Settings2 className="w-4 h-4 mr-1" />
              공유 설정
              {(vocabulary.is_public || linkShareStatus?.enabled) && (
                <span className="ml-1 text-xs text-muted-foreground">
                  ({!vocabulary.is_public && linkShareStatus?.accessScope === "invited" ? "초대됨 · " : ""}
                  {sharePermission === "standard"
                    ? "일반"
                    : sharePermission === "restricted_copy"
                      ? "제한적 허용"
                      : "완전 허용"})
                </span>
              )}
            </Button>
          )}
        </div>

        {/* Shared vocabulary view analytics (Owner & Admin only) */}
        {!isLocalVocab(id) && (isOwner || isAdmin) && viewStats && (vocabulary.is_public || linkShareStatus?.enabled || isLinkSharedAccess) && (
          <Card className="mb-4 border-primary/25 bg-primary/5">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-sm">공유 단어장 조회수</span>
                  <span className="text-base font-bold text-primary">
                    {typeof viewStats?.viewCount === "number" ? viewStats.viewCount : 0}회
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  같은 계정·기기 기준 1회 집계 (본인 제외)
                </span>
              </div>

              {viewStats.showVisitorDetails ? (
                <div className="space-y-2 pt-2 border-t border-border/60">
                  <p className="text-xs font-medium text-muted-foreground">
                    방문자 상세 기록 (조회수 10 미만일 때 표시 · 한국 시간 기준)
                  </p>
                  {viewStats.visitors.length === 0 ? (
                    <p className="text-xs text-muted-foreground">아직 다른 사용자의 방문 기록이 없습니다.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {viewStats.visitors.map((visitor, idx) => (
                        <div
                          key={`${visitor.firstViewedAt}-${idx}`}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 rounded-md bg-background/80 px-3 py-2 text-xs border border-border/50"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <User className="w-3.5 h-3.5 text-muted-foreground" />
                              {visitor.displayName}
                            </span>
                            {visitor.email && (!visitor.isNameHidden || isAdmin) && (
                              <span className="text-muted-foreground">({visitor.email})</span>
                            )}
                            {visitor.isNameHidden && isAdmin && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                이름 비공개(관리자 열람)
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-muted-foreground flex-wrap">
                            <span className="inline-flex items-center gap-1">
                              <Monitor className="w-3.5 h-3.5" />
                              {visitor.deviceName}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {formatKstTimestamp(visitor.firstViewedAt)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground pt-1 border-t border-border/60">
                  조회수가 10회 이상이므로 방문자 상세 기록은 표시되지 않습니다.
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Owner actions */}
        {canEdit && (
          <div className="flex gap-2 mb-4 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => setShowAddChapter(true)}>
              <Plus className="w-4 h-4 mr-1" />챕터 추가
            </Button>
            <Button variant="outline" size="sm" onClick={toggleSelectionMode}>
              <CheckSquare className="w-4 h-4 mr-1" />{selectionMode ? "선택 취소" : "단어 선택"}
            </Button>
            {selectionMode && selectedWordIds.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => setChapterActionOpen(true)}>
                <ArrowRightLeft className="w-4 h-4 mr-1" />복사/이동 ({selectedWordIds.length})
              </Button>
            )}
          </div>
        )}

        {/* Word list */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-muted-foreground">
              {showFavoritesOnly
                ? "즐겨찾기 단어"
                : activeChapterSummary || "전체 단어"} ({filteredWords.length})
            </h3>
            {canEdit && !showFavoritesOnly && <Button size="sm" variant="outline" onClick={() => setShowAddWord(true)}><Plus className="w-4 h-4 mr-1" />추가</Button>}
          </div>

          {selectionMode && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Checkbox
                checked={selectedWordIds.length > 0 && selectedWordIds.length === filteredWords.length}
                onCheckedChange={(checked) => setSelectedWordIds(checked ? filteredWords.map(w => w.id) : [])}
              />
              <span>현재 목록 전체 선택</span>
            </div>
          )}

          {showFavoritesOnly && filteredWords.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center space-y-3">
                <Star className="w-10 h-10 mx-auto text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  이 단어장에서 즐겨찾기한 단어가 아직 없습니다.
                  <br />
                  단어 옆의 별(☆) 아이콘을 누르거나 퀴즈 후 오답을 저장하면 이곳에서 따로 볼 수 있습니다.
                </p>
                <Button variant="outline" size="sm" onClick={() => setShowFavoritesOnly(false)}>
                  전체 단어 보기
                </Button>
              </CardContent>
            </Card>
          )}

          {filteredWords.map((word) => (
            <motion.div
              key={word.id}
              ref={(el) => { wordRefs.current[word.id] = el as HTMLDivElement | null; }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card className={highlightWordId === word.id ? "ring-2 ring-primary bg-primary/5 shadow-lg transition-shadow" : "transition-shadow"}>
                <CardContent className="p-4">
                  {editingWordId === word.id ? (
                    <WordManager word={word} vocabularyId={id || ""} onDelete={() => handleDeleteWord(word.id)} onUpdate={async () => { await loadVocabulary(); await syncShareLinkIfActive(id); setEditingWordId(null); }} />
                  ) : (
                    <div className="flex items-start gap-3">
                      {selectionMode && (
                        <Checkbox
                          checked={selectedWordIds.includes(word.id)}
                          onCheckedChange={(checked) => setSelectedWordIds(prev => checked ? [...prev, word.id] : prev.filter(v => v !== word.id))}
                        />
                      )}
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3
                            className="font-semibold text-lg cursor-pointer hover:text-primary transition-colors"
                            onClick={() => { setFlashcardWord(word); setFlashcardFlipped(false); }}
                            title="클릭하면 플래시카드 보기"
                          >
                            {word.word}
                          </h3>
                          <button type="button" onClick={() => speak(word.word)} className="text-muted-foreground hover:text-primary"><Volume2 className="w-4 h-4" /></button>
                          <button type="button" onClick={() => toggleFavorite(word)} className={favoriteIds.has(word.id) ? "text-yellow-500" : "text-muted-foreground hover:text-yellow-500"}>
                            <Star className={`w-4 h-4 ${favoriteIds.has(word.id) ? "fill-yellow-500" : ""}`} />
                          </button>
                        </div>
                        <p className="text-muted-foreground mt-1">{word.meaning}</p>
                      </div>
                      {canEdit && !selectionMode && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => setEditingWordId(word.id)}><Edit className="w-3.5 h-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDeleteWord(word.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Add word dialog */}
      <Dialog open={showAddWord} onOpenChange={setShowAddWord}>
        <DialogContent>
          <DialogHeader><DialogTitle>단어 추가</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input value={newWord} onChange={e => setNewWord(e.target.value)} placeholder="단어" />
            <Input value={newMeaning} onChange={e => setNewMeaning(e.target.value)} placeholder="뜻" />
            <Button onClick={async () => {
              if (!newWord.trim() || !newMeaning.trim()) return;
              const targetChapter =
                selectedChapter ||
                (multiChapterMode && selectedChapters.length === 1 ? selectedChapters[0] : null) ||
                (chapters.length > 0 ? chapters[0].id : null);
              if (isLocalVocab(id)) {
                localStorageService.saveWords([{ vocabulary_id: id!, chapter_id: targetChapter, word: newWord.trim(), meaning: newMeaning.trim(), example: "", note: "", part_of_speech: "", order_index: words.length } as any]);
                setWords(loadLocalWords(id!) as any);
              } else {
                if (user) await mutateVocabularyData(user.id, { table: "words", operation: "insert", payload: { id: crypto.randomUUID(), vocabulary_id: id, chapter_id: targetChapter, word: newWord.trim(), meaning: newMeaning.trim(), order_index: words.length } });
                await loadVocabulary();
                await syncShareLinkIfActive(id);
              }
              setShowAddWord(false); setNewWord(""); setNewMeaning("");
            }} className="w-full">추가</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add chapter dialog */}
      <Dialog open={showAddChapter} onOpenChange={setShowAddChapter}>
        <DialogContent>
          <DialogHeader><DialogTitle>챕터 추가</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input value={newChapterName} onChange={e => setNewChapterName(e.target.value)} placeholder="챕터 이름" />
            <Input value={newChapterDescription} onChange={e => setNewChapterDescription(e.target.value)} placeholder="설명" />
            <Button onClick={addChapter} className="w-full">추가</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Move/Copy dialog */}
      <Dialog open={chapterActionOpen} onOpenChange={setChapterActionOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>단어 복사/이동</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button variant={chapterActionMode === "copy" ? "default" : "outline"} onClick={() => setChapterActionMode("copy")} className="flex-1">복사</Button>
              <Button variant={chapterActionMode === "move" ? "default" : "outline"} onClick={() => setChapterActionMode("move")} className="flex-1">이동</Button>
            </div>
            <div className="grid gap-2 max-h-64 overflow-auto">
              {chapters.map(ch => (
                <Button key={ch.id} variant={chapterActionTarget === ch.id ? "default" : "outline"} onClick={() => setChapterActionTarget(ch.id)}>{ch.name}</Button>
              ))}
            </div>
            <Button className="w-full" onClick={handleMoveCopy} disabled={!chapterActionTarget}>적용</Button>
          </div>
        </DialogContent>
      </Dialog>

      <PrintWordList
        open={printOpen && canPrint}
        onOpenChange={setPrintOpen}
        words={filteredWords as any}
        title={
          vocabulary.name +
          (showFavoritesOnly
            ? " - 즐겨찾기"
            : activeChapterSummary
              ? " - " + activeChapterSummary
              : "")
        }
      />

      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>단어장 공유 설정</DialogTitle>
            <DialogDescription>
              {vocabulary.is_public
                ? "공개 단어장을 보는 사용자의 허용 단계를 설정하세요."
                : "Google Docs처럼 비공개 링크의 접근 대상과 허용 단계를 설정하세요."}
            </DialogDescription>
          </DialogHeader>
          <ShareSettingsCard
            isPublic={Boolean(vocabulary.is_public)}
            linkShareEnabled={draftLinkEnabled}
            onLinkShareEnabledChange={(checked) => {
              shareDraftDirtyRef.current = true;
              setDraftLinkEnabled(checked);
            }}
            shareLinkToken={linkShareStatus?.token || null}
            accessScope={draftAccessScope}
            onAccessScopeChange={(scope) => {
              shareDraftDirtyRef.current = true;
              setDraftAccessScope(scope);
            }}
            invitedEmails={draftInvitedEmails}
            onInvitedEmailsChange={(emails) => {
              shareDraftDirtyRef.current = true;
              setDraftInvitedEmails(emails);
            }}
            sharePermission={draftSharePermission}
            onSharePermissionChange={(perm) => {
              shareDraftDirtyRef.current = true;
              setDraftSharePermission(perm);
            }}
            onRegenerateLink={handleRegenerateShareToken}
            regenerating={regeneratingLink}
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShareDialogOpen(false)}>
              취소
            </Button>
            <Button onClick={handleSaveShareSettings} disabled={savingShareSettings}>
              {savingShareSettings ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!dictionaryWord} onOpenChange={() => setDictionaryWord(null)}>
        <DialogContent><DialogHeader><DialogTitle>{dictionaryWord}</DialogTitle></DialogHeader></DialogContent>
      </Dialog>

      {/* Flashcard popup */}
      <Dialog open={!!flashcardWord} onOpenChange={() => { setFlashcardWord(null); setFlashcardFlipped(false); }}>
        <DialogContent className="max-w-md p-0 overflow-hidden bg-transparent border-0 shadow-none">
          {flashcardWord && (
            <motion.div
              className="w-full"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
            >
              <Card
                className="p-8 bg-gradient-to-br from-primary/5 to-secondary/5 shadow-xl cursor-pointer select-none relative overflow-hidden"
                style={{ minHeight: '320px' }}
                onClick={() => setFlashcardFlipped(prev => !prev)}
              >
                <div className="mb-4 flex justify-between items-center text-xs text-muted-foreground">
                  <span>{flashcardFlipped ? "뒷면" : "앞면"} · 클릭/공간 로 뒤집기</span>
                  <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); speak(flashcardWord.word); }} className="text-primary">
                    <Volume2 className="w-5 h-5" />
                  </Button>
                </div>

                {flashcardFlipped ? (
                  <div className="space-y-4 text-center">
                    <h2 className="text-2xl font-bold text-primary">{flashcardWord.meaning}</h2>
                    {flashcardWord.example && (
                      <p className="text-sm text-muted-foreground italic">{flashcardWord.example}</p>
                    )}
                    {flashcardWord.synonyms && (
                      <div className="text-sm"><span className="font-medium">동의어:</span> {flashcardWord.synonyms}</div>
                    )}
                    {flashcardWord.antonyms && (
                      <div className="text-sm"><span className="font-medium">반의어:</span> {flashcardWord.antonyms}</div>
                    )}
                    {Array.isArray(flashcardWord.derivatives) && flashcardWord.derivatives.length > 0 && (
                      <div className="text-sm">
                        <span className="font-medium">파생어:</span>{" "}
                        {flashcardWord.derivatives.map((d: any) => `${d.word}: ${d.meaning}`).join(", ")}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-2">
                    <h1 className="text-4xl font-bold">{flashcardWord.word}</h1>
                    {flashcardWord.part_of_speech && (
                      <span className="text-sm text-muted-foreground">{flashcardWord.part_of_speech}</span>
                    )}
                  </div>
                )}

                <div className="absolute bottom-4 left-0 right-0 flex justify-center">
                  <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setFlashcardFlipped(prev => !prev); }}>
                    <RotateCw className="w-4 h-4 mr-1" />뒤집기
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VocabularyDetail;
