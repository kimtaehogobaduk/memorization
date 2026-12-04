import assert from "node:assert/strict";
import {
  filterWordsByChapters,
  formatChapterSummary,
  normalizeChapterKey,
  parseChapterIds,
  parseChapterIdsFromSearchParams,
  serializeChapterIds,
} from "../src/lib/chapterFilter";

// 1. parseChapterIds handles null, whitespace, duplicates, and comma-separated lists
assert.deepEqual(parseChapterIds(null), []);
assert.deepEqual(parseChapterIds(undefined), []);
assert.deepEqual(parseChapterIds(""), []);
assert.deepEqual(parseChapterIds("ch-1"), ["ch-1"]);
assert.deepEqual(parseChapterIds(" ch-1 , ch-2, ch-1 , "), ["ch-1", "ch-2"]);

// 2. parseChapterIdsFromSearchParams supports both ?chapter= and ?chapters=
assert.deepEqual(
  parseChapterIdsFromSearchParams(new URLSearchParams("chapter=ch-1")),
  ["ch-1"],
);
assert.deepEqual(
  parseChapterIdsFromSearchParams(new URLSearchParams("chapter=ch-1,ch-2")),
  ["ch-1", "ch-2"],
);
assert.deepEqual(
  parseChapterIdsFromSearchParams(new URLSearchParams("chapters=ch-2,ch-3&chapter=ch-1,ch-2")),
  ["ch-2", "ch-3", "ch-1"],
);

// 3. serializeChapterIds deduplicates and returns null when empty
assert.equal(serializeChapterIds([]), null);
assert.equal(serializeChapterIds([" ", ""]), null);
assert.equal(serializeChapterIds(["ch-1", "ch-2", "ch-1"]), "ch-1,ch-2");

// 4. normalizeChapterKey produces canonical order-independent scope keys
assert.equal(normalizeChapterKey(null), "all");
assert.equal(normalizeChapterKey([]), "all");
assert.equal(normalizeChapterKey("ch-2,ch-1"), "ch-1,ch-2");
assert.equal(normalizeChapterKey(["ch-3", "ch-1", "ch-3"]), "ch-1,ch-3");

// 5. formatChapterSummary formats single, dual, and bundled chapter labels
const sampleChapters = [
  { id: "c1", name: "Chapter 1" },
  { id: "c2", name: "Chapter 2" },
  { id: "c3", name: "Chapter 3" },
  { id: "c4", name: "Chapter 4" },
];
assert.equal(formatChapterSummary(sampleChapters, []), null);
assert.equal(formatChapterSummary(sampleChapters, ["c1"]), "Chapter 1");
assert.equal(formatChapterSummary(sampleChapters, ["c1", "c3"]), "Chapter 1, Chapter 3");
assert.equal(formatChapterSummary(sampleChapters, ["c1", "c2", "c3", "c4"]), "Chapter 1, Chapter 2 외 2개");
assert.equal(formatChapterSummary(sampleChapters, ["missing-1", "missing-2"]), "2개 챕터");

// 6. filterWordsByChapters filters correctly for all, single, and bundled chapters
const sampleWords = [
  { id: "w1", word: "alpha", chapter_id: "c1" },
  { id: "w2", word: "beta", chapter_id: "c2" },
  { id: "w3", word: "gamma", chapter_id: "c3" },
  { id: "w4", word: "delta", chapter_id: null },
  { id: "w5", word: "epsilon", chapter_id: "c1" },
];

assert.deepEqual(filterWordsByChapters(sampleWords, null).map((w) => w.id), [
  "w1",
  "w2",
  "w3",
  "w4",
  "w5",
]);
assert.deepEqual(filterWordsByChapters(sampleWords, "c2").map((w) => w.id), ["w2"]);
assert.deepEqual(filterWordsByChapters(sampleWords, "c1,c3").map((w) => w.id), [
  "w1",
  "w3",
  "w5",
]);
assert.deepEqual(filterWordsByChapters(sampleWords, ["c3", "c2"]).map((w) => w.id), [
  "w2",
  "w3",
]);

console.log("All chapterFilter tests passed!");
