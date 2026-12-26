import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  GitCompareArrows,
  XCircle,
} from 'lucide-react';
import { FileDropZone } from '../components/FileDropZone';
import { backend } from '../lib/backend';
import type { NavPage, SpecSummary, ValidationResult } from '../types/domain';

interface DashboardPageProps {
  onNavigate: (page: NavPage) => void;
  onQuickValidated: (res: ValidationResult, rawContent?: string) => void;
  onInspectSnapshot: (snapshotId: string) => void;
  onComparePair: (baseId: string, targetId: string) => void;
}

export function DashboardPage({
  onNavigate,
  onQuickValidated,
  onInspectSnapshot,
  onComparePair,
}: DashboardPageProps) {
  const [history, setHistory] = useState<SpecSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    backend
      .listHistory()
      .then(setHistory)
      .catch(() => setHistory([]));
  }, []);

  const validCount = history.filter((h) => h.valid).length;
  const totalWarnings = history.reduce((acc, h) => acc + h.warningCount, 0);

  const handleQuickNativeImport = async (filePath: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [res, loaded] = await Promise.all([
        backend.importAndValidate(filePath),
        backend.loadSpecContent({ filePath }),
      ]);
      onQuickValidated(res, loaded.rawContent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Quick import failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickRawImport = async (fileName: string, rawContent: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await backend.validateRaw(fileName, rawContent);
      onQuickValidated(res, rawContent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Quick validation failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section aria-label="Workspace Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Stored Snapshots</span>
            <Database className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {history.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Persisted in local SQLite
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Valid Specifications</span>
            <FileCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
            {validCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            OpenAPI 3.0 & 3.1 compliant
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Codegen Diagnostics</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-amber-600 dark:text-amber-400">
            {totalWarnings}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Warnings across saved history
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Quick Comparison
            </span>
            <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
              {history.length >= 2
                ? 'Compare your two most recently imported specifications.'
                : 'Import two specification versions to detect breaking changes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              history.length >= 2
                ? onComparePair(history[1].id, history[0].id)
                : onNavigate('compare')
            }
            className="mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-slate-200 dark:text-slate-900 transition-colors"
          >
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            {history.length >= 2 ? 'Compare Latest Two' : 'Open Compare View'}
          </button>
        </div>
      </section>

      <section aria-label="Quick Import">
        <FileDropZone
          label="Quick Import & Validate Specification"
          helperText="Drop any YAML or JSON OpenAPI file to validate syntax, check codegen issues, and snapshot locally"
          disabled={isLoading}
          onNativeFilePathSelected={handleQuickNativeImport}
          onRawFileLoaded={handleQuickRawImport}
          onError={setErrorMsg}
        />
        {errorMsg && (
          <p role="alert" className="mt-2 text-xs text-rose-600 dark:text-rose-400">
            {errorMsg}
          </p>
        )}
      </section>

      <section
        aria-label="Recent Specifications"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Specification Snapshots
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:text-teal-700 dark:text-teal-400"
          >
            View All History
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No specifications imported yet. Drop an OpenAPI YAML or JSON file above to begin.
          </div>
        ) : (
          <ul role="list" className="divide-y divide-slate-200 dark:divide-slate-800">
            {history.slice(0, 5).map((item) => (
              <li
                key={item.id}
                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {item.valid ? (
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-500 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-500 shrink-0" aria-hidden="true" />
                    )}
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </span>
                    {item.version && (
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        v{item.version}
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {item.format}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {item.fileName} • {item.endpointCount} endpoints • {item.warningCount} warnings
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectSnapshot(item.id)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  Inspect &amp; Edit
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
