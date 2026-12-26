import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  GitCompareArrows,
  History as HistoryIcon,
  LayoutDashboard,
  Moon,
  Settings as SettingsIcon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { backend } from './lib/backend';
import { ComparePage } from './pages/Compare';
import { DashboardPage } from './pages/Dashboard';
import { HistoryPage } from './pages/History';
import { SettingsPage } from './pages/Settings';
import { ValidatePage } from './pages/Validate';
import type { NavPage, Settings, ValidationResult } from './types/domain';

interface NavItem {
  id: NavPage;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'compare', label: 'Compare Specifications', icon: GitCompareArrows },
  { id: 'validate', label: 'Validate Specification', icon: CheckCircle2 },
  { id: 'history', label: 'Version History', icon: HistoryIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

function applyThemeToDOM(theme: 'dark' | 'light') {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', theme);
  }
  localStorage.setItem('oas-guardian-theme', theme);
}

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [lastValidation, setLastValidation] = useState<ValidationResult | null>(null);
  const [lastValidationRaw, setLastValidationRaw] = useState<string | null>(null);
  const [compareBaseId, setCompareBaseId] = useState<string | undefined>(undefined);
  const [compareTargetId, setCompareTargetId] = useState<string | undefined>(undefined);
  const [settings, setSettings] = useState<Settings>({
    theme: 'dark',
    autoSaveHistory: true,
    codegenRules: {
      requireOperationId: true,
      noInlineSchemas: true,
      requireResponseSchema: true,
      noUntypedObjects: true,
      noDuplicateParameters: true,
    },
  });

  useEffect(() => {
    backend
      .getSettings()
      .then((loaded) => {
        setSettings(loaded);
        applyThemeToDOM(loaded.theme);
      })
      .catch(() => {
        applyThemeToDOM('dark');
      });
  }, []);

  const handleToggleTheme = async () => {
    const nextTheme: 'dark' | 'light' = settings.theme === 'dark' ? 'light' : 'dark';
    const nextSettings: Settings = { ...settings, theme: nextTheme };
    setSettings(nextSettings);
    applyThemeToDOM(nextTheme);
    try {
      const saved = await backend.saveSettings(nextSettings);
      setSettings(saved);
    } catch {
      // Keep local theme active even if persistence fails
    }
  };

  const handleInspectSnapshot = async (snapshotId: string) => {
    try {
      const [res, loaded] = await Promise.all([
        backend.inspectHistorySnapshot(snapshotId),
        backend.loadSpecContent({ snapshotId }),
      ]);
      setLastValidation(res);
      setLastValidationRaw(loaded.rawContent);
      setActivePage('validate');
    } catch {
      setActivePage('validate');
    }
  };

  const handleSelectForCompare = (role: 'base' | 'target', snapshotId: string) => {
    if (role === 'base') {
      setCompareBaseId(snapshotId);
    } else {
      setCompareTargetId(snapshotId);
    }
    setActivePage('compare');
  };

  const handleComparePair = (baseId: string, targetId: string) => {
    setCompareBaseId(baseId);
    setCompareTargetId(targetId);
    setActivePage('compare');
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <aside
        aria-label="Primary Navigation"
        className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between"
      >
        <div>
          <div className="h-14 px-4 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
            <div className="h-8 w-8 rounded-md bg-teal-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm font-semibold tracking-tight truncate">
                OAS Guardian
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Local OpenAPI Utility
              </span>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/70'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            className="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
          >
            <span>Theme: {settings.theme === 'dark' ? 'Dark' : 'Light'}</span>
            {settings.theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            )}
          </button>
          <div className="px-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-500">
            <span>Offline Mode</span>
            <span>v0.1.0</span>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-6 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 flex items-center justify-between">
          <h1 className="text-base font-semibold tracking-tight">{activeNav.label}</h1>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            OpenAPI 3.0 / 3.1
          </span>
        </header>

        <div className="flex-1 p-6 overflow-y-auto">
          {activePage === 'dashboard' ? (
            <DashboardPage
              onNavigate={setActivePage}
              onQuickValidated={(res, raw) => {
                setLastValidation(res);
                setLastValidationRaw(raw ?? null);
                setActivePage('validate');
              }}
              onInspectSnapshot={(id) => void handleInspectSnapshot(id)}
              onComparePair={handleComparePair}
            />
          ) : activePage === 'validate' ? (
            <ValidatePage
              initialResult={lastValidation}
              initialRawContent={lastValidationRaw}
              onValidated={(res, raw) => {
                setLastValidation(res);
                setLastValidationRaw(raw);
              }}
            />
          ) : activePage === 'compare' ? (
            <ComparePage
              presetBaseSnapshotId={compareBaseId}
              presetTargetSnapshotId={compareTargetId}
            />
          ) : activePage === 'history' ? (
            <HistoryPage
              onInspectSnapshot={(id) => void handleInspectSnapshot(id)}
              onSelectForCompare={handleSelectForCompare}
              onNavigateValidate={() => setActivePage('validate')}
            />
          ) : (
            <SettingsPage
              settings={settings}
              onSettingsChange={(updated) => {
                setSettings(updated);
                applyThemeToDOM(updated.theme);
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
