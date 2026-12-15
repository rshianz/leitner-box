import type { AppData } from '../domain/models';
import { emptyAppData, isRecord, parseAppData } from './validation';

export const STORAGE_KEY = 'leitner-box:data';
export const BACKUP_KEY = 'leitner-box:corrupt-backup';
export const STORAGE_VERSION = 1;

/** Minimal storage contract so the logic can be tested without a browser. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LoadedData {
  data: AppData;
  warnings: string[];
}

export function loadData(storage: KeyValueStorage): LoadedData {
  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      data: emptyAppData(),
      warnings: ['LocalStorage could not be read. The app started with empty data.'],
    };
  }

  if (raw === null || raw.trim() === '') {
    return { data: emptyAppData(), warnings: [] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    try {
      storage.setItem(BACKUP_KEY, raw);
    } catch {
      // Backing up is best effort; the app must still start.
    }
    return {
      data: emptyAppData(),
      warnings: [
        'Saved data was not valid JSON. The app started with empty data and kept a backup of the unreadable value.',
      ],
    };
  }

  if (!isRecord(parsed)) {
    return {
      data: emptyAppData(),
      warnings: ['Saved data had an unexpected shape. The app started with empty data.'],
    };
  }

  const warnings: string[] = [];
  if (parsed.version !== STORAGE_VERSION) {
    warnings.push('Saved data came from a different schema version. Readable fields were recovered.');
  }

  const result = parseAppData(parsed, 'lenient');
  return { data: result.data, warnings: [...warnings, ...result.issues] };
}

export function saveData(
  storage: KeyValueStorage,
  data: AppData,
): { ok: true } | { ok: false; error: string } {
  const payload = {
    version: STORAGE_VERSION,
    decks: data.decks,
    cards: data.cards,
    settings: data.settings,
    session: data.session,
    lastSession: data.lastSession,
  };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Changes could not be saved. LocalStorage may be full or disabled in this browser.',
    };
  }
}
