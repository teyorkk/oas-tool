import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  DatabaseBackup,
  Diff,
  RefreshCw,
  RotateCcw,
  Save,
  WrapText,
} from 'lucide-react';
import { backend } from '../lib/backend';
import type { LineDiffRow, SpecFormat, ValidationResult } from '../types/domain';
import { CodeSpecEditor } from './CodeSpecEditor';
import { LineDiffTable } from './LineDiffTable';

export interface EditablePaneState {
  fileName: string;
  format: SpecFormat;
  content: string;
  originalContent: string;
}

interface SideBySideSourceEditorProps {
  base: EditablePaneState;
  target: EditablePaneState;
  baseValidation?: ValidationResult | null;
  targetValidation?: ValidationResult | null;
  onBaseChange: (nextContent: string) => void;
  onTargetChange: (nextContent: string) => void;
  onConvertSide: (side: 'base' | 'target') => void;
  onRevertSide: (side: 'base' | 'target') => void;
  onSaveAsSide: (side: 'base' | 'target') => void;
  onSaveSnapshotSide: (side: 'base' | 'target') => void;
  onRecompare: () => void;
  isBusy?: boolean;
}

type SourceMode = 'edit' | 'diff';

export function SideBySideSourceEditor({
  base,
  target,
  baseValidation,
  targetValidation,
  onBaseChange,
  onTargetChange,
  onConvertSide,
  onRevertSide,
  onSaveAsSide,
  onSaveSnapshotSide,
  onRecompare,
  isBusy = false,
}: SideBySideSourceEditorProps) {
  const [mode, setMode] = useState<SourceMode>('edit');
  const [wordWrap, setWordWrap] = useState(false);
  const [diffRows, setDiffRows] = useState<LineDiffRow[]>([]);
  const [isDiffLoading, setIsDiffLoading] = useState(false);

  const [baseShowIssues, setBaseShowIssues] = useState(false);
  const [targetShowIssues, setTargetShowIssues] = useState(false);
  const [baseJump, setBaseJump] = useState<{ line: number; rev: number } | null>(null);
  const [targetJump, setTargetJump] = useState<{ line: number; rev: number } | null>(null);

  const baseDirty = base.content !== base.originalContent;
  const targetDirty = target.content !== target.originalContent;

  // Automatically expand the inline issue strip whenever errors appear.
  useEffect(() => {
    if (baseValidation && baseValidation.summary.errorCount > 0) {
      setBaseShowIssues(true);
    }
  }, [baseValidation]);

  useEffect(() => {
    if (targetValidation && targetValidation.summary.errorCount > 0) {
      setTargetShowIssues(true);
    }
  }, [targetValidation]);

  useEffect(() => {
    if (mode !== 'diff') return;
    let cancelled = false;
    setIsDiffLoading(true);
    backend
      .computeLineDiff(base.content, target.content)
      .then((rows) => {
        if (!cancelled) setDiffRows(rows);
      })
      .catch(() => {
        if (!cancelled) setDiffRows([]);
      })
      .finally(() => {
        if (!cancelled) setIsDiffLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, base.content, target.content]);

  const getErrorLines = (v?: ValidationResult | null): number[] =>
    v ? v.issues.filter((i) => i.severity === 'error' && i.line && i.line > 0).map((i) => i.line!) : [];

  const renderValidationBadge = (
    side: 'base' | 'target',
    validation: ValidationResult | null | undefined,
    expanded: boolean,
    onToggle: () => void
  ) => {
    if (!validation) return null;
    const errCount = validation.summary.errorCount;
    const warnCount = validation.summary.warningCount;

    if (errCount > 0) {
      return (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          title={`Toggle ${side} error details`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:border-rose-700 hover:bg-rose-200/80 dark:hover:bg-rose-900/70"
        >
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          {errCount} {errCount === 1 ? 'error' : 'errors'}
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      );
    }

    if (warnCount > 0) {
      return (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          title={`Toggle ${side} warning details`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700 hover:bg-amber-200/70 dark:hover:bg-amber-900/70"
        >
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          {warnCount} warn
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        Valid
      </span>
    );
  };

  const renderIssueStrip = (
    validation: ValidationResult | null | undefined,
    expanded: boolean,
    onJump: (line: number) => void
  ) => {
    if (!validation || !expanded || validation.issues.length === 0) return null;

    const hasErrors = validation.summary.errorCount > 0;
    return (
      <div
        role={hasErrors ? 'alert' : 'status'}
        className={`border-b max-h-36 overflow-y-auto px-3 py-2 space-y-1.5 text-xs ${
          hasErrors
            ? 'bg-rose-50/90 border-rose-200 dark:bg-rose-950/45 dark:border-rose-900/80'
            : 'bg-amber-50/80 border-amber-200 dark:bg-amber-950/35 dark:border-amber-900/70'
        }`}
      >
        {validation.issues.map((iss, idx) => (
          <div key={`${iss.code}-${idx}`} className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span
                className={`font-semibold uppercase text-[10px] mr-1.5 ${
                  iss.severity === 'error'
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-amber-800 dark:text-amber-300'
                }`}
              >
                {iss.severity}
              </span>
              <span className="text-slate-800 dark:text-slate-100">{iss.message}</span>
            </div>
            {iss.line && iss.line > 0 && (
              <button
                type="button"
                onClick={() => onJump(iss.line!)}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium shrink-0 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60"
              >
                L{iss.line}
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderPaneToolbar = (
    side: 'base' | 'target',
    pane: EditablePaneState,
    dirty: boolean,
    validation: ValidationResult | null | undefined,
    expanded: boolean,
    onToggleIssues: () => void
  ) => {
    const targetFormatLabel = pane.format === 'yaml' ? 'JSON' : 'YAML';
    return (
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {side === 'base' ? 'Base' : 'Target'}
          </span>
          <span className="text-xs font-mono font-medium text-slate-900 dark:text-slate-100 truncate max-w-[180px]">
            {pane.fileName}
          </span>
          <span className="px-1.5 py-0.5 rounded text-[11px] font-mono uppercase bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {pane.format}
          </span>
          {renderValidationBadge(side, validation, expanded, onToggleIssues)}
          {dirty && (
            <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800">
              Modified
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={isBusy || !pane.content.trim()}
            onClick={() => onConvertSide(side)}
            title={`Convert ${pane.fileName} to ${targetFormatLabel}`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
            To {targetFormatLabel}
          </button>

          {dirty && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRevertSide(side)}
              title="Revert unsaved edits"
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Revert
            </button>
          )}
          <button
            type="button"
            disabled={isBusy || !pane.content.trim()}
            onClick={() => onSaveSnapshotSide(side)}
            title="Save as a new snapshot in local Version History"
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <DatabaseBackup className="h-3 w-3" aria-hidden="true" />
            Snapshot
          </button>
          <button
            type="button"
            disabled={isBusy || !pane.content.trim()}
            onClick={() => onSaveAsSide(side)}
            title="Save specification to disk via Save As dialog"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-slate-200 dark:text-slate-900 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Save className="h-3 w-3" aria-hidden="true" />
            Save As
          </button>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Side-by-Side Source Viewer and Editor"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden">
          <button
            type="button"
            onClick={() => setMode('edit')}
            aria-pressed={mode === 'edit'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
              mode === 'edit'
                ? 'bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Side-by-Side (CodeMirror)
          </button>
          <button
            type="button"
            onClick={() => setMode('diff')}
            aria-pressed={mode === 'diff'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-l border-slate-300 dark:border-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
              mode === 'diff'
                ? 'bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Diff className="h-3.5 w-3.5" aria-hidden="true" />
            Line Diff Highlight
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWordWrap((prev) => !prev)}
            aria-pressed={wordWrap}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
              wordWrap
                ? 'border-teal-500 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <WrapText className="h-3.5 w-3.5" aria-hidden="true" />
            Wrap Lines
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onRecompare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Re-Compare Edits
          </button>
        </div>
      </div>

      {mode === 'edit' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="min-w-0 flex flex-col">
            {renderPaneToolbar(
              'base',
              base,
              baseDirty,
              baseValidation,
              baseShowIssues,
              () => setBaseShowIssues((p) => !p)
            )}
            {renderIssueStrip(baseValidation, baseShowIssues, (line) =>
              setBaseJump((prev) => ({ line, rev: (prev?.rev ?? 0) + 1 }))
            )}
            <CodeSpecEditor
              value={base.content}
              format={base.format}
              wordWrap={wordWrap}
              errorLines={getErrorLines(baseValidation)}
              jumpToLine={baseJump?.line}
              jumpRevision={baseJump?.rev ?? 0}
              onChange={onBaseChange}
              onSubmitShortcut={onRecompare}
              minHeightClass="h-[520px]"
              ariaLabel={`Base specification editor (${base.fileName})`}
            />
          </div>

          <div className="min-w-0 flex flex-col">
            {renderPaneToolbar(
              'target',
              target,
              targetDirty,
              targetValidation,
              targetShowIssues,
              () => setTargetShowIssues((p) => !p)
            )}
            {renderIssueStrip(targetValidation, targetShowIssues, (line) =>
              setTargetJump((prev) => ({ line, rev: (prev?.rev ?? 0) + 1 }))
            )}
            <CodeSpecEditor
              value={target.content}
              format={target.format}
              wordWrap={wordWrap}
              errorLines={getErrorLines(targetValidation)}
              jumpToLine={targetJump?.line}
              jumpRevision={targetJump?.rev ?? 0}
              onChange={onTargetChange}
              onSubmitShortcut={onRecompare}
              minHeightClass="h-[520px]"
              ariaLabel={`Target specification editor (${target.fileName})`}
            />
          </div>
        </div>
      ) : isDiffLoading ? (
        <div role="status" className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
          Computing aligned side-by-side line diff...
        </div>
      ) : (
        <LineDiffTable
          rows={diffRows}
          baseLabel={base.fileName}
          targetLabel={target.fileName}
          wordWrap={wordWrap}
        />
      )}
    </section>
  );
}
