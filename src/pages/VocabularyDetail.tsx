import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Edit, FileText, Brain, Play, Volume2, Star, Plus, Trash2, ArrowRightLeft, CheckSquare, X, Pencil, Printer, RotateCw, Link2, Eye, RefreshCw, Unlink, Monitor, Clock, User } from "lucide-react";
import { PrintWordList } from "@/components/PrintWordList";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isLocalVocab, loadLocalWords, loadLocalVocabulary } from "@/utils/localVocabHelper";
import { localStorageService } from "@/services/localStorageService";
import { studyNotes, STUDY_FAVORITES_CHANGED_EVENT, type FavoriteWord } from "@/lib/studyNotes";
import { WordManager } from "@/components/WordManager";
import { InstallAppButton } from "@/components/InstallAppButton";
import { cacheVocabularyBundle, getOfflineVocabularyBundle, mutateVocabularyData } from "@/services/offlineVocabularyService";
import {
  fetchLinkSharedVocabulary,
  formatKstTimestamp,
  getActiveShareToken,
  getShareLinkStatus,
  getVocabViewStats,
  recordSharedVocabView,
  storeActiveShareToken,
  syncShareLinkIfActive,
  upsertShareLink,
  type ShareLinkStatus,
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
  const [linkShareLoading, setLinkShareLoading] = useState(false);
  const [viewStats, setViewStats] = useState<VocabViewStats | null>(null);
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
      setShowFavoritesOnly(true);
    }
  }, [searchParams]);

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
  const activeShareToken = searchParams.get("shareToken") || getActiveShareToken(id);
  const isSharedView = !user && (sessionStorage.getItem("share_mode_vocab") === id || Boolean(activeShareToken));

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

  const handleTogglePrivateLinkShare = async (enabled: boolean, regenerate = false) => {
    if (!id) return;
    setLinkShareLoading(true);
    try {
      const next = await upsertShareLink(id, enabled, regenerate);
      setLinkShareStatus(next);
      if (enabled && next.token) {
        await copyPrivateShareLink(next.token);
      } else if (!enabled) {
        toast.success("링크 공유를 해제했습니다");
      }
    } catch {
      toast.error("링크 공유 설정에 실패했습니다.");
    } finally {
      setLinkShareLoading(false);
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

  const filteredWords = useMemo(() => {
    if (showFavoritesOnly) return vocabFavoriteWords;
    return selectedChapter ? words.filter(w => w.chapter_id === selectedChapter) : words;
  }, [showFavoritesOnly, vocabFavoriteWords, selectedChapter, words]);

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
      if (isLocalVocab(id)) {
        const vocab = loadLocalVocabulary(id!);
        if (!vocab) { setVocabulary(null); return; }
        setVocabulary({ id: vocab.id, name: vocab.name, description: vocab.description, language: vocab.language, user_id: vocab.user_id } as any);
        setChapters([]);
        setWords(loadLocalWords(id!) as any);
        return;
      }
      if (user && !navigator.onLine && await loadCachedVocabulary()) return;

      const shareToken = searchParams.get("shareToken") || getActiveShareToken(id);
      if (searchParams.get("shareToken") && id) {
        storeActiveShareToken(id, searchParams.get("shareToken")!);
      }

      const { data: vocabData, error: vocabError } = await supabase.from("vocabularies").select("*").eq("id", id).maybeSingle();
      if (vocabError) throw vocabError;
      if (!vocabData) {
        if (shareToken && id) {
          const bundle = await fetchLinkSharedVocabulary(id, shareToken).catch(() => null);
          if (bundle?.vocabulary) {
            setVocabulary(bundle.vocabulary as Vocabulary);
            setChapters((bundle.chapters || []) as Chapter[]);
            setWords((bundle.words || []) as Word[]);
            setIsLinkSharedAccess(true);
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

      // Auto-assign orphan words to "Chapter 1" if owner
      if (vocabData.user_id === user?.id) {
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

      if ((vocabData.user_id === user?.id || isAdmin) && !vocabData.is_public && id) {
        const status = await getShareLinkStatus(id).catch(() => null);
        setLinkShareStatus(status);
      } else {
        setLinkShareStatus(null);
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
        localStorageService.saveWords(selected.map(w => ({
          vocabulary_id: id!,
          chapter_id: chapterActionTarget || null,
          word: w.word,
          meaning: w.meaning,
          example: w.example,
          note: w.note,
          part_of_speech: w.part_of_speech,
          order_index: words.length,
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
    if (isLocalVocab(id)) return;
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
    if (isLocalVocab(id)) return;
    if (user) await mutateVocabularyData(user.id, { table: "chapters", operation: "update", payload: { name: editingChapterName.trim() }, match: { id: chapterId } });
    setChapters(prev => prev.map(c => c.id === chapterId ? { ...c, name: editingChapterName.trim() } : c));
    await syncShareLinkIfActive(id);
    setEditingChapterId(null);
    setEditingChapterName("");
    toast.success("챕터 이름이 수정되었습니다");
  };

  const deleteChapter = async (chapterId: string) => {
    if (isLocalVocab(id)) return;
    // Move words to null chapter before deleting
    if (user) {
      await mutateVocabularyData(user.id, { table: "words", operation: "update", payload: { chapter_id: null }, match: { chapter_id: chapterId } });
      await mutateVocabularyData(user.id, { table: "chapters", operation: "delete", payload: {}, match: { id: chapterId } });
    }
    if (selectedChapter === chapterId) setSelectedChapter(null);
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
  if (!vocabulary) return <div className="min-h-screen flex items-center justify-center"><div className="text-center"><p>단어장을 찾을 수 없습니다.</p></div></div>;

  return (
    <div className="min-h-screen bg-background pb-6">
      <Header title={vocabulary.name} showBack={!isSharedView} onBack={() => navigate("/vocabularies")} action={isOwner ? <Button variant="ghost" size="icon" onClick={() => navigate(`/vocabularies/${id}/edit`)}><Edit className="w-5 h-5" /></Button> : undefined} />
      <div className="max-w-screen-xl mx-auto px-4 py-6">
        {vocabulary.description && <Card className="mb-6"><CardContent className="p-4"><p className="text-muted-foreground">{vocabulary.description}</p></CardContent></Card>}
        <div className="flex gap-3 mb-4">
          <Button
            variant={!selectedChapter && !showFavoritesOnly ? "default" : "outline"}
            className="flex-1"
            onClick={() => {
              setSelectedChapter(null);
              setShowFavoritesOnly(false);
            }}
          >
            <FileText className="w-4 h-4 mr-2" />All List
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => navigate(`/quiz/${id}`)}><Brain className="w-4 h-4 mr-2" />All Quiz</Button>
          <Button className="flex-1 bg-primary" onClick={() => navigate(`/study/${id}`)}><Play className="w-4 h-4 mr-2" />All Play</Button>
        </div>

        {/* Favorites & chapter filter tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2 items-center">
          <Button
            size="sm"
            variant={showFavoritesOnly ? "default" : "outline"}
            onClick={() => {
              setSelectedChapter(null);
              setShowFavoritesOnly((prev) => !prev);
            }}
            className="whitespace-nowrap shrink-0"
          >
            <Star className={`w-3.5 h-3.5 mr-1.5 ${showFavoritesOnly ? "fill-current" : vocabFavoriteWords.length > 0 ? "fill-yellow-500 text-yellow-500" : ""}`} />
            즐겨찾기 ({vocabFavoriteWords.length})
          </Button>
          {chapters.map(ch => (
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
                    variant={!showFavoritesOnly && selectedChapter === ch.id ? "default" : "outline"}
                    onClick={() => {
                      setShowFavoritesOnly(false);
                      setSelectedChapter(ch.id);
                    }}
                    className="whitespace-nowrap"
                  >
                    {ch.name}
                  </Button>
                  {isOwner && !showFavoritesOnly && selectedChapter === ch.id && (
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
          ))}
        </div>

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

        {/* Print, app install & share buttons - available to all viewers */}
        <div className="flex gap-2 mb-4 flex-wrap">
          <InstallAppButton compact />
          <Button variant="outline" size="sm" onClick={() => setPrintOpen(true)}>
            <Printer className="w-4 h-4 mr-1" />단어 리스트 프린트
          </Button>
          {vocabulary.is_public && (
            <Button variant="outline" size="sm" onClick={copyShareLink}>
              <Link2 className="w-4 h-4 mr-1" />공유 링크 복사
            </Button>
          )}
          {!vocabulary.is_public && isOwner && !isLocalVocab(id) && (
            linkShareStatus?.enabled && linkShareStatus.token ? (
              <>
                <Button variant="outline" size="sm" onClick={() => copyPrivateShareLink(linkShareStatus.token!)}>
                  <Link2 className="w-4 h-4 mr-1" />비공개 공유 링크 복사
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={linkShareLoading}
                  onClick={() => handleTogglePrivateLinkShare(true, true)}
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1" />링크 재발급
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={linkShareLoading}
                  onClick={() => handleTogglePrivateLinkShare(false)}
                >
                  <Unlink className="w-3.5 h-3.5 mr-1" />링크 공유 끄기
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled={linkShareLoading}
                onClick={() => handleTogglePrivateLinkShare(true)}
              >
                <Link2 className="w-4 h-4 mr-1" />링크로만 공유
              </Button>
            )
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
                  <span className="text-base font-bold text-primary">{viewStats.viewCount}회</span>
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
        {isOwner && (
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
                : selectedChapter
                  ? chapters.find(c => c.id === selectedChapter)?.name || "챕터 단어"
                  : "전체 단어"} ({filteredWords.length})
            </h3>
            {isOwner && !showFavoritesOnly && <Button size="sm" variant="outline" onClick={() => setShowAddWord(true)}><Plus className="w-4 h-4 mr-1" />추가</Button>}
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
                      {isOwner && !selectionMode && (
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
              const targetChapter = selectedChapter || (chapters.length > 0 ? chapters[0].id : null);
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
        open={printOpen}
        onOpenChange={setPrintOpen}
        words={filteredWords as any}
        title={
          vocabulary.name +
          (showFavoritesOnly
            ? " - 즐겨찾기"
            : selectedChapter
              ? " - " + (chapters.find(c => c.id === selectedChapter)?.name || "")
              : "")
        }
      />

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
