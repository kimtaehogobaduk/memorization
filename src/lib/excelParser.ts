export type VocabType = "word" | "quiz" | "blank";

export interface ParsedWordInput {
  chapterName: string;
  word: string;
  meaning: string;
  example: string | null;
  pronunciation: string | null;
  synonyms: string | null;
  antonyms: string | null;
  derivatives: Array<{ word: string; meaning: string }> | null;
  part_of_speech: string | null;
  note: string | null;
  frequency: number;
  difficulty: number;
}

const cleanCell = (val: unknown): string => {
  if (val === undefined || val === null) return "";
  return String(val).trim();
};

const optionalCell = (val: unknown): string | null => {
  const cleaned = cleanCell(val);
  return cleaned.length > 0 ? cleaned : null;
};

/** Parses Excel/CSV rows into normalized word records with downward chapter inheritance. */
export function parseWorkbookOrCsvData(rows: unknown[][]): ParsedWordInput[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  const firstRow = Array.isArray(rows[0]) ? rows[0] : [];
  const headers = firstRow.map((h) => cleanCell(h).toLowerCase());
  const hasHeader = headers.some(
    (h) =>
      h.includes("단어") ||
      h.includes("word") ||
      h.includes("뜻") ||
      h.includes("meaning") ||
      h.includes("챕터") ||
      h.includes("chapter") ||
      h.includes("단원") ||
      h.includes("질문") ||
      h.includes("정답"),
  );

  if (hasHeader && rows.length < 2) return [];

  const colMap = {
    chapter: 0,
    word: 1,
    meaning: 2,
    example: 3,
    pronunciation: 4,
    synonyms: 5,
    antonyms: 6,
    derivatives: 7,
    partOfSpeech: 8,
    note: 9,
    frequency: 10,
    difficulty: 11,
  };

  if (hasHeader) {
    headers.forEach((h, idx) => {
      if (h.includes("챕터") || h.includes("chapter") || h.includes("단원")) colMap.chapter = idx;
      else if (h.includes("단어") || h.includes("word") || h.includes("질문") || h.includes("항목")) colMap.word = idx;
      else if (h.includes("뜻") || h.includes("meaning") || h.includes("정답") || h.includes("풀이")) colMap.meaning = idx;
      else if (h.includes("예문") || h.includes("example") || h.includes("문장")) colMap.example = idx;
      else if (h.includes("발음") || h.includes("pronunciation")) colMap.pronunciation = idx;
      else if (h.includes("유의어") || h.includes("synonym")) colMap.synonyms = idx;
      else if (h.includes("반의어") || h.includes("antonym")) colMap.antonyms = idx;
      else if (h.includes("파생어") || h.includes("derivative")) colMap.derivatives = idx;
      else if (h.includes("품사") || h.includes("part")) colMap.partOfSpeech = idx;
      else if (h.includes("메모") || h.includes("note") || h.includes("설명")) colMap.note = idx;
      else if (h.includes("빈도") || h.includes("frequency")) colMap.frequency = idx;
      else if (h.includes("난이도") || h.includes("difficulty")) colMap.difficulty = idx;
    });
  }

  const startIndex = hasHeader ? 1 : 0;
  const parsedWords: ParsedWordInput[] = [];
  let currentChapter = "Chapter 1";

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;

    const rawChapter = cleanCell(row[colMap.chapter]);
    const wordText = cleanCell(row[colMap.word]);
    const meaningText = cleanCell(row[colMap.meaning]);

    if (!wordText && !meaningText) continue;

    if (rawChapter) {
      currentChapter = rawChapter;
    }

    let derivativesVal: Array<{ word: string; meaning: string }> | null = null;
    const rawDerivatives = cleanCell(row[colMap.derivatives]);
    if (rawDerivatives) {
      try {
        if (rawDerivatives.startsWith("[") || rawDerivatives.startsWith("{")) {
          const parsed = JSON.parse(rawDerivatives);
          const list = Array.isArray(parsed) ? parsed : [parsed];
          const normalized = list
            .map((item) => {
              if (!item || typeof item !== "object") return null;
              const obj = item as Record<string, unknown>;
              const w = cleanCell(obj.word);
              const m = cleanCell(obj.meaning);
              return w ? { word: w, meaning: m } : null;
            })
            .filter((x): x is { word: string; meaning: string } => x !== null);
          derivativesVal = normalized.length > 0 ? normalized : null;
        } else {
          const parsedList = rawDerivatives
            .split(/[,;]+/)
            .map((item) => {
              const sepIdx = item.search(/[:：]/);
              if (sepIdx === -1) {
                const w = item.trim();
                return w ? { word: w, meaning: "" } : null;
              }
              const w = item.slice(0, sepIdx).trim();
              const m = item.slice(sepIdx + 1).trim();
              return w ? { word: w, meaning: m } : null;
            })
            .filter((x): x is { word: string; meaning: string } => x !== null);
          derivativesVal = parsedList.length > 0 ? parsedList : null;
        }
      } catch {
        derivativesVal = [{ word: rawDerivatives, meaning: "" }];
      }
    }

    const freqRaw = cleanCell(row[colMap.frequency]);
    const diffRaw = cleanCell(row[colMap.difficulty]);
    const freqNum = freqRaw ? Number(freqRaw) : NaN;
    const diffNum = diffRaw ? Number(diffRaw) : NaN;

    parsedWords.push({
      chapterName: currentChapter || "Chapter 1",
      word: wordText || meaningText,
      meaning: meaningText || wordText,
      example: optionalCell(row[colMap.example]),
      pronunciation: optionalCell(row[colMap.pronunciation]),
      synonyms: optionalCell(row[colMap.synonyms]),
      antonyms: optionalCell(row[colMap.antonyms]),
      derivatives: derivativesVal,
      part_of_speech: optionalCell(row[colMap.partOfSpeech]),
      note: optionalCell(row[colMap.note]),
      frequency: Number.isFinite(freqNum) && freqNum >= 1 && freqNum <= 5 ? Math.round(freqNum) : 0,
      difficulty: Number.isFinite(diffNum) && diffNum >= 1 && diffNum <= 5 ? Math.round(diffNum) : 0,
    });
  }

  return parsedWords;
}

/** Splits an RFC-4180 CSV line while preserving quoted commas and escaped quotes. */
export function splitCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCSVText(text: string): ParsedWordInput[] {
  const cleanText = text.replace(/^\uFEFF/, "").split("\0").join("");
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rows = lines.map((line) => splitCsvRow(line));
  return parseWorkbookOrCsvData(rows);
}
