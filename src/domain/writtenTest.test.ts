import { describe, expect, it } from 'vitest';
import { isWrittenAnswerCorrect, summarizeWrittenTest } from './writtenTest';
import type { WrittenTestEntry } from './writtenTest';

describe('written exam comparison', () => {
  it('accepts an exact answer', () => {
    expect(isWrittenAnswerCorrect('Tehran', 'Tehran')).toBe(true);
  });

  it('ignores leading and trailing whitespace', () => {
    expect(isWrittenAnswerCorrect('  Tehran  ', 'Tehran')).toBe(true);
    expect(isWrittenAnswerCorrect('Tehran', '  Tehran ')).toBe(true);
  });

  it('rejects a different answer', () => {
    expect(isWrittenAnswerCorrect('Teheran', 'Tehran')).toBe(false);
    expect(isWrittenAnswerCorrect('', 'Tehran')).toBe(false);
  });
});

describe('written exam summary', () => {
  it('counts correct and incorrect answers', () => {
    const entries: WrittenTestEntry[] = [
      {
        cardId: '1',
        question: 'Q1',
        userAnswer: 'A',
        correctAnswer: 'A',
        isCorrect: true,
      },
      {
        cardId: '2',
        question: 'Q2',
        userAnswer: 'B',
        correctAnswer: 'C',
        isCorrect: false,
      },
    ];
    expect(summarizeWrittenTest(entries)).toEqual({
      total: 2,
      correct: 1,
      incorrect: 1,
      successPercent: 50,
    });
  });

  it('handles an empty exam', () => {
    expect(summarizeWrittenTest([])).toEqual({
      total: 0,
      correct: 0,
      incorrect: 0,
      successPercent: 0,
    });
  });
});
