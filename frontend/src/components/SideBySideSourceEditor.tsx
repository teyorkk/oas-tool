import { useEffect, useState } from 'react';
import {
  Columns2,
  DatabaseBackup,
  Diff,
  RefreshCw,
  RotateCcw,
  Save,
  WrapText,
} from 'lucide-react';
import { backend } from '../lib/backend';
import type { LineDiffRow, SpecFormat } from '../types/domain';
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
  onBaseChange: (nextContent: string) => void;
  onTargetChange: (nextContent: string) => void;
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
  onBaseChange,
  onTargetChange,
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

  const baseDirty = base.content !== base.originalContent;
  const targetDirty = target.content !== target.originalContent;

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

  const renderPaneToolbar = (side: 'base' | 'target', pane: EditablePaneState, dirty: boolean) => (
    <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {side === 'base' ? 'Base' : 'Target'}
        </span>
        <span className="text-xs font-mono font-medium text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
          {pane.fileName}
        </span>
        <span className="px-1.5 py-0.5 rounded text-[11px] font-mono uppercase bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
          {pane.format}
        </span>
        {dirty && (
          <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800">
            Modified
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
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
            {renderPaneToolbar('base', base, baseDirty)}
            <CodeSpecEditor
              value={base.content}
              format={base.format}
              wordWrap={wordWrap}
              onChange={onBaseChange}
              onSubmitShortcut={onRecompare}
              minHeightClass="h-[520px]"
              ariaLabel={`Base specification editor (${base.fileName})`}
            />
          </div>

          <div className="min-w-0 flex flex-col">
            {renderPaneToolbar('target', target, targetDirty)}
            <CodeSpecEditor
              value={target.content}
              format={target.format}
              wordWrap={wordWrap}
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
