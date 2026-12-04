export type VocabType = "word" | "quiz" | "blank";

export const EXCEL_STANDARD_HEADERS = [
  "챕터",
  "단어",
  "뜻",
  "예문",
  "발음",
  "유의어",
  "반의어",
  "파생어",
  "품사",
  "메모",
  "빈도",
  "난이도",
] as const;

export const EXCEL_COLUMN_WIDTHS = [
  { wch: 14 },
  { wch: 16 },
  { wch: 18 },
  { wch: 28 },
  { wch: 15 },
  { wch: 16 },
  { wch: 14 },
  { wch: 22 },
  { wch: 10 },
  { wch: 16 },
  { wch: 6 },
  { wch: 6 },
];

export const EXCEL_TEMPLATE_FILENAME = "단어장_템플릿.xlsx";
export const EXCEL_TEMPLATE_PUBLIC_URL = "/templates/vocabulary-template.xlsx";
export const EXCEL_TEMPLATE_API_URL = "/api/templates/vocabulary.xlsx";

export function buildTemplateWorkbookAoa(): unknown[][] {
  return [
    [...EXCEL_STANDARD_HEADERS],
    ["Chapter 1", "hello", "안녕", "Hello world!", "həˈloʊ", "hi,greet", "goodbye", "help:돕다, helpful:도움이 되는", "noun", "기본 인사", 4, 1],
    ["", "apple", "사과", "I ate an apple.", "ˈæp.əl", "fruit", "-", "apples:사과들", "noun", "과일 단어", 3, 2],
    ["Chapter 2", "comprehensive", "종합적인", "A comprehensive study.", "ˌkɑːm.prɪˈhen.sɪv", "thorough,extensive", "limited", "comprehend:이해하다", "adjective", "중요 토익 단어", 5, 4],
    ["", "ambiguous", "모호한", "An ambiguous answer.", "æmˈbɪɡ.ju.us", "vague,unclear", "clear", "ambiguity:모호함", "adjective", "", 3, 3],
  ];
}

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

export interface ExportableWordRow {
  chapter_id?: string | null;
  word: string;
  meaning: string;
  example?: string | null;
  pronunciation?: string | null;
  synonyms?: string | null;
  antonyms?: string | null;
  derivatives?: unknown;
  part_of_speech?: string | null;
  note?: string | null;
  frequency?: number | null;
  difficulty?: number | null;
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
export function parseWorkbookOrCsvData(
  rows: unknown[][],
  options?: { defaultChapter?: string },
): ParsedWordInput[] {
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
  const fallbackChapter = cleanCell(options?.defaultChapter) || "Chapter 1";
  let currentChapter = fallbackChapter;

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
      chapterName: currentChapter || fallbackChapter,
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

/** Parses all sheets in a workbook, inheriting non-empty sheet names when multi-sheet files omit the Chapter column. */
export function parseWorkbookSheets(
  sheets: Array<{ name: string; rows: unknown[][] }>,
): ParsedWordInput[] {
  if (!Array.isArray(sheets) || sheets.length === 0) return [];

  const nonEmptySheets = sheets.filter((sheet) => {
    if (!Array.isArray(sheet.rows) || sheet.rows.length === 0) return false;
    return parseWorkbookOrCsvData(sheet.rows).length > 0;
  });

  const isMultiSheet = nonEmptySheets.length > 1;
  const allWords: ParsedWordInput[] = [];

  for (const sheet of nonEmptySheets) {
    const trimmedName = cleanCell(sheet.name);
    const defaultChapter = isMultiSheet && trimmedName ? trimmedName : "Chapter 1";
    const sheetWords = parseWorkbookOrCsvData(sheet.rows, { defaultChapter });
    allWords.push(...sheetWords);
  }

  return allWords;
}

/** Formats stored derivatives JSON/array back into template-compatible `word:meaning` string. */
export function formatDerivativesForExcel(derivatives: unknown): string {
  if (!derivatives) return "";
  let list: unknown[] = [];
  if (Array.isArray(derivatives)) {
    list = derivatives;
  } else if (typeof derivatives === "string") {
    const trimmed = derivatives.trim();
    if (!trimmed) return "";
    try {
      const parsed = JSON.parse(trimmed);
      list = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return trimmed;
    }
  } else if (typeof derivatives === "object") {
    list = [derivatives];
  }

  return list
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      const obj = item as Record<string, unknown>;
      const w = cleanCell(obj.word);
      const m = cleanCell(obj.meaning);
      if (!w) return "";
      return m ? `${w}:${m}` : w;
    })
    .filter(Boolean)
    .join(", ");
}

/** Builds a standard 12-column AOA table (header + rows) ready for SheetJS export. */
export function buildVocabularyExportAoa(
  words: ExportableWordRow[],
  chapterNamesById: Map<string, string>,
): unknown[][] {
  const rows: unknown[][] = [[...EXCEL_STANDARD_HEADERS]];

  for (const w of words) {
    const chapterName = w.chapter_id ? chapterNamesById.get(w.chapter_id) || "" : "";
    rows.push([
      chapterName,
      w.word ?? "",
      w.meaning ?? "",
      w.example ?? "",
      w.pronunciation ?? "",
      w.synonyms ?? "",
      w.antonyms ?? "",
      formatDerivativesForExcel(w.derivatives),
      w.part_of_speech ?? "",
      w.note ?? "",
      typeof w.frequency === "number" && w.frequency >= 1 && w.frequency <= 5 ? w.frequency : "",
      typeof w.difficulty === "number" && w.difficulty >= 1 && w.difficulty <= 5 ? w.difficulty : "",
    ]);
  }

  return rows;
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
