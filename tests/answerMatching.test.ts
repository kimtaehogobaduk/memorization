import { describe, expect, test } from "bun:test";
import { answersMatch } from "../src/lib/answerMatching";

describe("answer punctuation", () => {
  test("middle dots do not affect correctness on either side", () => {
    expect(answersMatch("사회·문화", "사회문화")).toBe(true);
    expect(answersMatch("사회문화", "사회·문화")).toBe(true);
  });

  test("other punctuation and symbols do not affect correctness", () => {
    expect(answersMatch("【사회】・문화 / ★", "사회문화")).toBe(true);
    expect(answersMatch("well-being", "well being")).toBe(true);
  });

  test("symbols alone and different text are not correct", () => {
    expect(answersMatch("·★", "·")).toBe(false);
    expect(answersMatch("사회·경제", "사회·문화")).toBe(false);
  });
});