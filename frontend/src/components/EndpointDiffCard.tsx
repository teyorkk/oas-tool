import { useState } from 'react';
import { ChevronDown, ChevronRight, ShieldAlert } from 'lucide-react';
import { ChangeTypeBadge } from './SeverityBadge';
import type { EndpointDiff } from '../types/domain';

const METHOD_STYLES: Record<string, string> = {
  GET: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  POST: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  PUT: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  PATCH: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  DELETE: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
};

export function EndpointDiffCard({ endpoint }: { endpoint: EndpointDiff }) {
  const [expanded, setExpanded] = useState(endpoint.breaking || endpoint.changeType !== 'added');
  const methodStyle =
    METHOD_STYLES[endpoint.method] ??
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  const hasDetails =
    (endpoint.breakingReasons && endpoint.breakingReasons.length > 0) ||
    (endpoint.notes && endpoint.notes.length > 0) ||
    (endpoint.schemaChanges && endpoint.schemaChanges.length > 0);

  return (
    <article
      className={`rounded-lg border overflow-hidden bg-white dark:bg-slate-900 ${
        endpoint.breaking
          ? 'border-rose-300 dark:border-rose-800/90'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <button
        type="button"
        onClick={() => hasDetails && setExpanded((prev) => !prev)}
        aria-expanded={hasDetails ? expanded : undefined}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          {hasDetails ? (
            expanded ? (
              <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            )
          ) : (
            <span className="w-4 shrink-0" />
          )}
          <span
            className={`px-2 py-0.5 rounded border text-xs font-mono font-semibold ${methodStyle}`}
          >
            {endpoint.method}
          </span>
          <span className="text-sm font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
            {endpoint.path}
          </span>
          {endpoint.operationId && (
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              ({endpoint.operationId})
            </span>
          )}
        </div>

        <div className="shrink-0">
          <ChangeTypeBadge changeType={endpoint.changeType} breaking={endpoint.breaking} />
        </div>
      </button>

      {hasDetails && expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {endpoint.breakingReasons && endpoint.breakingReasons.length > 0 && (
            <div className="rounded-md border border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/40 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Breaking API Changes ({endpoint.breakingReasons.length})
              </div>
              <ul className="mt-1.5 space-y-1 text-xs text-rose-800 dark:text-rose-200 list-disc list-inside">
                {endpoint.breakingReasons.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          {endpoint.notes && endpoint.notes.length > 0 && (
            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
              {endpoint.notes.map((note, i) => (
                <li key={i}>• {note}</li>
              ))}
            </ul>
          )}

          {endpoint.schemaChanges && endpoint.schemaChanges.length > 0 && (
            <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 px-3 font-medium">Scope & Field</th>
                    <th className="py-2 px-3 font-medium">Base (Before)</th>
                    <th className="py-2 px-3 font-medium">Target (After)</th>
                    <th className="py-2 px-3 font-medium">Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {endpoint.schemaChanges.map((sc, i) => (
                    <tr key={`${sc.scope}-${sc.target}-${i}`}>
                      <td className="py-2 px-3 align-top">
                        <span className="uppercase text-[10px] tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 mr-1.5">
                          {sc.scope}
                        </span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {sc.target}
                        </span>
                        {sc.reason && (
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {sc.reason}
                          </p>
                        )}
                      </td>
                      <td className="py-2 px-3 align-top font-mono text-rose-700 dark:text-rose-300 bg-rose-50/30 dark:bg-rose-950/20">
                        {sc.before ?? '—'}
                      </td>
                      <td className="py-2 px-3 align-top font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/20">
                        {sc.after ?? '—'}
                      </td>
                      <td className="py-2 px-3 align-top whitespace-nowrap">
                        <ChangeTypeBadge changeType={sc.changeType} breaking={sc.breaking} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
