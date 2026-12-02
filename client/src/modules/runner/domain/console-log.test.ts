import { describe, expect, it } from 'vitest';
import type { ConsoleEntry } from '../ui/ConsolePanel';
import { appendConsoleEntry } from './console-log';

describe('appendConsoleEntry', () => {
  it('keeps the newest 500 entries and truncates long text', () => {
    let entries: ConsoleEntry[] = [];
    for (let index = 0; index < 600; index += 1) {
      entries = appendConsoleEntry(entries, { id: String(index), level: 'log', text: 'x'.repeat(20_000) });
    }

    expect(entries).toHaveLength(500);
    expect(entries.at(-1)?.id).toBe('599');
    expect(entries[0]?.id).toBe('100');
    expect(entries[0]?.text).toBe(`${'x'.repeat(10_000)}…`);
    const exact = { id: 'exact', level: 'log' as const, text: 'y'.repeat(10_000) };
    expect(appendConsoleEntry([], exact)).toEqual([exact]);
  });
});
