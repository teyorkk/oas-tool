import type {
  CompareRequest,
  DiffReport,
  EquivalenceResult,
  LineDiffRow,
  Settings,
  SpecContent,
  SpecSnapshot,
  SpecSourceInput,
  SpecSummary,
  StorageStats,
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
  LoadSpecContent(src: SpecSourceInput): Promise<SpecContent>;
  ComputeLineDiff(baseRaw: string, targetRaw: string): Promise<LineDiffRow[]>;
  SaveSpecFile(suggestedFileName: string, rawContent: string): Promise<string>;
  ConvertSpecFormat(fileName: string, rawContent: string, targetFormat: string): Promise<SpecContent>;
  ValidatePreview(fileName: string, rawContent: string): Promise<ValidationResult>;
  ExportReport(req: CompareRequest, format: string): Promise<string>;
  GenerateTeamsAnnouncement(req: CompareRequest): Promise<string>;
  ListHistory(): Promise<SpecSummary[]>;
  GetHistorySnapshot(id: string): Promise<SpecSnapshot>;
  InspectHistorySnapshot(id: string): Promise<ValidationResult>;
  DeleteHistoryItem(id: string): Promise<void>;
  GetStorageStats(): Promise<StorageStats>;
  ClearHistoryStorage(): Promise<number>;
  ClearAllStorageAndReset(): Promise<Settings>;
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

  async loadSpecContent(src: SpecSourceInput): Promise<SpecContent> {
    const bridge = getBridge();
    if (bridge) return bridge.LoadSpecContent(src);
    if (src.rawContent !== undefined) {
      const fileName = src.fileName ?? 'spec.yaml';
      const format = fileName.toLowerCase().endsWith('.json') ? 'json' : 'yaml';
      return { fileName, format, rawContent: src.rawContent };
    }
    throw new Error('Wails backend is not attached.');
  },

  async computeLineDiff(baseRaw: string, targetRaw: string): Promise<LineDiffRow[]> {
    const bridge = getBridge();
    if (bridge) return bridge.ComputeLineDiff(baseRaw, targetRaw);
    const left = baseRaw.replace(/\r\n/g, '\n').split('\n');
    const right = targetRaw.replace(/\r\n/g, '\n').split('\n');
    const max = Math.max(left.length, right.length);
    const rows: LineDiffRow[] = [];
    for (let i = 0; i < max; i += 1) {
      const l = left[i];
      const r = right[i];
      if (l === r) {
        rows.push({ leftLine: i + 1, rightLine: i + 1, leftText: l ?? '', rightText: r ?? '', status: 'equal' });
      } else if (l === undefined) {
        rows.push({ rightLine: i + 1, leftText: '', rightText: r ?? '', status: 'added' });
      } else if (r === undefined) {
        rows.push({ leftLine: i + 1, leftText: l, rightText: '', status: 'removed' });
      } else {
        rows.push({ leftLine: i + 1, rightLine: i + 1, leftText: l, rightText: r, status: 'modified' });
      }
    }
    return rows;
  },

  async saveSpecFile(suggestedFileName: string, rawContent: string): Promise<string> {
    const bridge = getBridge();
    if (bridge) return bridge.SaveSpecFile(suggestedFileName, rawContent);
    const blob = new Blob([rawContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = suggestedFileName || 'openapi-spec.yaml';
    anchor.click();
    URL.revokeObjectURL(url);
    return suggestedFileName || 'openapi-spec.yaml';
  },

  async convertSpecFormat(
    fileName: string,
    rawContent: string,
    targetFormat: 'yaml' | 'json'
  ): Promise<SpecContent> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.ConvertSpecFormat(fileName, rawContent, targetFormat);
  },

  async validatePreview(fileName: string, rawContent: string): Promise<ValidationResult> {
    const bridge = getBridge();
    if (!bridge) throw new Error('Wails backend is not attached.');
    return bridge.ValidatePreview(fileName, rawContent);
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

  async getStorageStats(): Promise<StorageStats> {
    const bridge = getBridge();
    if (bridge) return bridge.GetStorageStats();
    return {
      snapshotCount: 0,
      databasePath: DEFAULT_SETTINGS.databasePath ?? 'local-browser-preview',
      sizeBytes: 0,
    };
  },

  async clearHistoryStorage(): Promise<number> {
    const bridge = getBridge();
    if (!bridge) return 0;
    return bridge.ClearHistoryStorage();
  },

  async clearAllStorageAndReset(): Promise<Settings> {
    const bridge = getBridge();
    localStorage.removeItem('oas-guardian-settings');
    localStorage.removeItem('oas-guardian-theme');
    if (bridge) return bridge.ClearAllStorageAndReset();
    return DEFAULT_SETTINGS;
  },
};
