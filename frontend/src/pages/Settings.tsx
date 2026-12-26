import { useCallback, useEffect, useState } from 'react';
import { Database, Minus, Plug, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { backend } from '../lib/backend';
import {
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  formatZoomPercent,
  stepZoom,
} from '../lib/zoom';
import type { CodegenRuleSettings, Settings, StorageStats } from '../types/domain';

interface SettingsPageProps {
  settings: Settings;
  zoomLevel?: number;
  onZoomChange?: (nextZoom: number) => void;
  onSettingsChange: (updated: Settings) => void;
  onHistoryCleared?: () => void;
  onEverythingCleared?: (resetSettings: Settings) => void;
}

type ConfirmAction = 'none' | 'history' | 'everything';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const CODEGEN_RULE_DESCRIPTIONS: {
  key: keyof CodegenRuleSettings;
  title: string;
  description: string;
}[] = [
  {
    key: 'requireOperationId',
    title: 'Require unique operationId',
    description:
      'Flags missing operationIds and normalized camelCase collisions (e.g., save-item vs saveItem) that break generated client method names.',
  },
  {
    key: 'noInlineSchemas',
    title: 'Disallow inline anonymous request/response object schemas',
    description:
      'Warns when request bodies or 2xx responses define inline object properties instead of reusable #/components/schemas/$ref types.',
  },
  {
    key: 'requireResponseSchema',
    title: 'Require 2xx response schemas',
    description:
      'Flags non-204/205 success responses that omit a response schema, preventing void/unknown return types in generated hooks.',
  },
  {
    key: 'noUntypedObjects',
    title: 'Flag bare untyped object schemas',
    description:
      'Detects type: object definitions without properties or additionalProperties that generate Record<string, unknown> or any.',
  },
  {
    key: 'noDuplicateParameters',
    title: 'Detect duplicate parameter names across locations',
    description:
      'Catches parameters sharing the same name across path, query, or header on an endpoint.',
  },
];

export function SettingsPage({
  settings,
  zoomLevel = ZOOM_DEFAULT,
  onZoomChange,
  onSettingsChange,
  onHistoryCleared,
  onEverythingCleared,
}: SettingsPageProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>('none');

  const refreshStats = useCallback(() => {
    backend
      .getStorageStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  useEffect(() => {
    refreshStats();
  }, [refreshStats]);

  const persistUpdate = async (next: Settings, label: string) => {
    setIsSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const saved = await backend.saveSettings(next);
      onSettingsChange(saved);
      setStatusMsg(label);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const defaults = await backend.resetSettings();
      onSettingsChange(defaults);
      setStatusMsg('Restored default preferences.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reset settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmClearHistory = async () => {
    setIsSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const deleted = await backend.clearHistoryStorage();
      setConfirmAction('none');
      refreshStats();
      onHistoryCleared?.();
      setStatusMsg(
        `Cleared ${deleted} saved specification snapshot(s). Compare dropdowns and Version History are now empty.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clear file history');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmClearEverything = async () => {
    setIsSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const defaults = await backend.clearAllStorageAndReset();
      setConfirmAction('none');
      onSettingsChange(defaults);
      onEverythingCleared?.(defaults);
      refreshStats();
      setStatusMsg('Cleared all saved file history and reset all settings to defaults.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clear storage');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800/80 dark:bg-rose-950/50 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-teal-200 bg-teal-50/70 dark:border-teal-800 dark:bg-teal-950/40 px-4 py-2.5 text-xs text-teal-800 dark:text-teal-200"
        >
          {statusMsg}
        </div>
      )}

      <section
        aria-label="Appearance and History Preferences"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance & Local Persistence
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure desktop theme and automatic SQLite snapshotting.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Defaults
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <span className="block text-xs font-medium text-slate-900 dark:text-slate-100">
              Color Theme
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Choose dark or light mode across all views.
            </span>
          </div>
          <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
            {(['dark', 'light'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void persistUpdate({ ...settings, theme: mode }, `Switched to ${mode} theme.`)
                }
                className={`px-3 py-1.5 text-xs font-medium capitalize ${
                  settings.theme === mode
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <span className="block text-xs font-medium text-slate-900 dark:text-slate-100">
              Text &amp; Display Zoom
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Scale the interface and editor text (80%–150%). Shortcuts: Ctrl/Cmd +/−/0.
            </span>
          </div>
          <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-950">
            <button
              type="button"
              disabled={zoomLevel <= ZOOM_MIN}
              onClick={() => onZoomChange?.(stepZoom(zoomLevel, -ZOOM_STEP))}
              aria-label="Zoom out"
              className="px-2.5 py-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onZoomChange?.(ZOOM_DEFAULT)}
              title="Reset zoom to 100%"
              className="px-3 py-1.5 text-xs font-mono font-medium border-x border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              {formatZoomPercent(zoomLevel)}
            </button>
            <button
              type="button"
              disabled={zoomLevel >= ZOOM_MAX}
              onClick={() => onZoomChange?.(stepZoom(zoomLevel, ZOOM_STEP))}
              aria-label="Zoom in"
              className="px-2.5 py-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <label
              htmlFor="autosave-history"
              className="block text-xs font-medium text-slate-900 dark:text-slate-100"
            >
              Automatically save imported specifications to Version History
            </label>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Stores full raw YAML/JSON snapshots locally in SQLite for offline diffing.
            </span>
          </div>
          <input
            id="autosave-history"
            type="checkbox"
            checked={settings.autoSaveHistory}
            disabled={isSaving}
            onChange={(e) =>
              void persistUpdate(
                { ...settings, autoSaveHistory: e.target.checked },
                'Updated history auto-save preference.'
              )
            }
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
        </div>
      </section>

      <section
        aria-label="Frontend Codegen Diagnostic Rules"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Frontend Code-Generation Diagnostics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Toggle static rules targeting common TypeScript SDK & React Query generator issues.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {CODEGEN_RULE_DESCRIPTIONS.map((rule) => (
            <div key={rule.key} className="py-3 flex items-start justify-between gap-4">
              <div>
                <label
                  htmlFor={`rule-${rule.key}`}
                  className="block text-xs font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  {rule.title}
                </label>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {rule.description}
                </p>
              </div>
              <input
                id={`rule-${rule.key}`}
                type="checkbox"
                checked={settings.codegenRules[rule.key]}
                disabled={isSaving}
                onChange={(e) =>
                  void persistUpdate(
                    {
                      ...settings,
                      codegenRules: {
                        ...settings.codegenRules,
                        [rule.key]: e.target.checked,
                      },
                    },
                    `Updated rule "${rule.title}".`
                  )
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
            </div>
          ))}
        </div>
      </section>

      <section
        aria-label="Storage and Enterprise Integration Points"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <Database className="h-4 w-4 text-teal-600 dark:text-teal-400 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Local SQLite Storage
              </h2>
              {stats && (
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {stats.snapshotCount} {stats.snapshotCount === 1 ? 'snapshot' : 'snapshots'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {formatBytes(stats.sizeBytes)}
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs font-mono text-slate-600 dark:text-slate-300 break-all">
              {stats?.databasePath || settings.databasePath || '~/.config/oas-guardian/history.db'}
            </p>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clear saved file history (removes items shown in <strong>Version History</strong> and the <strong>Compare Specifications</strong> dropdowns) or wipe everything including your preferences.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving || (stats !== null && stats.snapshotCount === 0)}
                onClick={() => setConfirmAction('history')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-rose-300 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear File History
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmAction('everything')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Everything &amp; Reset Settings
              </button>
            </div>

            {confirmAction !== 'none' && (
              <div
                role="alert"
                className="mt-2 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <p className="text-xs text-rose-900 dark:text-rose-200">
                  {confirmAction === 'history'
                    ? 'Permanently delete all saved specification snapshots from Version History and Compare dropdowns? Your theme and codegen preferences will be kept.'
                    : 'Permanently delete all saved specification snapshots AND reset all theme, auto-save, and codegen preferences back to defaults?'}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setConfirmAction('none')}
                    className="px-2.5 py-1 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      confirmAction === 'history'
                        ? void handleConfirmClearHistory()
                        : void handleConfirmClearEverything()
                    }
                    className="px-3 py-1 rounded text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
                  >
                    {confirmAction === 'history' ? 'Confirm Clear History' : 'Confirm Clear Everything'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-start gap-3">
          <Plug className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Enterprise Connectors (Planned Extension Ports)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <strong>SharePoint Document Library</strong> (<code>domain.SpecSourceProvider</code>) and{' '}
              <strong>Microsoft Teams Direct Webhook</strong> (<code>domain.AnnouncementPublisher</code>) ports are defined in Go domain interfaces for future rollout. OAS Guardian currently operates 100% offline with zero background network traffic.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
