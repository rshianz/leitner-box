export interface WrittenTestEntry {
  cardId: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

export interface WrittenTestSummary {
  total: number;
  correct: number;
  incorrect: number;
  successPercent: number;
}

/**
 * Written exam comparison is deterministic: only leading and trailing
 * whitespace is ignored. No fuzzy matching is applied.
 */
export function normalizeWrittenAnswer(value: string): string {
  return value.trim();
}

export function isWrittenAnswerCorrect(userAnswer: string, correctAnswer: string): boolean {
  return normalizeWrittenAnswer(userAnswer) === normalizeWrittenAnswer(correctAnswer);
}

export function summarizeWrittenTest(entries: readonly WrittenTestEntry[]): WrittenTestSummary {
  const correct = entries.filter((entry) => entry.isCorrect).length;
  const total = entries.length;
  return {
    total,
    correct,
    incorrect: total - correct,
    successPercent: total === 0 ? 0 : Math.round((correct / total) * 100),
  };
}
