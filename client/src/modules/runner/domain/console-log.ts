import type { ConsoleEntry } from '../ui/ConsolePanel';

const MAX_ENTRIES = 500;
const MAX_TEXT_LENGTH = 10_000;

/** Snippet code is untrusted: an endless logging loop must not exhaust the application's memory. */
export const appendConsoleEntry = (entries: ConsoleEntry[], entry: ConsoleEntry): ConsoleEntry[] => [
  ...entries.slice(1 - MAX_ENTRIES),
  entry.text.length > MAX_TEXT_LENGTH ? { ...entry, text: `${entry.text.slice(0, MAX_TEXT_LENGTH)}…` } : entry,
];
