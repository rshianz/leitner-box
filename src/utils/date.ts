import type { IntervalUnit } from '../domain/models';
import { TIMER_WARNING_SECONDS } from '../domain/models';

export function formatDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${seconds}s`;
}

export function formatDueLabel(nextReviewAt: number, now: number): string {
  if (nextReviewAt <= now) {
    return 'Due now';
  }
  const diff = nextReviewAt - now;
  const minutes = Math.ceil(diff / 60000);
  if (minutes < 60) {
    return `in ${minutes} min`;
  }
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) {
    return `in ${hours} h`;
  }
  const days = Math.ceil(hours / 24);
  return `in ${days} d`;
}

export function formatInterval(count: number, unit: IntervalUnit): string {
  const label = count === 1 ? unit.slice(0, -1) : unit;
  return `${count} ${label}`;
}

export function formatRemainingSeconds(remainingMs: number): string {
  return `${Math.max(0, Math.ceil(remainingMs / 1000))}s`;
}

export function isTimerWarning(remainingMs: number): boolean {
  return remainingMs <= TIMER_WARNING_SECONDS * 1000;
}

export function formatFileDate(date: Date): string {
  const pad = (value: number) => value.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
