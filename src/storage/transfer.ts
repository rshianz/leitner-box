import type { AppData } from '../domain/models';
import { parseAppData } from './validation';

export const EXPORT_APP_NAME = 'leitner-box';
export const EXPORT_VERSION = 1;

export type ImportResult =
  | { ok: true; data: AppData }
  | { ok: false; error: string };

export function exportData(data: AppData, now: number): string {
  const payload = {
    app: EXPORT_APP_NAME,
    version: EXPORT_VERSION,
    exportedAt: now,
    decks: data.decks,
    cards: data.cards,
    settings: data.settings,
    session: data.session,
    lastSession: data.lastSession,
  };
  return JSON.stringify(payload, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates the complete file before anything is written. On any problem the
 * result is an error and the caller must leave existing data untouched.
 */
export function importData(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The selected file is not valid JSON.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'The selected file does not contain a JSON object.' };
  }
  if (parsed.app !== EXPORT_APP_NAME) {
    return { ok: false, error: 'This file is not a Leitner Box export.' };
  }
  if (parsed.version !== EXPORT_VERSION) {
    return {
      ok: false,
      error: `Unsupported export version. Expected version ${EXPORT_VERSION}.`,
    };
  }

  const result = parseAppData(parsed, 'strict');
  if (result.issues.length > 0) {
    const details = result.issues.slice(0, 3).join(' ');
    return { ok: false, error: `The file is invalid. ${details}` };
  }

  return { ok: true, data: result.data };
}
