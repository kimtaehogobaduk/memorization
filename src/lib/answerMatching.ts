/** Ignore presentation-only punctuation, symbols and whitespace when grading. */
export const normalizeAnswer = (text: string): string =>
  text.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{S}\s]/gu, "");

export const answersMatch = (answer: string, expected: string): boolean => {
  const normalized = normalizeAnswer(answer);
  return normalized.length > 0 && normalized === normalizeAnswer(expected);
};