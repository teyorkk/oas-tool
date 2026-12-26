import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Code2,
  Equal,
  EqualNot,
  GitCompareArrows,
  Search,
} from 'lucide-react';
import { CompareReportToolbar } from '../components/CompareReportToolbar';
import { EndpointDiffCard } from '../components/EndpointDiffCard';
import {
  SideBySideSourceEditor,
  type EditablePaneState,
} from '../components/SideBySideSourceEditor';
import { SpecSelectorCard } from '../components/SpecSelectorCard';
import { backend } from '../lib/backend';
import type {
  ChangeType,
  CompareRequest,
  DiffReport,
  EquivalenceResult,
  SpecFormat,
  SpecSourceInput,
  SpecSummary,
  ValidationResult,
} from '../types/domain';

type DiffFilter = 'all' | 'breaking' | ChangeType;
type CompareTab = 'semantic' | 'source';

interface ComparePageProps {
  presetBaseSnapshotId?: string;
  presetTargetSnapshotId?: string;
}

const STARTER_SPEC = (version: string) => `openapi: 3.0.3
info:
  title: Sample Service API
  version: ${version}
paths:
  /items:
    get:
      operationId: listItems
      summary: List items
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Item'
components:
  schemas:
    Item:
      type: object
      required: [id, name]
      properties:
        id:
          type: string
        name:
          type: string
`;

function detectFormat(fileName: string, content: string): SpecFormat {
  if (fileName.toLowerCase().endsWith('.json')) return 'json';
  if (fileName.toLowerCase().endsWith('.yaml') || fileName.toLowerCase().endsWith('.yml')) {
    return 'yaml';
  }
  return content.trimStart().startsWith('{') ? 'json' : 'yaml';
}

export function ComparePage({
  presetBaseSnapshotId,
  presetTargetSnapshotId,
}: ComparePageProps) {
  const [history, setHistory] = useState<SpecSummary[]>([]);
  const [baseSnapId, setBaseSnapId] = useState(presetBaseSnapshotId ?? '');
  const [targetSnapId, setTargetSnapId] = useState(presetTargetSnapshotId ?? '');
  const [basePane, setBasePane] = useState<EditablePaneState | null>(null);
  const [targetPane, setTargetPane] = useState<EditablePaneState | null>(null);

  const [activeTab, setActiveTab] = useState<CompareTab>('source');
  const [report, setReport] = useState<DiffReport | null>(null);
  const [baseValidation, setBaseValidation] = useState<ValidationResult | null>(null);
  const [targetValidation, setTargetValidation] = useState<ValidationResult | null>(null);
  const [standaloneEq, setStandaloneEq] = useState<EquivalenceResult | null>(null);
  const [filter, setFilter] = useState<DiffFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const refreshHistory = useCallback(() => {
    backend
      .listHistory()
      .then(setHistory)
      .catch(() => setHistory([]));
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  // Live debounced read-only validation for Base pane (never writes to SQLite history).
  useEffect(() => {
    if (!basePane) {
      setBaseValidation(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      backend
        .validatePreview(basePane.fileName, basePane.content)
        .then((res) => {
          if (!cancelled) setBaseValidation(res);
        })
        .catch(() => {
          if (!cancelled) setBaseValidation(null);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [basePane?.fileName, basePane?.content]);

  // Live debounced read-only validation for Target pane (never writes to SQLite history).
  useEffect(() => {
    if (!targetPane) {
      setTargetValidation(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      backend
        .validatePreview(targetPane.fileName, targetPane.content)
        .then((res) => {
          if (!cancelled) setTargetValidation(res);
        })
        .catch(() => {
          if (!cancelled) setTargetValidation(null);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [targetPane?.fileName, targetPane?.content]);

  const loadIntoSide = useCallback(async (side: 'base' | 'target', src: SpecSourceInput) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const loaded = await backend.loadSpecContent(src);
      const nextPane: EditablePaneState = {
        fileName: loaded.fileName,
        format: loaded.format,
        content: loaded.rawContent,
        originalContent: loaded.rawContent,
      };
      if (side === 'base') {
        setBasePane(nextPane);
        setBaseSnapId(src.snapshotId ?? '');
      } else {
        setTargetPane(nextPane);
        setTargetSnapId(src.snapshotId ?? '');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Failed to load ${side} specification`);
    }
  }, []);

  useEffect(() => {
    if (presetBaseSnapshotId) {
      void loadIntoSide('base', { snapshotId: presetBaseSnapshotId });
    }
  }, [presetBaseSnapshotId, loadIntoSide]);

  useEffect(() => {
    if (presetTargetSnapshotId) {
      void loadIntoSide('target', { snapshotId: presetTargetSnapshotId });
    }
  }, [presetTargetSnapshotId, loadIntoSide]);

  const canCompare = Boolean(basePane && targetPane);

  const buildLiveRequest = (): CompareRequest | null => {
    if (!basePane || !targetPane) return null;
    return {
      base: { fileName: basePane.fileName, rawContent: basePane.content },
      target: { fileName: targetPane.fileName, rawContent: targetPane.content },
    };
  };

  const handleRunCompare = async (switchToSemantic = true) => {
    const req = buildLiveRequest();
    if (!req) return;
    setIsLoading(true);
    setErrorMsg(null);
    setStandaloneEq(null);
    try {
      const diff = await backend.compareSpecs(req);
      setReport(diff);
      if (switchToSemantic) setActiveTab('semantic');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckEquivalence = async () => {
    const req = buildLiveRequest();
    if (!req) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const eq = await backend.checkEquivalence(req);
      setStandaloneEq(eq);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Equivalence check failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwap = () => {
    setBasePane(targetPane);
    setTargetPane(basePane);
    setBaseSnapId(targetSnapId);
    setTargetSnapId(baseSnapId);
    setReport(null);
    setStandaloneEq(null);
  };

  const handleSaveAsSide = async (side: 'base' | 'target') => {
    const pane = side === 'base' ? basePane : targetPane;
    if (!pane) return;
    setErrorMsg(null);
    try {
      const savedPath = await backend.saveSpecFile(pane.fileName, pane.content);
      if (savedPath) {
        setStatusMsg(`Saved ${side} specification to ${savedPath}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save As failed');
    }
  };

  const handleConvertSide = async (side: 'base' | 'target') => {
    const pane = side === 'base' ? basePane : targetPane;
    if (!pane) return;
    const targetFormat: SpecFormat = pane.format === 'yaml' ? 'json' : 'yaml';
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const converted = await backend.convertSpecFormat(pane.fileName, pane.content, targetFormat);
      const nextPane: EditablePaneState = {
        ...pane,
        fileName: converted.fileName,
        format: converted.format,
        content: converted.rawContent,
      };
      if (side === 'base') {
        setBasePane(nextPane);
      } else {
        setTargetPane(nextPane);
      }
      setStatusMsg(
        `Converted ${side} specification to ${converted.format.toUpperCase()} (${converted.fileName}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Failed to convert ${side} specification`);
    }
  };

  const handleSaveSnapshotSide = async (side: 'base' | 'target') => {
    const pane = side === 'base' ? basePane : targetPane;
    if (!pane) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await backend.validateRaw(pane.fileName, pane.content);
      const cleanPane: EditablePaneState = { ...pane, originalContent: pane.content };
      if (side === 'base') {
        setBasePane(cleanPane);
        if (res.snapshotId) setBaseSnapId(res.snapshotId);
      } else {
        setTargetPane(cleanPane);
        if (res.snapshotId) setTargetSnapId(res.snapshotId);
      }
      refreshHistory();
      setStatusMsg(
        `Saved ${pane.fileName} as a new Version History snapshot (${res.valid ? 'Valid' : `${res.summary.errorCount} error(s)`}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save snapshot');
    } finally {
      setIsLoading(false);
    }
  };

  const activeEquivalence = standaloneEq ?? report?.equivalence ?? null;

  const filteredEndpoints = useMemo(() => {
    if (!report) return [];
    const q = searchQuery.trim().toLowerCase();
    return report.endpoints.filter((ep) => {
      if (filter === 'breaking' && !ep.breaking) return false;
      if (filter !== 'all' && filter !== 'breaking' && ep.changeType !== filter) return false;
      if (!q) return true;
      return (
        ep.path.toLowerCase().includes(q) ||
        ep.method.toLowerCase().includes(q) ||
        (ep.operationId?.toLowerCase().includes(q) ?? false) ||
        (ep.schemaChanges?.some(
          (sc) =>
            sc.target.toLowerCase().includes(q) || (sc.reason?.toLowerCase().includes(q) ?? false)
        ) ??
          false)
      );
    });
  }, [report, filter, searchQuery]);

  const liveRequest = buildLiveRequest();

  return (
    <div className="space-y-5">
      <section
        aria-label="Specification Selectors"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SpecSelectorCard
            roleLabel="Base Specification (Old)"
            selectId="base-history-select"
            selectedSnapshotId={baseSnapId}
            pane={basePane}
            history={history}
            disabled={isLoading}
            onSelectSnapshot={(id) =>
              id ? void loadIntoSide('base', { snapshotId: id }) : setBasePane(null)
            }
            onSelectFilePath={(filePath) => void loadIntoSide('base', { filePath })}
            onLoadRawFile={(fileName, rawContent) =>
              setBasePane({
                fileName,
                format: detectFormat(fileName, rawContent),
                content: rawContent,
                originalContent: rawContent,
              })
            }
            onCreateSample={() => {
              const raw = STARTER_SPEC('1.0.0');
              setBaseSnapId('');
              setBasePane({
                fileName: 'sample-v1.yaml',
                format: 'yaml',
                content: raw,
                originalContent: raw,
              });
            }}
            onClear={() => {
              setBaseSnapId('');
              setBasePane(null);
            }}
            onError={setErrorMsg}
          />

          <SpecSelectorCard
            roleLabel="Target Specification (New)"
            selectId="target-history-select"
            selectedSnapshotId={targetSnapId}
            pane={targetPane}
            history={history}
            disabled={isLoading}
            onSelectSnapshot={(id) =>
              id ? void loadIntoSide('target', { snapshotId: id }) : setTargetPane(null)
            }
            onSelectFilePath={(filePath) => void loadIntoSide('target', { filePath })}
            onLoadRawFile={(fileName, rawContent) =>
              setTargetPane({
                fileName,
                format: detectFormat(fileName, rawContent),
                content: rawContent,
                originalContent: rawContent,
              })
            }
            onCreateSample={() => {
              const raw = STARTER_SPEC('2.0.0');
              setTargetSnapId('');
              setTargetPane({
                fileName: 'sample-v2.yaml',
                format: 'yaml',
                content: raw,
                originalContent: raw,
              });
            }}
            onClear={() => {
              setTargetSnapId('');
              setTargetPane(null);
            }}
            onError={setErrorMsg}
          />
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSwap}
              disabled={isLoading || (!basePane && !targetPane)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              Swap Base & Target
            </button>

            {canCompare && (
              <div
                role="tablist"
                aria-label="Comparison View Mode"
                className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'source'}
                  onClick={() => setActiveTab('source')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    activeTab === 'source'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Source Side-by-Side
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'semantic'}
                  onClick={() => {
                    setActiveTab('semantic');
                    if (!report) void handleRunCompare(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-l border-slate-300 dark:border-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    activeTab === 'semantic'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                  Semantic API Diff
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={!canCompare || isLoading}
              onClick={() => void handleCheckEquivalence()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <Equal className="h-3.5 w-3.5" aria-hidden="true" />
              Check YAML ↔ JSON Equivalence
            </button>

            <button
              type="button"
              disabled={!canCompare || isLoading}
              onClick={() => void handleRunCompare(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
              {isLoading ? 'Comparing...' : 'Run Semantic Compare'}
            </button>
          </div>
        </div>
      </section>

      {canCompare && activeTab === 'source' && basePane && targetPane && (
        <SideBySideSourceEditor
          base={basePane}
          target={targetPane}
          baseValidation={baseValidation}
          targetValidation={targetValidation}
          isBusy={isLoading}
          onBaseChange={(content) => setBasePane((prev) => (prev ? { ...prev, content } : null))}
          onTargetChange={(content) =>
            setTargetPane((prev) => (prev ? { ...prev, content } : null))
          }
          onConvertSide={(side) => void handleConvertSide(side)}
          onRevertSide={(side) => {
            if (side === 'base') {
              setBasePane((prev) => (prev ? { ...prev, content: prev.originalContent } : null));
            } else {
              setTargetPane((prev) => (prev ? { ...prev, content: prev.originalContent } : null));
            }
          }}
          onSaveAsSide={(side) => void handleSaveAsSide(side)}
          onSaveSnapshotSide={(side) => void handleSaveSnapshotSide(side)}
          onRecompare={() => void handleRunCompare(false)}
        />
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800/80 dark:bg-rose-950/50 p-3.5 text-xs text-rose-800 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-teal-200 bg-teal-50/80 dark:border-teal-800 dark:bg-teal-950/40 p-3.5 text-xs text-teal-900 dark:text-teal-200 font-mono"
        >
          {statusMsg}
        </div>
      )}

      {activeEquivalence && (
        <div
          role="status"
          className={`rounded-lg border p-4 flex items-start gap-3 ${
            activeEquivalence.equal
              ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          {activeEquivalence.equal ? (
            <Equal className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <EqualNot className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          )}
          <div className="text-xs space-y-1">
            <p className="font-semibold">
              {activeEquivalence.equal
                ? 'Specifications Are Semantically Identical'
                : 'Specifications Differ'}
            </p>
            <p>{activeEquivalence.summary}</p>
            <p className="font-mono opacity-80">
              Base ({activeEquivalence.baseFormat.toUpperCase()}):{' '}
              {activeEquivalence.baseHash.slice(0, 16)} • Target (
              {activeEquivalence.targetFormat.toUpperCase()}):{' '}
              {activeEquivalence.targetHash.slice(0, 16)}
            </p>
          </div>
        </div>
      )}

      {!canCompare && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <Code2 className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Select Base and Target specifications above
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            Load two YAML or JSON files (or click &ldquo;New Starter YAML&rdquo;) to view and edit their contents side by side in CodeMirror, inspect line-level diffs, and detect breaking OpenAPI changes.
          </p>
        </div>
      )}

      {canCompare && activeTab === 'semantic' && report && liveRequest && (
        <div className="space-y-4">
          <section
            aria-label="Comparison Overview"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <CompareReportToolbar
              request={liveRequest}
              report={report}
              onStatus={setStatusMsg}
              onError={setErrorMsg}
            />

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-md bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/60 px-3 py-2">
                <span className="text-xs text-rose-700 dark:text-rose-300">Breaking Changes</span>
                <p className="text-lg font-semibold text-rose-700 dark:text-rose-300">
                  {report.counts.breakingChanges}
                </p>
              </div>
              <div className="rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 px-3 py-2">
                <span className="text-xs text-emerald-700 dark:text-emerald-300">Added</span>
                <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                  {report.counts.addedEndpoints}
                </p>
              </div>
              <div className="rounded-md bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60 px-3 py-2">
                <span className="text-xs text-amber-800 dark:text-amber-300">Modified</span>
                <p className="text-lg font-semibold text-amber-800 dark:text-amber-300">
                  {report.counts.modifiedEndpoints}
                </p>
              </div>
              <div className="rounded-md bg-rose-50/50 dark:bg-rose-950/20 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <span className="text-xs text-slate-600 dark:text-slate-400">Removed</span>
                <p className="text-lg font-semibold text-rose-600 dark:text-rose-400">
                  {report.counts.removedEndpoints}
                </p>
              </div>
              <div className="rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">Schema Diffs</span>
                <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {report.counts.schemaChanges}
                </p>
              </div>
            </div>
          </section>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: `All (${report.endpoints.length})` },
                  { id: 'breaking', label: 'Breaking Only' },
                  { id: 'added', label: 'Added' },
                  { id: 'modified', label: 'Modified' },
                  { id: 'removed', label: 'Removed' },
                ] as { id: DiffFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    filter === item.id
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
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
                placeholder="Search endpoints or schema fields..."
                aria-label="Search changed endpoints"
                className="pl-8 pr-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {filteredEndpoints.length === 0 ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                {report.endpoints.length === 0
                  ? 'No endpoint or schema differences detected'
                  : 'No endpoints match the active filter'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEndpoints.map((ep) => (
                <EndpointDiffCard key={`${ep.method}-${ep.path}`} endpoint={ep} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
