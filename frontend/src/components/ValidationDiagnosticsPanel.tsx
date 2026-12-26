import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Search, XCircle } from 'lucide-react';
import type { IssueCategory, ValidationResult } from '../types/domain';
import { SeverityBadge } from './SeverityBadge';

type FilterTab = 'all' | IssueCategory;

interface ValidationDiagnosticsPanelProps {
  result: ValidationResult;
  isDirty: boolean;
  onJumpToLine?: (line: number) => void;
}

export function ValidationDiagnosticsPanel({
  result,
  isDirty,
  onJumpToLine,
}: ValidationDiagnosticsPanelProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const countsByCategory = useMemo(() => {
    const counts = { all: 0, syntax: 0, openapi: 0, codegen: 0 };
    for (const issue of result.issues) {
      counts.all += 1;
      counts[issue.category] += 1;
    }
    return counts;
  }, [result]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.issues.filter((iss) => {
      if (activeTab !== 'all' && iss.category !== activeTab) return false;
      if (!q) return true;
      return (
        iss.message.toLowerCase().includes(q) ||
        iss.code.toLowerCase().includes(q) ||
        (iss.location?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [result, activeTab, searchQuery]);

  return (
    <div className="space-y-4">
      <section
        aria-label="Specification Summary"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {result.summary.title}
              </h2>
              {result.summary.version && (
                <span className="px-2 py-0.5 rounded text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  v{result.summary.version}
                </span>
              )}
              {result.summary.openApiVersion && (
                <span className="px-2 py-0.5 rounded text-xs font-mono bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                  OAS {result.summary.openApiVersion}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
              {result.summary.endpointCount} endpoints
              {result.summary.canonicalHash
                ? ` • sha256:${result.summary.canonicalHash.slice(0, 12)}`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isDirty && (
              <span className="px-2 py-1 rounded text-xs font-medium bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                Stale (Re-Validate)
              </span>
            )}
            {result.valid ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Valid
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Failed
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-md bg-slate-50 dark:bg-slate-950 px-3 py-2 border border-slate-200/60 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">Errors</span>
            <p className="text-base font-semibold text-rose-600 dark:text-rose-400">
              {result.summary.errorCount}
            </p>
          </div>
          <div className="rounded-md bg-slate-50 dark:bg-slate-950 px-3 py-2 border border-slate-200/60 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">Warnings</span>
            <p className="text-base font-semibold text-amber-600 dark:text-amber-400">
              {result.summary.warningCount}
            </p>
          </div>
          <div className="rounded-md bg-slate-50 dark:bg-slate-950 px-3 py-2 border border-slate-200/60 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">Syntax</span>
            <p className="text-xs font-semibold mt-1 text-slate-800 dark:text-slate-200">
              {result.syntaxValid ? 'Passed' : 'Syntax Error'}
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Diagnostic Issues"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      >
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-1.5 flex-wrap" role="tablist">
            {(
              [
                { id: 'all', label: `All (${countsByCategory.all})` },
                { id: 'syntax', label: `Syntax (${countsByCategory.syntax})` },
                { id: 'openapi', label: `OpenAPI (${countsByCategory.openapi})` },
                { id: 'codegen', label: `Codegen (${countsByCategory.codegen})` },
              ] as { id: FilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  activeTab === tab.id
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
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
              placeholder="Filter issues or endpoints..."
              aria-label="Filter validation issues"
              className="pl-8 pr-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs w-full focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              No issues in this view
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {result.issues.length === 0
                ? 'Syntax, OpenAPI compliance, and frontend codegen checks all passed.'
                : 'Try switching category tabs or clearing the search filter.'}
            </p>
          </div>
        ) : (
          <ul
            role="list"
            className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[440px] overflow-y-auto"
          >
            {filteredIssues.map((iss, idx) => (
              <li key={`${iss.code}-${iss.location ?? ''}-${idx}`} className="p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <SeverityBadge severity={iss.severity} />
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {iss.code}
                    </span>
                    {iss.location && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-700 dark:text-slate-200">
                        {iss.location}
                      </span>
                    )}
                  </div>

                  {iss.line && iss.line > 0 && onJumpToLine ? (
                    <button
                      type="button"
                      onClick={() => onJumpToLine(iss.line!)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                    >
                      Line {iss.line}
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-xs uppercase tracking-wider text-slate-400">
                      {iss.category}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                  {iss.message}
                </p>
                {iss.suggestion && (
                  <p className="text-xs text-teal-800 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/30 px-2.5 py-1.5 rounded border border-teal-200/70 dark:border-teal-900/60">
                    Fix tip: {iss.suggestion}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
