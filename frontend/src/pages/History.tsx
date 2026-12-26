import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  GitCompareArrows,
  History as HistoryIcon,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { backend } from '../lib/backend';
import type { SpecSummary } from '../types/domain';

interface HistoryPageProps {
  onInspectSnapshot: (snapshotId: string) => void;
  onSelectForCompare: (role: 'base' | 'target', snapshotId: string) => void;
  onNavigateValidate: () => void;
}

function formatTimestamp(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryPage({
  onInspectSnapshot,
  onSelectForCompare,
  onNavigateValidate,
}: HistoryPageProps) {
  const [items, setItems] = useState<SpecSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHistory = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const list = await backend.listHistory();
      setItems(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load local history');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      await backend.deleteHistoryItem(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete snapshot');
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.fileName.toLowerCase().includes(q) ||
        it.version.toLowerCase().includes(q) ||
        it.canonicalHash.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Full raw OpenAPI snapshots stored locally in SQLite — available even if original disk files are moved or deleted.
          </p>
        </div>

        <div className="relative">
          <Search
            className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title, file, version, hash..."
            aria-label="Search version history"
            className="pl-8 pr-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs w-full sm:w-72 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800/80 dark:bg-rose-950/50 p-4 text-xs text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <HistoryIcon className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No specification snapshots yet
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Every specification you import or validate is snapshotted locally so your team can track and compare API versions without Git.
          </p>
          <button
            type="button"
            onClick={onNavigateValidate}
            className="mt-4 px-4 py-2 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 text-white"
          >
            Import First Specification
          </button>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Specification</th>
                <th className="py-2.5 px-3 font-medium">Format / OAS</th>
                <th className="py-2.5 px-3 font-medium">Validation</th>
                <th className="py-2.5 px-3 font-medium">SHA-256</th>
                <th className="py-2.5 px-3 font-medium">Imported</th>
                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {item.title}{' '}
                      {item.version && (
                        <span className="ml-1 px-1.5 py-0.5 rounded font-mono text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          v{item.version}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.fileName} • {item.endpointCount} endpoints
                    </div>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="px-1.5 py-0.5 rounded font-mono uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 mr-1.5">
                      {item.format}
                    </span>
                    {item.openApiVersion && (
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {item.openApiVersion}
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {item.valid ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Valid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.errorCount} err
                        </span>
                      )}
                      {item.warningCount > 0 && (
                        <span className="text-amber-600 dark:text-amber-400">
                          ({item.warningCount} warn)
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {item.canonicalHash ? item.canonicalHash.slice(0, 10) : '—'}
                  </td>

                  <td className="py-3 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatTimestamp(item.createdAt)}
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspectSnapshot(item.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectForCompare('base', item.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        <GitCompareArrows className="h-3 w-3" aria-hidden="true" />
                        As Base
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectForCompare('target', item.id)}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        As Target
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.fileName} from history`}
                        onClick={() => void handleDelete(item.id)}
                        className="p-1.5 rounded border border-transparent hover:border-rose-200 hover:bg-rose-50 dark:hover:border-rose-900 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
