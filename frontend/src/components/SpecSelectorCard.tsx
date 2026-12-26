import { FileCode2, FilePlus2, X } from 'lucide-react';
import type { EditablePaneState } from './SideBySideSourceEditor';
import { FileDropZone } from './FileDropZone';
import type { SpecSummary } from '../types/domain';

interface SpecSelectorCardProps {
  roleLabel: string;
  selectId: string;
  selectedSnapshotId: string;
  pane: EditablePaneState | null;
  history: SpecSummary[];
  disabled?: boolean;
  onSelectSnapshot: (snapshotId: string) => void;
  onSelectFilePath: (filePath: string) => void;
  onLoadRawFile: (fileName: string, rawContent: string) => void;
  onCreateSample: () => void;
  onClear: () => void;
  onError: (msg: string) => void;
}

export function SpecSelectorCard({
  roleLabel,
  selectId,
  selectedSnapshotId,
  pane,
  history,
  disabled = false,
  onSelectSnapshot,
  onSelectFilePath,
  onLoadRawFile,
  onCreateSample,
  onClear,
  onError,
}: SpecSelectorCardProps) {
  const lineCount = pane ? pane.content.split(/\r?\n/).length : 0;
  const isDirty = pane ? pane.content !== pane.originalContent : false;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-3">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={selectId}
            className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
          >
            {roleLabel}
          </label>
          <button
            type="button"
            disabled={disabled}
            onClick={onCreateSample}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded px-1.5 py-0.5"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            New Starter YAML
          </button>
        </div>

        <select
          id={selectId}
          disabled={disabled || history.length === 0}
          value={selectedSnapshotId}
          onChange={(e) => onSelectSnapshot(e.target.value)}
          className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-60"
        >
          <option
            value=""
            className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
          >
            {history.length > 0
              ? 'Choose from saved Version History...'
              : 'No saved history snapshots yet — select or drop a file below'}
          </option>
          {history.map((item) => (
            <option
              key={item.id}
              value={item.id}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
            >
              {item.title} ({item.version ? `v${item.version}` : 'unversioned'}) — {item.fileName}
            </option>
          ))}
        </select>

        {pane && (
          <div className="rounded-md border border-teal-200 dark:border-teal-800/80 bg-teal-50/70 dark:bg-teal-950/40 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileCode2
                className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
                {pane.fileName}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[11px] font-mono uppercase bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {pane.format}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                {lineCount} lines
              </span>
              {isDirty && (
                <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                  Edited
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClear}
              aria-label={`Clear ${roleLabel}`}
              className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <FileDropZone
        compact
        label={pane ? 'Replace file (drop or select)' : 'Drop YAML / JSON file here'}
        disabled={disabled}
        onNativeFilePathSelected={onSelectFilePath}
        onRawFileLoaded={onLoadRawFile}
        onError={onError}
      />
    </div>
  );
}
