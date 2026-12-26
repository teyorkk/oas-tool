import type {
  CompareRequest,
  DiffReport,
  EquivalenceResult,
  Settings,
  SpecSnapshot,
  SpecSummary,
  ValidationResult,
} from '../types/domain';

interface WailsAppBridge {
  GetAppInfo(): Promise<Record<string, string>>;
  GetSettings(): Promise<Settings>;
  SaveSettings(settings: Settings): Promise<Settings>;
  ResetSettings(): Promise<Settings>;
  SelectSpecFile(): Promise<string>;
  ImportAndValidate(filePath: string): Promise<ValidationResult>;
  ValidateRaw(fileName: string, rawContent: string): Promise<ValidationResult>;
  CompareSpecs(req: CompareRequest): Promise<DiffReport>;
  CheckEquivalence(req: CompareRequest): Promise<EquivalenceResult>;
  ExportReport(req: CompareRequest, format: string): Promise<string>;
  GenerateTeamsAnnouncement(req: CompareRequest): Promise<string>;
  ListHistory(): Promise<SpecSummary[]>;
  GetHistorySnapshot(id: string): Promise<SpecSnapshot>;
  InspectHistorySnapshot(id: string): Promise<ValidationResult>;
  DeleteHistoryItem(id: string): Promise<void>;
}

declare global {
  interface Window {
    go?: {
      app?: {
        App?: WailsAppBridge;
      };
    };
  }
}

const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  autoSaveHistory: true,
  codegenRules: {
    requireOperationId: true,
    noInlineSchemas: true,
    requireResponseSchema: true,
    noUntypedObjects: true,
    noDuplicateParameters: true,
  },
  databasePath: 'local-browser-preview',
};

function getBridge(): WailsAppBridge | undefined {
  return window.go?.app?.App;
}

export function isDesktopRuntime(): boolean {
  return Boolean(getBridge());
}

export const backend = {
  async getAppInfo(): Promise<Record<string, string>> {
    const bridge = getBridge();
    if (bridge) return bridge.GetAppInfo();
    return {
      name: 'OAS Guardian',
      version: '0.1.0',
      mode: 'browser-preview',
      databasePath: DEFAULT_SETTINGS.databasePath ?? '',
    };
  },

  async getSettings(): Promise<Settings> {
    const bridge = getBridge();
    if (bridge) return bridge.GetSettings();
    const raw = localStorage.getItem('oas-guardian-settings');
    if (raw) {
      try {
        return JSON.parse(raw) as Settings;
      } catch {
        return DEFAULT_SETTINGS;
      }
    }
    return DEFAULT_SETTINGS;
  },

  async saveSettings(settings: Settings): Promise<Settings> {
    const bridge = getBridge();
    localStorage.setItem('oas-guardian-theme', settings.theme);
    if (bridge) return bridge.SaveSettings(settings);
    localStorage.setItem('oas-guardian-settings', JSON.stringify(settings));
    return settings;
  },

  async resetSettings(): Promise<Settings> {
    const bridge = getBridge();
    localStorage.setItem('oas-guardian-theme', DEFAULT_SETTINGS.theme);
    if (bridge) return bridge.ResetSettings();
    localStorage.setItem('oas-guardian-settings', JSON.stringify(DEFAULT_SETTINGS));
    return DEFAULT_SETTINGS;
  },

  async selectSpecFile(): Promise<string> {
    const bridge = getBridge();
    if (!bridge) {
      throw new Error('Native file dialog requires the Wails desktop runtime. Use Drag & Drop or browse local file.');
    }
    return bridge.SelectSpecFile();
  },

  async importAndValidate(filePath: string): Promise<ValidationResult> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.ImportAndValidate(filePath);
  },

  async validateRaw(fileName: string, rawContent: string): Promise<ValidationResult> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.ValidateRaw(fileName, rawContent);
  },

  async compareSpecs(req: CompareRequest): Promise<DiffReport> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.CompareSpecs(req);
  },

  async checkEquivalence(req: CompareRequest): Promise<EquivalenceResult> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.CheckEquivalence(req);
  },

  async exportReport(req: CompareRequest, format: 'md' | 'html'): Promise<string> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.ExportReport(req, format);
  },

  async generateTeamsAnnouncement(req: CompareRequest): Promise<string> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.GenerateTeamsAnnouncement(req);
  },

  async listHistory(): Promise<SpecSummary[]> {
    const bridge = getBridge();
    if (!bridge) return [];
    return bridge.ListHistory();
  },

  async getHistorySnapshot(id: string): Promise<SpecSnapshot> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.GetHistorySnapshot(id);
  },

  async inspectHistorySnapshot(id: string): Promise<ValidationResult> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.InspectHistorySnapshot(id);
  },

  async deleteHistoryItem(id: string): Promise<void> {
    const bridge = getBridge();
    if (!bridge) return;
    return bridge.DeleteHistoryItem(id);
  },
};
