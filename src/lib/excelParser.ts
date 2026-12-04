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

type ColumnField =
  | "chapter"
  | "word"
  | "meaning"
  | "example"
  | "pronunciation"
  | "synonyms"
  | "antonyms"
  | "derivatives"
  | "partOfSpeech"
  | "note"
  | "frequency"
  | "difficulty";

const matchHeaderField = (rawHeader: unknown): ColumnField | null => {
  const h = cleanCell(rawHeader).toLowerCase().replace(/\s+/g, " ");
  if (!h) return null;

  if (h.includes("품사") || h.includes("part of speech") || h.includes("part_of_speech") || h === "pos") {
    return "partOfSpeech";
  }
  if (
    h.includes("챕터") ||
    h.includes("단원") ||
    h.includes("chapter") ||
    h.includes("unit") ||
    h.includes("lesson") ||
    h.includes("섹션") ||
    h === "section" ||
    h === "day" ||
    h === "part" ||
    h === "과"
  ) {
    return "chapter";
  }
  if (
    h.includes("단어") ||
    h.includes("어휘") ||
    h.includes("표제어") ||
    h.includes("질문") ||
    h.includes("문제") ||
    h.includes("항목") ||
    h.includes("빈칸") ||
    h.includes("word") ||
    h.includes("question") ||
    h.includes("term") ||
    h === "front"
  ) {
    return "word";
  }
  if (
    h.includes("뜻") ||
    h.includes("의미") ||
    h.includes("meaning") ||
    h.includes("정답") ||
    h.includes("답변") ||
    h === "답" ||
    h.includes("해설") ||
    h.includes("풀이") ||
    h.includes("answer") ||
    h.includes("definition") ||
    h === "back"
  ) {
    return "meaning";
  }
  if (h.includes("예문") || h.includes("example") || h.includes("문장") || h.includes("sentence")) {
    return "example";
  }
  if (h.includes("발음") || h.includes("pronunciation") || h.includes("phonetic") || h === "ipa") {
    return "pronunciation";
  }
  if (h.includes("유의어") || h.includes("동의어") || h.includes("유사어") || h.includes("synonym")) {
    return "synonyms";
  }
  if (h.includes("반의어") || h.includes("반대어") || h.includes("antonym")) {
    return "antonyms";
  }
  if (h.includes("파생어") || h.includes("derivative")) {
    return "derivatives";
  }
  if (
    h.includes("메모") ||
    h.includes("note") ||
    h.includes("설명") ||
    h.includes("비고") ||
    h.includes("memo") ||
    h.includes("comment") ||
    h.includes("참고")
  ) {
    return "note";
  }
  if (h.includes("빈도") || h.includes("frequency") || h === "freq") {
    return "frequency";
  }
  if (h.includes("난이도") || h.includes("difficulty") || h === "level") {
    return "difficulty";
  }
  return null;
};

const extractHeaderColMap = (row: unknown[]): Partial<Record<ColumnField, number>> => {
  const mapped: Partial<Record<ColumnField, number>> = {};
  row.forEach((cell, idx) => {
    const field = matchHeaderField(cell);
    if (field && mapped[field] === undefined) {
      mapped[field] = idx;
    }
  });
  return mapped;
};

const getCellAt = (row: unknown[], colIdx: number): unknown =>
  colIdx >= 0 && colIdx < row.length ? row[colIdx] : undefined;

/** Parses Excel/CSV rows into normalized word records with downward chapter inheritance. */
export function parseWorkbookOrCsvData(
  rows: unknown[][],
  options?: { defaultChapter?: string },
): ParsedWordInput[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  let headerRowIndex = -1;
  let detectedMap: Partial<Record<ColumnField, number>> = {};
  let nonEmptyChecked = 0;

  for (let i = 0; i < rows.length && nonEmptyChecked < 5; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || !row.some((c) => cleanCell(c).length > 0)) continue;
    nonEmptyChecked++;
    const candidate = extractHeaderColMap(row);
    const matchCount = Object.keys(candidate).length;
    if (matchCount >= 2 && (candidate.word !== undefined || candidate.meaning !== undefined)) {
      headerRowIndex = i;
      detectedMap = candidate;
      break;
    }
  }

  // Handle single-column header row (e.g. ["단어"] followed by words)
  if (headerRowIndex === -1) {
    const firstNonEmptyIdx = rows.findIndex(
      (r) => Array.isArray(r) && r.some((c) => cleanCell(c).length > 0),
    );
    if (firstNonEmptyIdx !== -1) {
      const nonEmptyCells = rows[firstNonEmptyIdx].filter((c) => cleanCell(c).length > 0);
      if (nonEmptyCells.length === 1) {
        const exact = cleanCell(nonEmptyCells[0]).toLowerCase();
        if (["단어", "word", "질문", "question", "term"].includes(exact)) {
          headerRowIndex = firstNonEmptyIdx;
          detectedMap = extractHeaderColMap(rows[firstNonEmptyIdx]);
        }
      }
    }
  }

  const hasHeader = headerRowIndex !== -1;
  if (hasHeader && headerRowIndex >= rows.length - 1) return [];

  const colMap: Record<ColumnField, number> = {
    chapter: -1,
    word: -1,
    meaning: -1,
    example: -1,
    pronunciation: -1,
    synonyms: -1,
    antonyms: -1,
    derivatives: -1,
    partOfSpeech: -1,
    note: -1,
    frequency: -1,
    difficulty: -1,
  };

  if (hasHeader) {
    (Object.keys(detectedMap) as ColumnField[]).forEach((field) => {
      const idx = detectedMap[field];
      if (typeof idx === "number") colMap[field] = idx;
    });
  } else {
    let maxColIndex = -1;
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      for (let c = row.length - 1; c >= 0; c--) {
        if (cleanCell(row[c]).length > 0) {
          if (c > maxColIndex) maxColIndex = c;
          break;
        }
      }
    }

    if (maxColIndex <= 1) {
      // Headerless 1-2 column sheet: [word, meaning]
      colMap.word = 0;
      colMap.meaning = maxColIndex === 1 ? 1 : -1;
    } else {
      // Headerless 3+ column sheet: assume standard 12-column order starting with chapter
      colMap.chapter = 0;
      colMap.word = 1;
      colMap.meaning = 2;
      colMap.example = 3;
      colMap.pronunciation = 4;
      colMap.synonyms = 5;
      colMap.antonyms = 6;
      colMap.derivatives = 7;
      colMap.partOfSpeech = 8;
      colMap.note = 9;
      colMap.frequency = 10;
      colMap.difficulty = 11;
    }
  }

  const startIndex = hasHeader ? headerRowIndex + 1 : 0;
  const parsedWords: ParsedWordInput[] = [];
  const fallbackChapter = cleanCell(options?.defaultChapter) || "Chapter 1";
  let currentChapter = fallbackChapter;

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;

    const rawChapter = cleanCell(getCellAt(row, colMap.chapter));
    const wordText = cleanCell(getCellAt(row, colMap.word));
    const meaningText = cleanCell(getCellAt(row, colMap.meaning));

    if (!wordText && !meaningText) continue;

    if (rawChapter) {
      currentChapter = rawChapter;
    }

    let derivativesVal: Array<{ word: string; meaning: string }> | null = null;
    const rawDerivatives = cleanCell(getCellAt(row, colMap.derivatives));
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

    const freqRaw = cleanCell(getCellAt(row, colMap.frequency));
    const diffRaw = cleanCell(getCellAt(row, colMap.difficulty));
    const freqNum = freqRaw ? Number(freqRaw) : NaN;
    const diffNum = diffRaw ? Number(diffRaw) : NaN;

    parsedWords.push({
      chapterName: currentChapter || fallbackChapter,
      word: wordText || meaningText,
      meaning: meaningText || wordText,
      example: optionalCell(getCellAt(row, colMap.example)),
      pronunciation: optionalCell(getCellAt(row, colMap.pronunciation)),
      synonyms: optionalCell(getCellAt(row, colMap.synonyms)),
      antonyms: optionalCell(getCellAt(row, colMap.antonyms)),
      derivatives: derivativesVal,
      part_of_speech: optionalCell(getCellAt(row, colMap.partOfSpeech)),
      note: optionalCell(getCellAt(row, colMap.note)),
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

/** Parses full RFC-4180 CSV text into rows, preserving quoted commas, escaped quotes, and multiline cells. */
export function parseCsvRows(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, "").split("\0").join("");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    if (ch === '"') {
      if (inQuotes && cleanText[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && cleanText[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }

  return rows;
}

export function parseCSVText(text: string): ParsedWordInput[] {
  return parseWorkbookOrCsvData(parseCsvRows(text));
}
