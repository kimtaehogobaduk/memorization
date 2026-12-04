import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { localStorageService } from "@/services/localStorageService";
import { getLocalSettings } from "@/utils/localVocabHelper";

export const syncLocalDataToSupabase = async (userId: string) => {
  const localVocabs = localStorageService.getVocabularies();
  if (localVocabs.length === 0) return;

  let syncedCount = 0;

  for (const vocab of localVocabs) {
    try {
      const { data: newVocab, error: vocabError } = await supabase
        .from("vocabularies")
        .insert({
          name: vocab.name,
          description: vocab.description,
          language: vocab.language,
          user_id: userId,
        })
        .select()
        .single();

      if (vocabError || !newVocab) continue;

      const localChapters = localStorageService.getChaptersByVocabulary(vocab.id);
      const chapterIdMap = new Map<string, string>();

      try {
        if (localChapters.length > 0) {
          const chapterRows = localChapters.map((ch, idx) => {
            const cloudChapterId = crypto.randomUUID();
            chapterIdMap.set(ch.id, cloudChapterId);
            return {
              id: cloudChapterId,
              vocabulary_id: newVocab.id,
              name: ch.name,
              description: ch.description ?? null,
              order_index: typeof ch.order_index === "number" ? ch.order_index : idx,
            };
          });
          const { error: chapterError } = await supabase.from("chapters").insert(chapterRows);
          if (chapterError) throw chapterError;
        }

        const localWords = localStorageService.getWordsByVocabulary(vocab.id);

        if (localWords.length > 0) {
          const wordsToInsert = localWords.map((w, index) => {
            let normalizedDerivatives: Json | null = null;
            if (Array.isArray(w.derivatives)) {
              normalizedDerivatives = w.derivatives.length > 0 ? (w.derivatives as unknown as Json) : null;
            } else if (typeof w.derivatives === "string" && w.derivatives.trim()) {
              try {
                const parsed: unknown = JSON.parse(w.derivatives);
                normalizedDerivatives = Array.isArray(parsed) && parsed.length > 0 ? (parsed as Json) : null;
              } catch {
                normalizedDerivatives = null;
              }
            }
            return {
              vocabulary_id: newVocab.id,
              chapter_id: w.chapter_id ? chapterIdMap.get(w.chapter_id) ?? null : null,
              word: w.word,
              meaning: w.meaning,
              example: w.example,
              note: w.note,
              part_of_speech: w.part_of_speech,
              synonyms: w.synonyms ?? null,
              antonyms: w.antonyms ?? null,
              frequency: w.frequency ?? 0,
              difficulty: w.difficulty ?? 0,
              derivatives: normalizedDerivatives,
              order_index: w.order_index ?? index,
            };
          });

          for (let i = 0; i < wordsToInsert.length; i += 500) {
            const { error: wordsError } = await supabase.from("words").insert(wordsToInsert.slice(i, i + 500));
            if (wordsError) throw wordsError;
          }
        }
      } catch (innerError) {
        await supabase.from("vocabularies").delete().eq("id", newVocab.id);
        throw innerError;
      }

      localStorageService.deleteVocabulary(vocab.id);
      syncedCount++;
    } catch (error) {
      console.error("Error syncing vocabulary:", vocab.name, error);
    }
  }

  // Sync settings
  try {
    const localSettings = getLocalSettings();
    const { data: existing } = await supabase
      .from("user_settings")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    if (!existing) {
      await supabase.from("user_settings").insert({
        user_id: userId,
        answer_reveal_delay: localSettings.answer_reveal_delay,
        auto_play_audio: localSettings.auto_play_audio,
        quiz_font_size: localSettings.quiz_font_size,
      });
    }
  } catch (error) {
    console.error("Error syncing settings:", error);
  }

  return syncedCount;
};
