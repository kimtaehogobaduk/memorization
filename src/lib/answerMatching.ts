const SCRIPT_SIGN_PATTERN = /[⁺₊﹢＋⁻₋−﹣－⁼₌＝]/g;

const SCRIPT_SIGN_MAP: Record<string, string> = {
  "⁺": "+",
  "₊": "+",
  "﹢": "+",
  "＋": "+",
  "⁻": "-",
  "₋": "-",
  "−": "-",
  "﹣": "-",
  "－": "-",
  "⁼": "=",
  "₌": "=",
  "＝": "=",
};

/**
 * Convert Unicode superscripts, subscripts, and fullwidth/math signs into
 * inline ASCII equivalents (e.g. ⁺→+, ⁻→-, ⁼→=, ⁱ→i, ⁿ→n, ª→a, º→o, ²,₀..₉→0..9).
 */
export const canonicalizeScriptText = (text: string): string =>
  text
    .replace(SCRIPT_SIGN_PATTERN, (ch) => SCRIPT_SIGN_MAP[ch] ?? ch)
    .normalize("NFKC")
    .replace(SCRIPT_SIGN_PATTERN, (ch) => SCRIPT_SIGN_MAP[ch] ?? ch)
    .toLowerCase();

const hasExplicitMathSign = (text: string): boolean => {
  if (/[+=⁺⁻⁼₊₋₌−＋－＝﹢﹣]/.test(text)) return true;
  // Treat ASCII '-' as a sign unless it only appears strictly between letters (e.g. "well-being").
  return /(?<!\p{L})-|-(?!\p{L})/u.test(text);
};

/** Ignore presentation-only punctuation, symbols and whitespace while keeping inline math/charge signs (+, -, =). */
export const normalizeAnswer = (text: string): string =>
  canonicalizeScriptText(text).replace(/[^\p{L}\p{N}+=-]/gu, "");

const normalizeAnswerWithoutSigns = (text: string): string =>
  canonicalizeScriptText(text).replace(/[\p{P}\p{S}\s]/gu, "");

export const answersMatch = (answer: string, expected: string): boolean => {
  const normalized = normalizeAnswer(answer);
  const normalizedExpected = normalizeAnswer(expected);
  if (normalized.length === 0 || normalizedExpected.length === 0) {
    return false;
  }
  if (normalized === normalizedExpected) {
    return true;
  }
  if (!hasExplicitMathSign(answer) && !hasExplicitMathSign(expected)) {
    const looseAnswer = normalizeAnswerWithoutSigns(answer);
    const looseExpected = normalizeAnswerWithoutSigns(expected);
    return looseAnswer.length > 0 && looseAnswer === looseExpected;
  }
  return false;
};

export const meaningMatches = (userAnswer: string, correctMeaning: string): boolean => {
  const normalized = normalizeAnswer(userAnswer);
  if (!normalized) return false;

  const rawParts = correctMeaning.split(/[,;/]/);
  const userHasSign = hasExplicitMathSign(userAnswer);

  return rawParts.some((rawPart) => {
    const partNormalized = normalizeAnswer(rawPart);
    if (!partNormalized) return false;
    if (
      partNormalized === normalized ||
      partNormalized.includes(normalized) ||
      normalized.includes(partNormalized)
    ) {
      return true;
    }
    if (!userHasSign && !hasExplicitMathSign(rawPart)) {
      const looseUser = normalizeAnswerWithoutSigns(userAnswer);
      const loosePart = normalizeAnswerWithoutSigns(rawPart);
      return Boolean(
        looseUser &&
          loosePart &&
          (loosePart === looseUser || loosePart.includes(looseUser) || looseUser.includes(loosePart)),
      );
    }
    return false;
  });
};