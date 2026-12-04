import { describe, expect, test } from "bun:test";
import { answersMatch, meaningMatches } from "../src/lib/answerMatching";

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

describe("superscript, subscript, and sign equivalents", () => {
  test("superscript and subscript digits match inline digits", () => {
    expect(answersMatch("x2", "x²")).toBe(true);
    expect(answersMatch("x^2", "x²")).toBe(true);
    expect(answersMatch("H2O", "H₂O")).toBe(true);
    expect(answersMatch("H_2O", "H₂O")).toBe(true);
    expect(answersMatch("C0123456789", "C₀₁₂₃₄₅₆₇₈₉")).toBe(true);
    expect(answersMatch("1234567890", "¹²³⁴⁵⁶⁷⁸⁹⁰")).toBe(true);
  });

  test("superscript letters (i, n, a, o, etc.) match inline letters", () => {
    expect(answersMatch("ai", "aⁱ")).toBe(true);
    expect(answersMatch("an", "aⁿ")).toBe(true);
    expect(answersMatch("1a", "1ª")).toBe(true);
    expect(answersMatch("1o", "1º")).toBe(true);
    expect(answersMatch("an", "aₙ")).toBe(true);
    expect(answersMatch("xi", "xᵢ")).toBe(true);
  });

  test("superscript and subscript signs (+, -, =) match inline signs and reject wrong signs", () => {
    expect(answersMatch("+", "⁺")).toBe(true);
    expect(answersMatch("-", "⁻")).toBe(true);
    expect(answersMatch("=", "⁼")).toBe(true);
    expect(answersMatch("Fe2+", "Fe²⁺")).toBe(true);
    expect(answersMatch("Fe2-", "Fe²⁺")).toBe(false);
    expect(answersMatch("10-3", "10⁻³")).toBe(true);
    expect(answersMatch("10+3", "10⁻³")).toBe(false);
    expect(answersMatch("an+1", "aⁿ⁺¹")).toBe(true);
    expect(answersMatch("an-1", "aⁿ⁺¹")).toBe(false);
    expect(answersMatch("a=b", "a⁼b")).toBe(true);
    expect(answersMatch("CO32-", "CO₃²⁻")).toBe(true);
    expect(answersMatch("Cl-", "Cl⁻")).toBe(true);
  });

  test("meaningMatches handles inline equivalents and hyphenated meanings", () => {
    expect(meaningMatches("H2O", "물 (H₂O), 수분")).toBe(true);
    expect(meaningMatches("H+", "수소 이온 (H⁺)")).toBe(true);
    expect(meaningMatches("H-", "수소 이온 (H⁺)")).toBe(false);
    expect(meaningMatches("well being", "well-being, 행복")).toBe(true);
  });
});