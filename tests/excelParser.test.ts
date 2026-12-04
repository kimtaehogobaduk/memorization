import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { parseCSVText, parseWorkbookOrCsvData } from "../src/lib/excelParser";

// 1. 12-column template exact roundtrip + downward chapter fill-down inheritance (user example: 1-10 -> '3', 11-100 -> '9')
const rows: unknown[][] = [
  ["챕터", "단어", "뜻", "예문", "발음", "유의어", "반의어", "파생어", "품사", "메모", "빈도", "난이도"],
];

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
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "단어장");
const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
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
assert.equal(csvParsed[0].chapterName, "Chapter 1"); // Leading blank defaults to Chapter 1
assert.equal(csvParsed[0].example, "Hello, world!");
assert.equal(csvParsed[0].synonyms, "hi, greet");
assert.deepEqual(csvParsed[0].derivatives, [
  { word: "help", meaning: "돕다" },
  { word: "helpful", meaning: "도움이 되는" },
]);
assert.equal(csvParsed[1].chapterName, "Chapter 2");
assert.deepEqual(csvParsed[1].derivatives, [{ word: "ambiguity", meaning: "모호함" }]);
assert.equal(csvParsed[1].frequency, 0); // Out-of-range (>5) safely normalized to 0
assert.equal(csvParsed[1].difficulty, 0); // Negative safely normalized to 0

console.log("ALL EXCEL & CSV PARSER ASSERTIONS PASSED (102/102 rows verified)");
