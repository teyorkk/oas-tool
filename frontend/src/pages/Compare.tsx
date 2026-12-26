import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Equal,
  EqualNot,
  GitCompareArrows,
  MessageSquareShare,
  Search,
  X,
} from 'lucide-react';
import { EndpointDiffCard } from '../components/EndpointDiffCard';
import { FileDropZone } from '../components/FileDropZone';
import { backend } from '../lib/backend';
import type {
  ChangeType,
  CompareRequest,
  DiffReport,
  EquivalenceResult,
  SpecSourceInput,
  SpecSummary,
} from '../types/domain';

type DiffFilter = 'all' | 'breaking' | ChangeType;

interface ComparePageProps {
  presetBaseSnapshotId?: string;
  presetTargetSnapshotId?: string;
}

function describeSource(src: SpecSourceInput, history: SpecSummary[]): string {
  if (src.snapshotId) {
    const match = history.find((h) => h.id === src.snapshotId);
    return match ? `${match.title} v${match.version || '?'} (${match.fileName})` : src.snapshotId;
  }
  if (src.filePath) return src.filePath;
  if (src.fileName) return `${src.fileName} (loaded)`;
  return 'Not selected';
}

function isSourceReady(src: SpecSourceInput): boolean {
  return Boolean(src.snapshotId || src.filePath || src.rawContent);
}

export function ComparePage({
  presetBaseSnapshotId,
  presetTargetSnapshotId,
}: ComparePageProps) {
  const [history, setHistory] = useState<SpecSummary[]>([]);
  const [baseSource, setBaseSource] = useState<SpecSourceInput>(
    presetBaseSnapshotId ? { snapshotId: presetBaseSnapshotId } : {}
  );
  const [targetSource, setTargetSource] = useState<SpecSourceInput>(
    presetTargetSnapshotId ? { snapshotId: presetTargetSnapshotId } : {}
  );

  const [report, setReport] = useState<DiffReport | null>(null);
  const [standaloneEq, setStandaloneEq] = useState<EquivalenceResult | null>(null);
  const [filter, setFilter] = useState<DiffFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [teamsMessage, setTeamsMessage] = useState<string | null>(null);
  const [copiedTeams, setCopiedTeams] = useState(false);

  useEffect(() => {
    backend
      .listHistory()
      .then(setHistory)
      .catch(() => setHistory([]));
  }, []);

  useEffect(() => {
    if (presetBaseSnapshotId) {
      setBaseSource({ snapshotId: presetBaseSnapshotId });
    }
  }, [presetBaseSnapshotId]);

  useEffect(() => {
    if (presetTargetSnapshotId) {
      setTargetSource({ snapshotId: presetTargetSnapshotId });
    }
  }, [presetTargetSnapshotId]);

  const canCompare = isSourceReady(baseSource) && isSourceReady(targetSource);

  const handleSwap = () => {
    setBaseSource(targetSource);
    setTargetSource(baseSource);
    setReport(null);
    setStandaloneEq(null);
  };

  const handleRunCompare = async () => {
    if (!canCompare) return;
    setIsLoading(true);
    setErrorMsg(null);
    setStandaloneEq(null);
    try {
      const diff = await backend.compareSpecs({ base: baseSource, target: targetSource });
      setReport(diff);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckEquivalence = async () => {
    if (!canCompare) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const eq = await backend.checkEquivalence({ base: baseSource, target: targetSource });
      setStandaloneEq(eq);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Equivalence check failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async (format: 'md' | 'html') => {
    setErrorMsg(null);
    setExportStatus(null);
    try {
      const req: CompareRequest = { base: baseSource, target: targetSource };
      const savedPath = await backend.exportReport(req, format);
      if (savedPath) {
        setExportStatus(`Saved ${format.toUpperCase()} report to ${savedPath}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Failed to export ${format} report`);
    }
  };

  const handleOpenTeamsAnnouncement = async () => {
    setErrorMsg(null);
    setCopiedTeams(false);
    try {
      const msg = await backend.generateTeamsAnnouncement({
        base: baseSource,
        target: targetSource,
      });
      setTeamsMessage(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to build Teams announcement');
    }
  };

  const handleCopyTeams = async () => {
    if (!teamsMessage) return;
    await navigator.clipboard.writeText(teamsMessage);
    setCopiedTeams(true);
  };

  const activeEquivalence = standaloneEq ?? report?.equivalence ?? null;

  const filteredEndpoints = useMemo(() => {
    if (!report) return [];
    const q = searchQuery.trim().toLowerCase();
    return report.endpoints.filter((ep) => {
      if (filter === 'breaking' && !ep.breaking) return false;
      if (filter !== 'all' && filter !== 'breaking' && ep.changeType !== filter) return false;
      if (!q) return true;
      const inEndpoint =
        ep.path.toLowerCase().includes(q) ||
        ep.method.toLowerCase().includes(q) ||
        (ep.operationId?.toLowerCase().includes(q) ?? false);
      const inSchemas =
        ep.schemaChanges?.some(
          (sc) =>
            sc.target.toLowerCase().includes(q) || (sc.reason?.toLowerCase().includes(q) ?? false)
        ) ?? false;
      return inEndpoint || inSchemas;
    });
  }, [report, filter, searchQuery]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <section
        aria-label="Specification Selectors"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="base-history-select"
                className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Base Specification (Old)
              </label>
              <span className="text-xs font-mono text-teal-600 dark:text-teal-400 truncate max-w-[240px]">
                {describeSource(baseSource, history)}
              </span>
            </div>

            {history.length > 0 && (
              <select
                id="base-history-select"
                value={baseSource.snapshotId ?? ''}
                onChange={(e) =>
                  setBaseSource(e.target.value ? { snapshotId: e.target.value } : {})
                }
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
              >
                <option value="">Select from local history...</option>
                {history.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({item.version || 'unversioned'}) — {item.fileName}
                  </option>
                ))}
              </select>
            )}

            <FileDropZone
              compact
              label="Drop Base YAML/JSON"
              disabled={isLoading}
              onNativeFilePathSelected={(filePath) => setBaseSource({ filePath })}
              onRawFileLoaded={(fileName, rawContent) => setBaseSource({ fileName, rawContent })}
              onError={setErrorMsg}
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="target-history-select"
                className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Target Specification (New)
              </label>
              <span className="text-xs font-mono text-teal-600 dark:text-teal-400 truncate max-w-[240px]">
                {describeSource(targetSource, history)}
              </span>
            </div>

            {history.length > 0 && (
              <select
                id="target-history-select"
                value={targetSource.snapshotId ?? ''}
                onChange={(e) =>
                  setTargetSource(e.target.value ? { snapshotId: e.target.value } : {})
                }
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
              >
                <option value="">Select from local history...</option>
                {history.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({item.version || 'unversioned'}) — {item.fileName}
                  </option>
                ))}
              </select>
            )}

            <FileDropZone
              compact
              label="Drop Target YAML/JSON"
              disabled={isLoading}
              onNativeFilePathSelected={(filePath) => setTargetSource({ filePath })}
              onRawFileLoaded={(fileName, rawContent) => setTargetSource({ fileName, rawContent })}
              onError={setErrorMsg}
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSwap}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            Swap Base & Target
          </button>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={!canCompare || isLoading}
              onClick={() => void handleCheckEquivalence()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-800 dark:text-slate-200"
            >
              <Equal className="h-3.5 w-3.5" aria-hidden="true" />
              Check YAML ↔ JSON Equivalence
            </button>

            <button
              type="button"
              disabled={!canCompare || isLoading}
              onClick={() => void handleRunCompare()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white"
            >
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
              {isLoading ? 'Comparing...' : 'Compare Specifications'}
            </button>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800/80 dark:bg-rose-950/50 p-4 text-xs text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {activeEquivalence && (
        <div
          role="status"
          className={`rounded-lg border p-4 flex items-start gap-3 ${
            activeEquivalence.equal
              ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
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
            <p className="font-mono text-[11px] opacity-80">
              Base ({activeEquivalence.baseFormat.toUpperCase()}):{' '}
              {activeEquivalence.baseHash.slice(0, 16)} • Target (
              {activeEquivalence.targetFormat.toUpperCase()}):{' '}
              {activeEquivalence.targetHash.slice(0, 16)}
            </p>
          </div>
        </div>
      )}

      {report && (
        <div className="space-y-4">
          <section
            aria-label="Comparison Overview"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {report.base.title} ({report.base.version || 'base'}) → {report.target.title} (
                  {report.target.version || 'target'})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                  {report.base.fileName} vs {report.target.fileName}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => void handleExport('md')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export MD
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('html')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export HTML
                </button>
                <button
                  type="button"
                  onClick={() => void handleOpenTeamsAnnouncement()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 text-white"
                >
                  <MessageSquareShare className="h-3.5 w-3.5" aria-hidden="true" />
                  Teams Announcement
                </button>
              </div>
            </div>

            {exportStatus && (
              <p
                role="status"
                className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded px-3 py-2 font-mono"
              >
                {exportStatus}
              </p>
            )}

            {teamsMessage && (
              <div className="rounded-md border border-teal-200 dark:border-teal-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Microsoft Teams Announcement (Ready to Paste)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyTeams()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-teal-600 hover:bg-teal-700 text-white"
                    >
                      {copiedTeams ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy Text
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Close Teams announcement preview"
                      onClick={() => setTeamsMessage(null)}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <pre className="text-xs font-mono whitespace-pre-wrap text-slate-700 dark:text-slate-300 max-h-56 overflow-y-auto">
                  {teamsMessage}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-md bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/60 px-3 py-2">
                <span className="text-[11px] text-rose-700 dark:text-rose-300">
                  Breaking Changes
                </span>
                <p className="text-lg font-semibold text-rose-700 dark:text-rose-300">
                  {report.counts.breakingChanges}
                </p>
              </div>
              <div className="rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 px-3 py-2">
                <span className="text-[11px] text-emerald-700 dark:text-emerald-300">Added</span>
                <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                  {report.counts.addedEndpoints}
                </p>
              </div>
              <div className="rounded-md bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60 px-3 py-2">
                <span className="text-[11px] text-amber-800 dark:text-amber-300">Modified</span>
                <p className="text-lg font-semibold text-amber-800 dark:text-amber-300">
                  {report.counts.modifiedEndpoints}
                </p>
              </div>
              <div className="rounded-md bg-rose-50/50 dark:bg-rose-950/20 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <span className="text-[11px] text-slate-600 dark:text-slate-400">Removed</span>
                <p className="text-lg font-semibold text-rose-600 dark:text-rose-400">
                  {report.counts.removedEndpoints}
                </p>
              </div>
              <div className="rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Schema Diffs
                </span>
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
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    filter === item.id
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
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
                className="pl-8 pr-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-teal-500"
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
