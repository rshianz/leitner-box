import { describe, expect, it } from 'vitest';
import {
  createClozeCards,
  parseCloze,
  reconcileClozeCards,
  renderClozeFullText,
  renderClozeQuestion,
} from './cloze';
import type { Flashcard } from './models';

const NOW = 1_700_000_000_000;

function parseBlanks(text: string) {
  const result = parseCloze(text);
  if (!result.ok) {
    throw new Error(`Expected valid cloze text, got: ${result.error}`);
  }
  return result.blanks;
}

describe('cloze parsing', () => {
  it('creates one blank', () => {
    const blanks = parseBlanks('The capital of Iran is [[Tehran]].');
    expect(blanks).toHaveLength(1);
    expect(blanks[0]?.text).toBe('Tehran');
  });

  it('creates multiple blanks', () => {
    const blanks = parseBlanks('The [[CPU]] executes instructions and uses [[RAM]] for storage.');
    expect(blanks.map((blank) => blank.text)).toEqual(['CPU', 'RAM']);
    expect(new Set(blanks.map((blank) => blank.key)).size).toBe(2);
  });

  it('rejects unclosed brackets', () => {
    const result = parseCloze('The capital is [[Tehran.');
    expect(result.ok).toBe(false);
  });

  it('rejects an empty blank', () => {
    const result = parseCloze('The capital is [[]].');
    expect(result.ok).toBe(false);
  });

  it('rejects text without blanks', () => {
    const result = parseCloze('The capital of Iran is Tehran.');
    expect(result.ok).toBe(false);
  });

  it('rejects a closing marker without an opening marker', () => {
    const result = parseCloze('The capital is Tehran]].');
    expect(result.ok).toBe(false);
  });
});

describe('cloze rendering', () => {
  const text = 'The [[CPU]] uses [[RAM]] for temporary storage.';

  it('hides only the target blank in the question', () => {
    const [first, second] = parseBlanks(text);
    expect(first && second).toBeTruthy();
    const question = renderClozeQuestion(text, first?.key ?? '');
    expect(question).toBe('The ______ uses RAM for temporary storage.');
    const otherQuestion = renderClozeQuestion(text, second?.key ?? '');
    expect(otherQuestion).toBe('The CPU uses ______ for temporary storage.');
  });

  it('reveals every blank in the full answer text', () => {
    expect(renderClozeFullText(text)).toBe('The CPU uses RAM for temporary storage.');
  });
});

describe('cloze card generation and editing', () => {
  it('generates independent cards in Box 1, due immediately', () => {
    const cards = createClozeCards({
      text: 'The [[CPU]] uses [[RAM]].',
      deckId: 'deck-1',
      now: NOW,
      groupId: 'group-1',
    });
    expect(cards).toHaveLength(2);
    expect(cards[0]?.id).not.toBe(cards[1]?.id);
    for (const card of cards) {
      expect(card.box).toBe(1);
      expect(card.nextReviewAt).toBe(NOW);
      expect(card.deckId).toBe('deck-1');
      expect(card.cloze?.groupId).toBe('group-1');
    }
    expect(cards[0]?.answer).toBe('CPU');
    expect(cards[1]?.answer).toBe('RAM');
  });

  it('preserves box, review time and id of unchanged blanks', () => {
    const original = createClozeCards({
      text: 'The [[CPU]] uses [[RAM]].',
      deckId: 'deck-1',
      now: NOW,
      groupId: 'group-1',
    });
    const cpu = original.find((card) => card.answer === 'CPU');
    const ram = original.find((card) => card.answer === 'RAM');
    expect(cpu && ram).toBeTruthy();
    const scheduled: Flashcard[] = original.map((card) =>
      card.answer === 'CPU'
        ? { ...card, box: 4, nextReviewAt: NOW + 8 * 86_400_000 }
        : card,
    );

    const result = reconcileClozeCards({
      existing: scheduled,
      text: 'The [[CPU]] uses [[RAM]] for temporary storage.',
      deckId: 'deck-1',
      now: NOW + 1000,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.cards).toHaveLength(2);
    expect(result.addedCount).toBe(0);
    expect(result.removedCount).toBe(0);
    const updatedCpu = result.cards.find((card) => card.answer === 'CPU');
    expect(updatedCpu?.id).toBe(cpu?.id);
    expect(updatedCpu?.box).toBe(4);
    expect(updatedCpu?.nextReviewAt).toBe(NOW + 8 * 86_400_000);
    expect(updatedCpu?.question).toBe('The ______ uses RAM for temporary storage.');
  });

  it('adds cards for new blanks and removes cards for deleted blanks', () => {
    const original = createClozeCards({
      text: 'The [[CPU]] uses [[RAM]].',
      deckId: 'deck-1',
      now: NOW,
      groupId: 'group-1',
    });
    const ram = original.find((card) => card.answer === 'RAM');
    expect(ram).toBeTruthy();

    const result = reconcileClozeCards({
      existing: original,
      text: 'The [[CPU]] uses [[cache]].',
      deckId: 'deck-1',
      now: NOW + 500,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.cards.map((card) => card.answer)).toEqual(['CPU', 'cache']);
    expect(result.addedCount).toBe(1);
    expect(result.removedCount).toBe(1);
    expect(result.removedIds).toContain(ram?.id);
    const cache = result.cards.find((card) => card.answer === 'cache');
    expect(cache?.id).not.toBe(ram?.id);
  });

  it('rejects invalid edits without producing cards', () => {
    const original = createClozeCards({
      text: 'The [[CPU]] uses [[RAM]].',
      deckId: 'deck-1',
      now: NOW,
      groupId: 'group-1',
    });
    const result = reconcileClozeCards({
      existing: original,
      text: 'The CPU uses RAM.',
      deckId: 'deck-1',
      now: NOW + 5,
    });
    expect(result.ok).toBe(false);
  });
});
