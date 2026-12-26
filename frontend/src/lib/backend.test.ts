import { describe, expect, it } from 'vitest';
import { backend } from './backend';

describe('backend browser fallback helpers', () => {
  it('computes aligned line diff rows in browser preview mode', async () => {
    const rows = await backend.computeLineDiff('a\nb\nc', 'a\nB\nc\nd');
    expect(rows).toEqual([
      { leftLine: 1, rightLine: 1, leftText: 'a', rightText: 'a', status: 'equal' },
      { leftLine: 2, rightLine: 2, leftText: 'b', rightText: 'B', status: 'modified' },
      { leftLine: 3, rightLine: 3, leftText: 'c', rightText: 'c', status: 'equal' },
      { rightLine: 4, leftText: '', rightText: 'd', status: 'added' },
    ]);
  });

  it('returns default storage stats when Wails bridge is absent', async () => {
    const stats = await backend.getStorageStats();
    expect(stats.snapshotCount).toBe(0);
    expect(stats.sizeBytes).toBe(0);
  });
});
