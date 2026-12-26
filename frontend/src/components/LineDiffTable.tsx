import { useMemo, useState } from 'react';
import { Filter } from 'lucide-react';
import type { LineDiffRow } from '../types/domain';

interface LineDiffTableProps {
  rows: LineDiffRow[];
  baseLabel: string;
  targetLabel: string;
  wordWrap: boolean;
}

export function LineDiffTable({
  rows,
  baseLabel,
  targetLabel,
  wordWrap,
}: LineDiffTableProps) {
  const [changesOnly, setChangesOnly] = useState(false);

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let modified = 0;
    for (const r of rows) {
      if (r.status === 'added') added += 1;
      else if (r.status === 'removed') removed += 1;
      else if (r.status === 'modified') modified += 1;
    }
    return { added, removed, modified, totalChanges: added + removed + modified };
  }, [rows]);

  const visibleRows = useMemo(() => {
    if (!changesOnly) return rows;
    const keep = new Set<number>();
    rows.forEach((r, idx) => {
      if (r.status !== 'equal') {
        for (let c = Math.max(0, idx - 2); c <= Math.min(rows.length - 1, idx + 2); c += 1) {
          keep.add(c);
        }
      }
    });
    return rows.filter((_, idx) => keep.has(idx));
  }, [rows, changesOnly]);

  const wsClass = wordWrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre';

  return (
    <div className="flex flex-col">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 font-mono">
          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
            +{stats.added} added
          </span>
          <span className="text-rose-700 dark:text-rose-400 font-medium">
            -{stats.removed} removed
          </span>
          <span className="text-amber-700 dark:text-amber-400 font-medium">
            ~{stats.modified} modified
          </span>
        </div>

        <button
          type="button"
          onClick={() => setChangesOnly((prev) => !prev)}
          aria-pressed={changesOnly}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
            changesOnly
              ? 'bg-teal-600 text-white border-teal-600'
              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Filter className="h-3 w-3" aria-hidden="true" />
          {changesOnly ? 'Showing Changed Hunks (±2 lines)' : 'Show Changed Hunks Only'}
        </button>
      </div>

      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 text-xs font-mono font-medium text-slate-700 dark:text-slate-300">
        <div className="px-3 py-1.5 border-r border-slate-200 dark:border-slate-800 truncate">
          Base: {baseLabel}
        </div>
        <div className="px-3 py-1.5 truncate">Target: {targetLabel}</div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {stats.totalChanges === 0
            ? 'Files have zero line-level text differences.'
            : 'No lines match the current filter.'}
        </div>
      ) : (
        <div className="max-h-[540px] overflow-auto font-mono text-xs leading-5">
          <table className="w-full border-collapse table-fixed">
            <colgroup>
              <col className="w-12" />
              <col className="w-6" />
              <col />
              <col className="w-12" />
              <col className="w-6" />
              <col />
            </colgroup>
            <tbody>
              {visibleRows.map((row, idx) => {
                const leftBg =
                  row.status === 'removed'
                    ? 'bg-rose-50 text-rose-950 dark:bg-rose-950/45 dark:text-rose-100'
                    : row.status === 'modified'
                      ? 'bg-amber-50/90 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100'
                      : row.status === 'added'
                        ? 'bg-slate-50/80 dark:bg-slate-950/60'
                        : 'text-slate-800 dark:text-slate-200';

                const rightBg =
                  row.status === 'added'
                    ? 'bg-emerald-50 text-emerald-950 dark:bg-emerald-950/45 dark:text-emerald-100'
                    : row.status === 'modified'
                      ? 'bg-amber-50/90 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100'
                      : row.status === 'removed'
                        ? 'bg-slate-50/80 dark:bg-slate-950/60'
                        : 'text-slate-800 dark:text-slate-200';

                const leftMarker =
                  row.status === 'removed' ? '-' : row.status === 'modified' ? '~' : ' ';
                const rightMarker =
                  row.status === 'added' ? '+' : row.status === 'modified' ? '~' : ' ';

                return (
                  <tr
                    key={`${row.leftLine ?? 0}-${row.rightLine ?? 0}-${idx}`}
                    className="border-b border-slate-100 dark:border-slate-800/60"
                  >
                    <td className="px-2 py-0.5 text-right select-none text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-950 border-r border-slate-200/70 dark:border-slate-800">
                      {row.leftLine ?? ''}
                    </td>
                    <td className={`text-center select-none font-semibold ${leftBg}`}>
                      {leftMarker}
                    </td>
                    <td
                      className={`px-2 py-0.5 overflow-x-auto border-r border-slate-200 dark:border-slate-800 ${wsClass} ${leftBg}`}
                    >
                      {row.leftText}
                    </td>
                    <td className="px-2 py-0.5 text-right select-none text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-950 border-r border-slate-200/70 dark:border-slate-800">
                      {row.rightLine ?? ''}
                    </td>
                    <td className={`text-center select-none font-semibold ${rightBg}`}>
                      {rightMarker}
                    </td>
                    <td className={`px-2 py-0.5 overflow-x-auto ${wsClass} ${rightBg}`}>
                      {row.rightText}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
