import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  GitCompareArrows,
  History as HistoryIcon,
  LayoutDashboard,
  Minus,
  Moon,
  Plus,
  Settings as SettingsIcon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { backend } from './lib/backend';
import {
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  applyZoomLevel,
  formatZoomPercent,
  loadZoomLevel,
  saveZoomLevel,
  stepZoom,
} from './lib/zoom';
import { ComparePage } from './pages/Compare';
import { DashboardPage } from './pages/Dashboard';
import { HistoryPage } from './pages/History';
import { SettingsPage } from './pages/Settings';
import { ValidatePage } from './pages/Validate';
import type { NavPage, Settings, ValidationResult } from './types/domain';

interface NavItem {
  id: NavPage;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    subtitle: 'Local workspace overview and quick OpenAPI import',
    icon: LayoutDashboard,
  },
  {
    id: 'compare',
    label: 'Compare Specifications',
    shortLabel: 'Compare',
    subtitle: 'Side-by-side source editor, line diff, and semantic breaking-change analysis',
    icon: GitCompareArrows,
  },
  {
    id: 'validate',
    label: 'Validate Specification',
    shortLabel: 'Validate',
    subtitle: 'Live YAML/JSON editor with OpenAPI 3.0/3.1 and frontend codegen diagnostics',
    icon: CheckCircle2,
  },
  {
    id: 'history',
    label: 'Version History',
    shortLabel: 'History',
    subtitle: 'Offline SQLite specification snapshots',
    icon: HistoryIcon,
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    subtitle: 'Theme, storage path, and codegen diagnostic rules',
    icon: SettingsIcon,
  },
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
  const [zoomLevel, setZoomLevel] = useState<number>(() => loadZoomLevel());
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

  useEffect(() => {
    applyZoomLevel(zoomLevel);
  }, [zoomLevel]);

  const updateZoom = (next: number) => {
    const applied = saveZoomLevel(next);
    setZoomLevel(applied);
    applyZoomLevel(applied);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setZoomLevel((prev) => {
          const next = stepZoom(prev, ZOOM_STEP);
          saveZoomLevel(next);
          return next;
        });
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setZoomLevel((prev) => {
          const next = stepZoom(prev, -ZOOM_STEP);
          saveZoomLevel(next);
          return next;
        });
      } else if (e.key === '0') {
        e.preventDefault();
        saveZoomLevel(ZOOM_DEFAULT);
        setZoomLevel(ZOOM_DEFAULT);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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
    <div className="h-screen overflow-hidden flex flex-col md:flex-row bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <aside
        aria-label="Primary Navigation"
        className="hidden md:flex md:w-60 md:h-full shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col justify-between"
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
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Local OpenAPI Studio
              </span>
            </div>
          </div>

          <nav className="p-2.5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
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
          <div
            aria-label="Display Zoom Controls"
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <button
              type="button"
              disabled={zoomLevel <= ZOOM_MIN}
              onClick={() => updateZoom(stepZoom(zoomLevel, -ZOOM_STEP))}
              aria-label="Zoom out"
              title="Zoom out (Ctrl/Cmd + -)"
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => updateZoom(ZOOM_DEFAULT)}
              title="Reset zoom to 100% (Ctrl/Cmd + 0)"
              className="px-2 py-0.5 rounded font-mono font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              {formatZoomPercent(zoomLevel)}
            </button>
            <button
              type="button"
              disabled={zoomLevel >= ZOOM_MAX}
              onClick={() => updateZoom(stepZoom(zoomLevel, ZOOM_STEP))}
              aria-label="Zoom in"
              title="Zoom in (Ctrl/Cmd + +)"
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleToggleTheme()}
            aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            className="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <span>Theme: {settings.theme === 'dark' ? 'Dark' : 'Light'}</span>
            {settings.theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            )}
          </button>
          <div className="px-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Offline SQLite</span>
            <span className="font-mono">v0.2.0</span>
          </div>
        </div>
      </aside>

      <div className="md:hidden shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-2.5 py-1.5 rounded text-xs font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void handleToggleTheme()}
          aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
          className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shrink-0"
        >
          {settings.theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <header className="h-14 shrink-0 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {activeNav.label}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:block">
              {activeNav.subtitle}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-600 dark:text-slate-300 shrink-0">
            OpenAPI 3.0 / 3.1
          </span>
        </header>

        <div className="flex-1 overflow-y-auto p-5 lg:p-6">
          <div className="w-full">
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
                zoomLevel={zoomLevel}
                onZoomChange={updateZoom}
                onSettingsChange={(updated) => {
                  setSettings(updated);
                  applyThemeToDOM(updated.theme);
                }}
                onHistoryCleared={() => {
                  setCompareBaseId(undefined);
                  setCompareTargetId(undefined);
                  setLastValidation(null);
                  setLastValidationRaw(null);
                }}
                onEverythingCleared={(defaults) => {
                  setSettings(defaults);
                  applyThemeToDOM(defaults.theme);
                  updateZoom(ZOOM_DEFAULT);
                  setCompareBaseId(undefined);
                  setCompareTargetId(undefined);
                  setLastValidation(null);
                  setLastValidationRaw(null);
                }}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
