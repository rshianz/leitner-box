import type { ClozeOrigin, Flashcard } from './models';
import { createId } from '../utils/id';

const OPEN = '[[';
const CLOSE = ']]';
export const CLOZE_HIDDEN = '______';

export interface ClozeBlank {
  /** Stable identity of a blank within one source text. */
  key: string;
  /** Visible text of the blank, trimmed. */
  text: string;
}

export type ClozeParseResult =
  | { ok: true; blanks: ClozeBlank[] }
  | { ok: false; error: string };

export type ClozeReconcileResult =
  | {
      ok: true;
      cards: Flashcard[];
      removedIds: string[];
      addedCount: number;
      removedCount: number;
    }
  | { ok: false; error: string };

function normalizedBlankText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Walks the source text and yields blanks with keys. The same scan is used for
 * parsing, rendering and reconciliation so that blank identity is consistent.
 * Returns `null` when the text is syntactically invalid.
 */
function scanBlanks(
  text: string,
  visit: (blank: ClozeBlank, start: number, end: number) => void,
): { ok: true } | { ok: false; error: string } {
  const seen = new Map<string, number>();
  let index = 0;
  let count = 0;

  while (index < text.length) {
    if (text.startsWith(OPEN, index)) {
      const end = text.indexOf(CLOSE, index + OPEN.length);
      if (end === -1) {
        return { ok: false, error: 'Unclosed "[[" — every blank must end with "]]".' };
      }
      const content = text.slice(index + OPEN.length, end);
      if (content.includes(OPEN)) {
        return { ok: false, error: 'A blank cannot contain another "[[" inside it.' };
      }
      const visible = content.trim();
      if (visible.length === 0) {
        return { ok: false, error: 'A blank cannot be empty. Put the hidden text between [[ and ]].' };
      }
      const normalized = normalizedBlankText(visible);
      const occurrence = seen.get(normalized) ?? 0;
      seen.set(normalized, occurrence + 1);
      visit({ key: `${normalized}#${occurrence}`, text: visible }, index, end + CLOSE.length);
      count += 1;
      index = end + CLOSE.length;
      continue;
    }
    if (text.startsWith(CLOSE, index)) {
      return { ok: false, error: 'Found "]]" without a matching "[[" before it.' };
    }
    index += 1;
  }

  if (count === 0) {
    return { ok: false, error: 'Add at least one blank using the [[hidden text]] syntax.' };
  }
  return { ok: true };
}

export function parseCloze(text: string): ClozeParseResult {
  const blanks: ClozeBlank[] = [];
  const result = scanBlanks(text, (blank) => {
    blanks.push(blank);
  });
  if (!result.ok) {
    return result;
  }
  return { ok: true, blanks };
}

function replaceBlanks(text: string, replace: (blank: ClozeBlank) => string): string {
  const result = scanBlanks(text, () => undefined);
  if (!result.ok) {
    return text;
  }
  const seen = new Map<string, number>();
  let output = '';
  let index = 0;

  while (index < text.length) {
    if (text.startsWith(OPEN, index)) {
      const end = text.indexOf(CLOSE, index + OPEN.length);
      if (end === -1) {
        output += text.slice(index);
        break;
      }
      const visible = text.slice(index + OPEN.length, end).trim();
      const normalized = normalizedBlankText(visible);
      const occurrence = seen.get(normalized) ?? 0;
      seen.set(normalized, occurrence + 1);
      output += replace({ key: `${normalized}#${occurrence}`, text: visible });
      index = end + CLOSE.length;
      continue;
    }
    output += text.charAt(index);
    index += 1;
  }
  return output;
}

/** Question text where only the target blank is hidden. */
export function renderClozeQuestion(text: string, key: string): string {
  return replaceBlanks(text, (blank) => (blank.key === key ? CLOZE_HIDDEN : blank.text));
}

/** Full sentence with every blank visible, used on the answer side. */
export function renderClozeFullText(text: string): string {
  return replaceBlanks(text, (blank) => blank.text);
}

export function createClozeCards(params: {
  text: string;
  deckId: string;
  now: number;
  groupId?: string;
  makeId?: (prefix: string) => string;
}): Flashcard[] {
  const parsed = parseCloze(params.text);
  if (!parsed.ok) {
    return [];
  }
  const groupId = params.groupId ?? createId('cloze');
  const makeId = params.makeId ?? createId;

  return parsed.blanks.map((blank) => ({
    id: makeId('card'),
    deckId: params.deckId,
    question: renderClozeQuestion(params.text, blank.key),
    answer: blank.text,
    box: 1,
    nextReviewAt: params.now,
    createdAt: params.now,
    updatedAt: params.now,
    cloze: { groupId, key: blank.key, text: params.text },
  }));
}

/**
 * Re-generates the cards of one cloze group after its source text changed.
 * Cards whose blank still exists keep their id, box and review schedule.
 */
export function reconcileClozeCards(params: {
  existing: readonly Flashcard[];
  text: string;
  deckId: string;
  now: number;
  makeId?: (prefix: string) => string;
}): ClozeReconcileResult {
  const parsed = parseCloze(params.text);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  const existingByKey = new Map<string, Flashcard>();
  for (const card of params.existing) {
    if (card.cloze) {
      existingByKey.set(card.cloze.key, card);
    }
  }

  const keys = new Set<string>();
  const cards: Flashcard[] = [];
  let addedCount = 0;

  for (const blank of parsed.blanks) {
    keys.add(blank.key);
    const current = existingByKey.get(blank.key);
    const currentCloze = current?.cloze;
    if (current && currentCloze) {
      const cloze: ClozeOrigin = { ...currentCloze, text: params.text };
      cards.push({
        ...current,
        question: renderClozeQuestion(params.text, blank.key),
        answer: blank.text,
        updatedAt: params.now,
        cloze,
      });
    } else {
      addedCount += 1;
      cards.push({
        id: (params.makeId ?? createId)('card'),
        deckId: params.deckId,
        question: renderClozeQuestion(params.text, blank.key),
        answer: blank.text,
        box: 1,
        nextReviewAt: params.now,
        createdAt: params.now,
        updatedAt: params.now,
        cloze: {
          groupId: params.existing[0]?.cloze?.groupId ?? 'cloze',
          key: blank.key,
          text: params.text,
        },
      });
    }
  }

  const removedIds: string[] = [];
  for (const card of params.existing) {
    if (card.cloze && !keys.has(card.cloze.key)) {
      removedIds.push(card.id);
    }
  }

  return {
    ok: true,
    cards,
    removedIds,
    addedCount,
    removedCount: removedIds.length,
  };
}
