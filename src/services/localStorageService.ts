export interface LocalVocabulary {
  id: string;
  name: string;
  description: string | null;
  language: string;
  created_at: string;
  user_id: "local";
  share_restriction?: "restricted_copy" | "full";
  source_vocab_id?: string;
}

export interface LocalChapter {
  id: string;
  vocabulary_id: string;
  name: string;
  description: string | null;
  order_index: number;
  created_at: string;
}

export interface LocalWord {
  id: string;
  vocabulary_id: string;
  chapter_id: string | null;
  word: string;
  meaning: string;
  example: string | null;
  note: string | null;
  part_of_speech: string | null;
  pronunciation?: string | null;
  synonyms?: string | null;
  antonyms?: string | null;
  frequency?: number | null;
  difficulty?: number | null;
  derivatives?: Array<{ word: string; meaning: string }> | string | null;
  order_index: number;
  created_at: string;
}

const VOCABULARIES_KEY = "local_vocabularies";
const CHAPTERS_KEY = "local_chapters";
const WORDS_KEY = "local_words";

export const localStorageService = {
  getVocabularies(): LocalVocabulary[] {
    const data = localStorage.getItem(VOCABULARIES_KEY);
    return data ? JSON.parse(data) : [];
  },
  getVocabulary(id: string): LocalVocabulary | null {
    const vocabs = this.getVocabularies();
    return vocabs.find(v => v.id === id) || null;
  },
  saveVocabulary(vocab: Omit<LocalVocabulary, "id" | "created_at" | "user_id">): LocalVocabulary {
    const vocabs = this.getVocabularies();
    const newVocab: LocalVocabulary = {
      ...vocab,
      id: `local_${Date.now()}`,
      created_at: new Date().toISOString(),
      user_id: "local",
    };
    vocabs.push(newVocab);
    localStorage.setItem(VOCABULARIES_KEY, JSON.stringify(vocabs));
    return newVocab;
  },
  updateVocabulary(id: string, updates: Partial<LocalVocabulary>): void {
    const vocabs = this.getVocabularies();
    const index = vocabs.findIndex(v => v.id === id);
    if (index !== -1) {
      vocabs[index] = { ...vocabs[index], ...updates };
      localStorage.setItem(VOCABULARIES_KEY, JSON.stringify(vocabs));
    }
  },
  deleteVocabulary(id: string): void {
    const vocabs = this.getVocabularies();
    localStorage.setItem(VOCABULARIES_KEY, JSON.stringify(vocabs.filter(v => v.id !== id)));
    localStorage.setItem(CHAPTERS_KEY, JSON.stringify(this.getChapters().filter(c => c.vocabulary_id !== id)));
    localStorage.setItem(WORDS_KEY, JSON.stringify(this.getWords().filter(w => w.vocabulary_id !== id)));
  },
  getChapters(): LocalChapter[] {
    const data = localStorage.getItem(CHAPTERS_KEY);
    return data ? JSON.parse(data) : [];
  },
  getChaptersByVocabulary(vocabularyId: string): LocalChapter[] {
    return this.getChapters()
      .filter(c => c.vocabulary_id === vocabularyId)
      .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
  },
  saveChapters(
    chapters: Array<Omit<LocalChapter, "id" | "created_at"> & { id?: string }>,
  ): LocalChapter[] {
    const existing = this.getChapters();
    const now = new Date().toISOString();
    const newChapters: LocalChapter[] = chapters.map((c, idx) => ({
      ...c,
      id: c.id || `local_ch_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      created_at: now,
    }));
    localStorage.setItem(CHAPTERS_KEY, JSON.stringify([...existing, ...newChapters]));
    return newChapters;
  },
  updateChapter(id: string, updates: Partial<LocalChapter>): void {
    const chapters = this.getChapters();
    const index = chapters.findIndex(c => c.id === id);
    if (index !== -1) {
      chapters[index] = { ...chapters[index], ...updates };
      localStorage.setItem(CHAPTERS_KEY, JSON.stringify(chapters));
    }
  },
  deleteChapter(id: string): void {
    localStorage.setItem(CHAPTERS_KEY, JSON.stringify(this.getChapters().filter(c => c.id !== id)));
    const words = this.getWords().map(w => (w.chapter_id === id ? { ...w, chapter_id: null } : w));
    localStorage.setItem(WORDS_KEY, JSON.stringify(words));
  },
  getWords(): LocalWord[] {
    const data = localStorage.getItem(WORDS_KEY);
    return data ? JSON.parse(data) : [];
  },
  getWordsByVocabulary(vocabularyId: string): LocalWord[] {
    return this.getWords().filter(w => w.vocabulary_id === vocabularyId);
  },
  saveWords(words: Omit<LocalWord, "id" | "created_at">[]): LocalWord[] {
    const existingWords = this.getWords();
    const newWords: LocalWord[] = words.map(w => ({ ...w, id: `local_word_${Date.now()}_${Math.random()}`, created_at: new Date().toISOString() }));
    localStorage.setItem(WORDS_KEY, JSON.stringify([...existingWords, ...newWords]));
    return newWords;
  },
  updateWord(id: string, updates: Partial<LocalWord>): void {
    const words = this.getWords();
    const index = words.findIndex(w => w.id === id);
    if (index !== -1) {
      words[index] = { ...words[index], ...updates };
      localStorage.setItem(WORDS_KEY, JSON.stringify(words));
    }
  },
  deleteWord(id: string): void {
    localStorage.setItem(WORDS_KEY, JSON.stringify(this.getWords().filter(w => w.id !== id)));
  },
  bulkUpdateWords(ids: string[], updates: Partial<LocalWord>): void {
    const words = this.getWords().map(w => ids.includes(w.id) ? { ...w, ...updates } : w);
    localStorage.setItem(WORDS_KEY, JSON.stringify(words));
  },
};
