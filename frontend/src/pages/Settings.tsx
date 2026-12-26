import { useState } from 'react';
import { Database, Plug, RotateCcw } from 'lucide-react';
import { backend } from '../lib/backend';
import type { CodegenRuleSettings, Settings } from '../types/domain';

interface SettingsPageProps {
  settings: Settings;
  onSettingsChange: (updated: Settings) => void;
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

export function SettingsPage({ settings, onSettingsChange }: SettingsPageProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const persistUpdate = async (next: Settings, label: string) => {
    setIsSaving(true);
    setStatusMsg(null);
    try {
      const saved = await backend.saveSettings(next);
      onSettingsChange(saved);
      setStatusMsg(label);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsSaving(true);
    setStatusMsg(null);
    try {
      const defaults = await backend.resetSettings();
      onSettingsChange(defaults);
      setStatusMsg('Restored default preferences.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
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
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Local SQLite Storage Path
            </h2>
            <p className="mt-1 text-xs font-mono text-slate-600 dark:text-slate-300 break-all">
              {settings.databasePath || '~/.config/oas-guardian/history.db'}
            </p>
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
