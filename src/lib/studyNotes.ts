const FAVORITES_KEY = "study_favorites";
const FAVORITES_VOCAB_PREFIX = "study_favorites_vocab_";
export const STUDY_FAVORITES_CHANGED_EVENT = "study-favorites-changed";

export interface FavoriteWord {
  id: string;
  word: string;
  meaning: string;
  vocabularyId: string | null;
  vocabularyName?: string | null;
  addedAt: string;
}

export type FavoriteWordInput = Omit<FavoriteWord, "addedAt">;

const dispatchFavoritesChanged = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(STUDY_FAVORITES_CHANGED_EVENT));
  }
};

const safeParseFavorites = (raw: string | null): FavoriteWord[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const readFavorites = (): FavoriteWord[] => {
  try {
    return safeParseFavorites(localStorage.getItem(FAVORITES_KEY));
  } catch {
    return [];
  }
};

const writeFavorites = (favorites: FavoriteWord[]) => {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {
    // ignore storage errors
  }
};

const getVocabStorageKey = (vocabularyId: string) =>
  `${FAVORITES_VOCAB_PREFIX}${vocabularyId}`;

const readVocabBucket = (vocabularyId: string): FavoriteWord[] => {
  try {
    return safeParseFavorites(localStorage.getItem(getVocabStorageKey(vocabularyId)));
  } catch {
    return [];
  }
};

const writeVocabBucket = (vocabularyId: string, favorites: FavoriteWord[]) => {
  try {
    const key = getVocabStorageKey(vocabularyId);
    if (favorites.length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(favorites));
    }
  } catch {
    // ignore storage errors
  }
};

const syncVocabBucketsFromAll = (allFavorites: FavoriteWord[], touchedVocabIds?: Set<string>) => {
  const byVocab = new Map<string, FavoriteWord[]>();
  for (const item of allFavorites) {
    if (!item.vocabularyId) continue;
    const list = byVocab.get(item.vocabularyId) ?? [];
    list.push(item);
    byVocab.set(item.vocabularyId, list);
  }

  // Update every vocabulary present in the global list
  for (const [vocabId, items] of byVocab.entries()) {
    writeVocabBucket(vocabId, items);
  }

  // Clear any explicitly touched vocabulary buckets that are now empty
  if (touchedVocabIds) {
    for (const vocabId of touchedVocabIds) {
      if (!byVocab.has(vocabId)) {
        writeVocabBucket(vocabId, []);
      }
    }
  }
};

const clearAllVocabBuckets = () => {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(FAVORITES_VOCAB_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore storage errors
  }
};

const upsertIntoList = (
  favorites: FavoriteWord[],
  word: FavoriteWordInput,
): { next: FavoriteWord[]; added: boolean } => {
  const idx = favorites.findIndex((item) => item.id === word.id);
  if (idx >= 0) {
    const existing = favorites[idx];
    const updated: FavoriteWord = {
      ...existing,
      word: word.word || existing.word,
      meaning: word.meaning || existing.meaning,
      vocabularyId: word.vocabularyId ?? existing.vocabularyId,
      vocabularyName: word.vocabularyName ?? existing.vocabularyName,
    };
    const next = [...favorites];
    next[idx] = updated;
    return { next, added: false };
  }
  const created: FavoriteWord = {
    ...word,
    addedAt: new Date().toISOString(),
  };
  return { next: [...favorites, created], added: true };
};

export const studyNotes = {
  getFavorites(): FavoriteWord[] {
    return readFavorites();
  },

  /**
   * Returns favorites scoped strictly to a single vocabulary.
   * Uses the dedicated per-vocabulary storage bucket while seamlessly merging
   * any legacy entries stored in the global list with a matching vocabularyId.
   */
  getFavoritesByVocabulary(vocabularyId: string | undefined | null): FavoriteWord[] {
    if (!vocabularyId) return [];
    const bucket = readVocabBucket(vocabularyId);
    const fromGlobal = readFavorites().filter(
      (item) => item.vocabularyId === vocabularyId,
    );

    if (fromGlobal.length === 0 && bucket.length === 0) {
      return [];
    }

    const mergedMap = new Map<string, FavoriteWord>();
    for (const item of bucket) {
      mergedMap.set(item.id, item);
    }
    let changed = false;
    for (const item of fromGlobal) {
      if (!mergedMap.has(item.id)) {
        mergedMap.set(item.id, item);
        changed = true;
      }
    }
    const merged = Array.from(mergedMap.values());
    if (changed) {
      writeVocabBucket(vocabularyId, merged);
    }
    return merged;
  },

  getFavoriteIdsForVocabularies(vocabularyIds: Array<string | undefined | null>): Set<string> {
    const ids = new Set<string>();
    const validVocabs = vocabularyIds.filter((v): v is string => Boolean(v));
    if (validVocabs.length === 0) {
      readFavorites().forEach((item) => ids.add(item.id));
      return ids;
    }
    for (const vocabId of validVocabs) {
      for (const item of this.getFavoritesByVocabulary(vocabId)) {
        ids.add(item.id);
      }
    }
    // Also include global favorites whose vocabularyId matches any requested vocab
    const vocabSet = new Set(validVocabs);
    for (const item of readFavorites()) {
      if (item.vocabularyId && vocabSet.has(item.vocabularyId)) {
        ids.add(item.id);
      }
    }
    return ids;
  },

  isFavorite(wordId: string, vocabularyId?: string | null): boolean {
    if (readFavorites().some((item) => item.id === wordId)) {
      return true;
    }
    if (vocabularyId) {
      return this.getFavoritesByVocabulary(vocabularyId).some(
        (item) => item.id === wordId,
      );
    }
    return false;
  },

  addFavorite(word: FavoriteWordInput): { added: boolean; item: FavoriteWord } {
    const result = this.addFavorites([word]);
    const saved =
      readFavorites().find((item) => item.id === word.id) || {
        ...word,
        addedAt: new Date().toISOString(),
      };
    return { added: result.addedCount > 0, item: saved };
  },

  addFavorites(words: FavoriteWordInput[]): {
    addedCount: number;
    alreadyCount: number;
    totalSaved: number;
  } {
    const uniqueWordsMap = new Map<string, FavoriteWordInput>();
    for (const word of words) {
      if (!word?.id) continue;
      uniqueWordsMap.set(word.id, word);
    }
    const uniqueWords = Array.from(uniqueWordsMap.values());
    if (uniqueWords.length === 0) {
      return { addedCount: 0, alreadyCount: 0, totalSaved: 0 };
    }

    let nextAll = readFavorites();
    const touchedVocabs = new Set<string>();
    let addedCount = 0;
    let alreadyCount = 0;

    for (const word of uniqueWords) {
      if (word.vocabularyId) touchedVocabs.add(word.vocabularyId);
      const res = upsertIntoList(nextAll, word);
      nextAll = res.next;
      if (res.added) addedCount += 1;
      else alreadyCount += 1;
    }

    writeFavorites(nextAll);
    syncVocabBucketsFromAll(nextAll, touchedVocabs);

    // Ensure any vocab bucket that existed for a word whose vocabularyId was passed is synced
    for (const word of uniqueWords) {
      if (!word.vocabularyId) continue;
      const bucket = readVocabBucket(word.vocabularyId);
      const res = upsertIntoList(bucket, word);
      writeVocabBucket(word.vocabularyId, res.next);
    }

    dispatchFavoritesChanged();
    return {
      addedCount,
      alreadyCount,
      totalSaved: uniqueWords.length,
    };
  },

  toggleFavorite(word: FavoriteWordInput): boolean {
    const favorites = readFavorites();
    const existing = favorites.find((item) => item.id === word.id);
    const existsInBucket = word.vocabularyId
      ? readVocabBucket(word.vocabularyId).some((item) => item.id === word.id)
      : false;
    const exists = Boolean(existing) || existsInBucket;

    const touchedVocabs = new Set<string>();
    if (word.vocabularyId) touchedVocabs.add(word.vocabularyId);
    if (existing?.vocabularyId) touchedVocabs.add(existing.vocabularyId);

    const next = exists
      ? favorites.filter((item) => item.id !== word.id)
      : [...favorites, { ...word, addedAt: new Date().toISOString() }];

    writeFavorites(next);
    syncVocabBucketsFromAll(next, touchedVocabs);

    // Also scrub/insert directly on the specified vocab bucket in case it held an item missing from global
    if (word.vocabularyId) {
      const bucket = readVocabBucket(word.vocabularyId);
      const nextBucket = exists
        ? bucket.filter((item) => item.id !== word.id)
        : upsertIntoList(bucket, word).next;
      writeVocabBucket(word.vocabularyId, nextBucket);
    }

    dispatchFavoritesChanged();
    return !exists;
  },

  removeFavorite(wordId: string, vocabularyId?: string | null) {
    const favorites = readFavorites();
    const existing = favorites.find((item) => item.id === wordId);
    const touchedVocabs = new Set<string>();
    if (vocabularyId) touchedVocabs.add(vocabularyId);
    if (existing?.vocabularyId) touchedVocabs.add(existing.vocabularyId);

    const next = favorites.filter((item) => item.id !== wordId);
    writeFavorites(next);
    syncVocabBucketsFromAll(next, touchedVocabs);

    if (vocabularyId) {
      const bucket = readVocabBucket(vocabularyId).filter((item) => item.id !== wordId);
      writeVocabBucket(vocabularyId, bucket);
    }

    dispatchFavoritesChanged();
  },

  clearFavorites() {
    writeFavorites([]);
    clearAllVocabBuckets();
    dispatchFavoritesChanged();
  },
};
