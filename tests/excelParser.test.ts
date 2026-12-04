import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import {
  EXCEL_COLUMN_WIDTHS,
  EXCEL_STANDARD_HEADERS,
  buildVocabularyExportAoa,
  formatDerivativesForExcel,
  parseCSVText,
  parseWorkbookOrCsvData,
  parseWorkbookSheets,
} from "../src/lib/excelParser";

// 1. 12-column template exact roundtrip + OOXML ZIP signature + downward chapter fill-down inheritance
const rows: unknown[][] = [[...EXCEL_STANDARD_HEADERS]];

for (let i = 1; i <= 100; i++) {
  let chapterCell = "";
  if (i === 1) chapterCell = "3";
  else if (i === 11) chapterCell = "9";

  rows.push([
    chapterCell,
    `word_${i}`,
    `meaning_${i}`,
    `Example sentence ${i}.`,
    `/wɜːrd_${i}/`,
    `syn_${i}a, syn_${i}b`,
    `ant_${i}`,
    `deriv_${i}:파생뜻_${i}`,
    "noun",
    `memo_${i}`,
    (i % 5) + 1,
    ((i + 1) % 5) + 1,
  ]);
}

const ws = XLSX.utils.aoa_to_sheet(rows);
ws["!cols"] = EXCEL_COLUMN_WIDTHS;
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "단어장");
const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

// Real OOXML (.xlsx) files are ZIP archives beginning with 'PK' (0x50, 0x4B)
assert.equal(buf[0], 0x50);
assert.equal(buf[1], 0x4b);

const readWb = XLSX.read(buf, { type: "buffer" });
const sheetRows = XLSX.utils.sheet_to_json(readWb.Sheets[readWb.SheetNames[0]], { header: 1 }) as unknown[][];

const parsed100 = parseWorkbookOrCsvData(sheetRows);
assert.equal(parsed100.length, 100);
for (let i = 0; i < 10; i++) {
  assert.equal(parsed100[i].chapterName, "3", `Row ${i + 1} should inherit chapter '3'`);
}
for (let i = 10; i < 100; i++) {
  assert.equal(parsed100[i].chapterName, "9", `Row ${i + 1} should inherit chapter '9'`);
}
assert.equal(parsed100[0].pronunciation, "/wɜːrd_1/");
assert.equal(parsed100[0].synonyms, "syn_1a, syn_1b");
assert.equal(parsed100[0].antonyms, "ant_1");
assert.deepEqual(parsed100[0].derivatives, [{ word: "deriv_1", meaning: "파생뜻_1" }]);
assert.equal(parsed100[0].part_of_speech, "noun");
assert.equal(parsed100[0].note, "memo_1");
assert.equal(parsed100[0].frequency, 2);
assert.equal(parsed100[0].difficulty, 3);

// 2. Quoted CSV commas, BOM, JSON derivatives, and out-of-range metrics handling
const csvSample = `\uFEFFChapter,Word,Meaning,Example,Pronunciation,Synonyms,Antonyms,Derivatives,Part of Speech,Note,Frequency,Difficulty
,"hello","안녕","Hello, world!","/həˈloʊ/","hi, greet","goodbye","help:돕다, helpful:도움이 되는","noun","인사",5,1
Chapter 2,"ambiguous","모호한","An ambiguous answer.",,"vague, unclear","clear","[{""word"":""ambiguity"",""meaning"":""모호함""}]","adjective","중요",9,-2
`;

const csvParsed = parseCSVText(csvSample);
assert.equal(csvParsed.length, 2);
assert.equal(csvParsed[0].chapterName, "Chapter 1");
assert.equal(csvParsed[0].example, "Hello, world!");
assert.equal(csvParsed[0].synonyms, "hi, greet");
assert.deepEqual(csvParsed[0].derivatives, [
  { word: "help", meaning: "돕다" },
  { word: "helpful", meaning: "도움이 되는" },
]);
assert.equal(csvParsed[1].chapterName, "Chapter 2");
assert.deepEqual(csvParsed[1].derivatives, [{ word: "ambiguity", meaning: "모호함" }]);
assert.equal(csvParsed[1].frequency, 0);
assert.equal(csvParsed[1].difficulty, 0);

// 3. Multi-sheet Excel workbook reading + sheet-name chapter fallback + explicit chapter override + empty sheet skipping
const multiWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(
  multiWb,
  XLSX.utils.aoa_to_sheet([
    [...EXCEL_STANDARD_HEADERS],
    ["", "resilient", "회복력 있는", "", "", "", "", "", "adj", "", 4, 3],
    ["Custom Ch", "lucid", "명쾌한", "", "", "", "", "", "adj", "", 3, 2],
    ["", "candor", "솔직함", "", "", "", "", "", "noun", "", 2, 4],
  ]),
  "Day 1",
);
XLSX.utils.book_append_sheet(
  multiWb,
  XLSX.utils.aoa_to_sheet([
    [...EXCEL_STANDARD_HEADERS],
    ["", "ephemeral", "덧없는", "", "", "", "", "", "adj", "", 2, 5],
  ]),
  "Day 2",
);
XLSX.utils.book_append_sheet(multiWb, XLSX.utils.aoa_to_sheet([[]]), "EmptySheet");

const multiBuf = XLSX.write(multiWb, { type: "buffer", bookType: "xlsx" }) as Buffer;
const parsedMultiReadWb = XLSX.read(multiBuf, { type: "buffer" });
const multiSheetInputs = parsedMultiReadWb.SheetNames.map((name) => ({
  name,
  rows: XLSX.utils.sheet_to_json(parsedMultiReadWb.Sheets[name], { header: 1 }) as unknown[][],
}));
const multiParsed = parseWorkbookSheets(multiSheetInputs);
assert.equal(multiParsed.length, 4);
assert.equal(multiParsed[0].chapterName, "Day 1");
assert.equal(multiParsed[1].chapterName, "Custom Ch");
assert.equal(multiParsed[2].chapterName, "Custom Ch");
assert.equal(multiParsed[3].chapterName, "Day 2");

// 4. 12-column standard Excel export -> re-upload lossless round-trip verification
const chapterNamesById = new Map<string, string>([
  ["ch_a", "3"],
  ["ch_b", "9"],
]);
const exportAoa = buildVocabularyExportAoa(
  [
    {
      chapter_id: "ch_a",
      word: "hello",
      meaning: "안녕",
      example: "Hello world!",
      pronunciation: "həˈloʊ",
      synonyms: "hi,greet",
      antonyms: "goodbye",
      derivatives: [{ word: "help", meaning: "돕다" }, { word: "helpful", meaning: "도움이 되는" }],
      part_of_speech: "noun",
      note: "기본 인사",
      frequency: 4,
      difficulty: 1,
    },
    {
      chapter_id: "ch_b",
      word: "ambiguous",
      meaning: "모호한",
      example: "An ambiguous answer.",
      pronunciation: "æmˈbɪɡ.ju.us",
      synonyms: "vague",
      antonyms: "clear",
      derivatives: JSON.stringify([{ word: "ambiguity", meaning: "모호함" }]),
      part_of_speech: "adjective",
      note: "중요",
      frequency: 5,
      difficulty: 4,
    },
  ],
  chapterNamesById,
);

assert.equal(formatDerivativesForExcel([{ word: "solo", meaning: "" }]), "solo");
const exportWs = XLSX.utils.aoa_to_sheet(exportAoa);
const exportWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(exportWb, exportWs, "단어장");
const exportBuf = XLSX.write(exportWb, { type: "buffer", bookType: "xlsx" }) as Buffer;
assert.equal(exportBuf[0], 0x50);
assert.equal(exportBuf[1], 0x4b);

const reReadWb = XLSX.read(exportBuf, { type: "buffer" });
const reParsed = parseWorkbookSheets(
  reReadWb.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(reReadWb.Sheets[name], { header: 1 }) as unknown[][],
  })),
);
assert.equal(reParsed.length, 2);
assert.equal(reParsed[0].chapterName, "3");
assert.deepEqual(reParsed[0].derivatives, [
  { word: "help", meaning: "돕다" },
  { word: "helpful", meaning: "도움이 되는" },
]);
assert.equal(reParsed[1].chapterName, "9");
assert.equal(reParsed[1].frequency, 5);
assert.equal(reParsed[1].difficulty, 4);
assert.deepEqual(reParsed[1].derivatives, [{ word: "ambiguity", meaning: "모호함" }]);

// 5. Actual bundled static .xlsx template file verification (public/templates/vocabulary-template.xlsx)
const staticTemplatePath = path.resolve("public/templates/vocabulary-template.xlsx");
assert.equal(fs.existsSync(staticTemplatePath), true, "Bundled template .xlsx must exist in public/templates/");
const staticBuf = fs.readFileSync(staticTemplatePath);
assert.equal(staticBuf[0], 0x50);
assert.equal(staticBuf[1], 0x4b);
const staticWb = XLSX.read(staticBuf, { type: "buffer" });
assert.deepEqual(staticWb.SheetNames, ["단어장"]);
const staticRows = XLSX.utils.sheet_to_json(staticWb.Sheets["단어장"], { header: 1 }) as unknown[][];
assert.deepEqual(staticRows[0], [...EXCEL_STANDARD_HEADERS]);
const staticParsed = parseWorkbookSheets(
  staticWb.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(staticWb.Sheets[name], { header: 1 }) as unknown[][],
  })),
);
assert.equal(staticParsed.length, 4);
assert.equal(staticParsed[0].chapterName, "Chapter 1");
assert.equal(staticParsed[1].chapterName, "Chapter 1");
assert.equal(staticParsed[2].chapterName, "Chapter 2");
assert.equal(staticParsed[3].chapterName, "Chapter 2");

// 6. 2-column Excel WITH header [단어, 뜻] must NOT treat col 0 (word) as chapter
const twoColHeaderWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(
  twoColHeaderWb,
  XLSX.utils.aoa_to_sheet([
    ["단어", "뜻"],
    ["apple", "사과"],
    ["banana", "바나나"],
  ]),
  "Sheet1",
);
const twoColHeaderBuf = XLSX.write(twoColHeaderWb, { type: "buffer", bookType: "xlsx" }) as Buffer;
const twoColHeaderRead = XLSX.read(twoColHeaderBuf, { type: "buffer" });
const twoColHeaderParsed = parseWorkbookSheets(
  twoColHeaderRead.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(twoColHeaderRead.Sheets[name], { header: 1, raw: false }) as unknown[][],
  })),
);
assert.equal(twoColHeaderParsed.length, 2);
assert.equal(twoColHeaderParsed[0].chapterName, "Chapter 1");
assert.equal(twoColHeaderParsed[0].word, "apple");
assert.equal(twoColHeaderParsed[0].meaning, "사과");
assert.equal(twoColHeaderParsed[1].chapterName, "Chapter 1");
assert.equal(twoColHeaderParsed[1].word, "banana");
assert.equal(twoColHeaderParsed[1].meaning, "바나나");

// 7. Headerless 2-column Excel [["1919", "3·1 운동"], ["korea", "한국"]]
const headerlessTwoColParsed = parseWorkbookOrCsvData([
  [1919, "3·1 운동"],
  ["korea", "한국"],
]);
assert.equal(headerlessTwoColParsed.length, 2);
assert.equal(headerlessTwoColParsed[0].chapterName, "Chapter 1");
assert.equal(headerlessTwoColParsed[0].word, "1919");
assert.equal(headerlessTwoColParsed[0].meaning, "3·1 운동");
assert.equal(headerlessTwoColParsed[1].chapterName, "Chapter 1");
assert.equal(headerlessTwoColParsed[1].word, "korea");

// 8. Shifted / subset headers + title banner row + leading empty rows + extra unrecognized columns
const shiftedRows: unknown[][] = [
  ["2026 수능 영단어 특강"],
  [],
  ["번호", "품사", "단어", "뜻", "메모", "기타"],
  [1, "adj", "resilient", "회복력 있는", "핵심", "ignore_me"],
  [2, "noun", "candor", "솔직함", "", "ignore_2"],
];
const shiftedParsed = parseWorkbookOrCsvData(shiftedRows);
assert.equal(shiftedParsed.length, 2);
assert.equal(shiftedParsed[0].chapterName, "Chapter 1");
assert.equal(shiftedParsed[0].part_of_speech, "adj");
assert.equal(shiftedParsed[0].word, "resilient");
assert.equal(shiftedParsed[0].meaning, "회복력 있는");
assert.equal(shiftedParsed[0].note, "핵심");
assert.equal(shiftedParsed[1].part_of_speech, "noun");
assert.equal(shiftedParsed[1].word, "candor");

// 9. Merged Chapter cells in real .xlsx worksheet + SheetJS raw:false reading
const mergedWs = XLSX.utils.aoa_to_sheet([
  ["챕터", "단어", "뜻", "빈도"],
  ["Day 1", "lucid", "명쾌한", 4],
  ["", "cogent", "설득력 있는", 5],
]);
mergedWs["!merges"] = [{ s: { r: 1, c: 0 }, e: { r: 2, c: 0 } }];
const mergedWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(mergedWb, mergedWs, "Sheet1");
const mergedBuf = XLSX.write(mergedWb, { type: "buffer", bookType: "xlsx" }) as Buffer;
const mergedRead = XLSX.read(mergedBuf, { type: "buffer" });
const mergedParsed = parseWorkbookSheets(
  mergedRead.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json(mergedRead.Sheets[name], { header: 1, raw: false }) as unknown[][],
  })),
);
assert.equal(mergedParsed.length, 2);
assert.equal(mergedParsed[0].chapterName, "Day 1");
assert.equal(mergedParsed[0].frequency, 4);
assert.equal(mergedParsed[1].chapterName, "Day 1");
assert.equal(mergedParsed[1].frequency, 5);

// 10. Multiline quoted CSV field handling
const multilineCsv = `단어,뜻,예문
"perseverance","인내","Line 1
Line 2"
`;
const multilineParsed = parseCSVText(multilineCsv);
assert.equal(multilineParsed.length, 1);
assert.equal(multilineParsed[0].chapterName, "Chapter 1");
assert.equal(multilineParsed[0].word, "perseverance");
assert.equal(multilineParsed[0].example, "Line 1\nLine 2");

// 11. Verify ExcelUpload.tsx does not send unsupported columns (like pronunciation) to Supabase words table
const excelUploadSource = fs.readFileSync(path.resolve("src/pages/ExcelUpload.tsx"), "utf8");
const supabaseWordsBlockMatch = excelUploadSource.match(/const wordsToInsert = words\.map\(\(w, index\) => \(\{[\s\S]*?\}\)\);/);
assert.ok(supabaseWordsBlockMatch, "ExcelUpload.tsx cloud wordsToInsert mapping must exist");
assert.equal(
  supabaseWordsBlockMatch[0].includes("pronunciation"),
  false,
  "Supabase words table has no pronunciation column and must not include it in cloud insert payload",
);

console.log("ALL EXCEL TEMPLATE, MULTI-SHEET, HEADER/HEADERLESS, MERGE, CSV & SCHEMA ASSERTIONS PASSED");
