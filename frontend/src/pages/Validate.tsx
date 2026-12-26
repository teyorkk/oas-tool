import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  FileCode2,
  Search,
  XCircle,
} from 'lucide-react';
import { FileDropZone } from '../components/FileDropZone';
import { SeverityBadge } from '../components/SeverityBadge';
import { backend } from '../lib/backend';
import type { IssueCategory, ValidationResult } from '../types/domain';

type FilterTab = 'all' | IssueCategory;

interface ValidatePageProps {
  initialResult?: ValidationResult | null;
  onValidated?: (res: ValidationResult) => void;
}

export function ValidatePage({ initialResult, onValidated }: ValidatePageProps) {
  const [result, setResult] = useState<ValidationResult | null>(initialResult ?? null);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteName, setPasteName] = useState('pasted-spec.yaml');
  const [pasteContent, setPasteContent] = useState('');

  useEffect(() => {
    if (initialResult) {
      setResult(initialResult);
      setErrorMsg(null);
    }
  }, [initialResult]);

  const handleNativePath = async (filePath: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await backend.importAndValidate(filePath);
      setResult(res);
      onValidated?.(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Validation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRawContent = async (fileName: string, rawContent: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await backend.validateRaw(fileName, rawContent);
      setResult(res);
      onValidated?.(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Validation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const countsByCategory = useMemo(() => {
    const counts = { all: 0, syntax: 0, openapi: 0, codegen: 0 };
    if (!result) return counts;
    for (const issue of result.issues) {
      counts.all += 1;
      counts[issue.category] += 1;
    }
    return counts;
  }, [result]);

  const filteredIssues = useMemo(() => {
    if (!result) return [];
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
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="space-y-3">
        <FileDropZone
          disabled={isLoading}
          onNativeFilePathSelected={handleNativePath}
          onRawFileLoaded={handleRawContent}
          onError={setErrorMsg}
        />

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowPasteBox((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            {showPasteBox ? 'Hide raw YAML/JSON input' : 'Or paste raw YAML/JSON directly'}
          </button>
          {isLoading && (
            <span role="status" className="text-xs text-teal-600 dark:text-teal-400 font-medium">
              Validating specification...
            </span>
          )}
        </div>

        {showPasteBox && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="paste-filename" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                File name / format hint
              </label>
              <input
                id="paste-filename"
                type="text"
                value={pasteName}
                onChange={(e) => setPasteName(e.target.value)}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              />
            </div>
            <textarea
              rows={7}
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              placeholder="Paste OpenAPI 3.0 or 3.1 YAML or JSON here..."
              aria-label="Raw OpenAPI YAML or JSON content"
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isLoading || !pasteContent.trim()}
                onClick={() => void handleRawContent(pasteName, pasteContent)}
                className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white"
              >
                Validate Content
              </button>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800/80 dark:bg-rose-950/50 p-4 text-xs text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {!result && !isLoading && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <FileCode2 className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No specification loaded yet
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Import a YAML or JSON OpenAPI file above to validate syntax, check OpenAPI 3.0/3.1 compliance, and diagnose frontend code-generation issues.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <section
            aria-label="Specification Summary"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {result.summary.title}
                  </h2>
                  {result.summary.version && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      v{result.summary.version}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded text-xs font-mono uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    {result.summary.format}
                  </span>
                  {result.summary.openApiVersion && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                      OAS {result.summary.openApiVersion}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {result.summary.fileName} • {result.summary.endpointCount} endpoints
                  {result.summary.canonicalHash
                    ? ` • sha256:${result.summary.canonicalHash.slice(0, 12)}`
                    : ''}
                </p>
              </div>

              <div>
                {result.valid ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Valid OpenAPI Spec
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    Validation Failed
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="rounded-md bg-slate-50 dark:bg-slate-950 px-3 py-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Errors</span>
                <p className="text-lg font-semibold text-rose-600 dark:text-rose-400">
                  {result.summary.errorCount}
                </p>
              </div>
              <div className="rounded-md bg-slate-50 dark:bg-slate-950 px-3 py-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Codegen & Spec Warnings
                </span>
                <p className="text-lg font-semibold text-amber-600 dark:text-amber-400">
                  {result.summary.warningCount}
                </p>
              </div>
              <div className="rounded-md bg-slate-50 dark:bg-slate-950 px-3 py-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Syntax Check</span>
                <p className="text-sm font-semibold mt-1 text-slate-800 dark:text-slate-200">
                  {result.syntaxValid ? 'Passed' : 'Syntax Error'}
                </p>
              </div>
            </div>
          </section>

          <section
            aria-label="Diagnostic Issues"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      activeTab === tab.id
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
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
                  className="pl-8 pr-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs w-full sm:w-60 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {filteredIssues.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2
                  className="mx-auto h-7 w-7 text-emerald-500"
                  aria-hidden="true"
                />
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
              <ul role="list" className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredIssues.map((iss, idx) => (
                  <li key={`${iss.code}-${iss.location ?? ''}-${idx}`} className="p-4 space-y-1.5">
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
                      <span className="text-[11px] uppercase tracking-wider text-slate-400">
                        {iss.category}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-100">{iss.message}</p>
                    {iss.suggestion && (
                      <p className="text-xs text-teal-700 dark:text-teal-300 bg-teal-50/60 dark:bg-teal-950/30 px-2.5 py-1.5 rounded border border-teal-200/60 dark:border-teal-900/60">
                        Fix tip: {iss.suggestion}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
