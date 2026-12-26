export type SpecFormat = 'yaml' | 'json';
export type Severity = 'error' | 'warning' | 'info';
export type IssueCategory = 'syntax' | 'openapi' | 'codegen';
export type ChangeType = 'added' | 'removed' | 'modified';
export type LineDiffStatus = 'equal' | 'added' | 'removed' | 'modified';

export type NavPage = 'dashboard' | 'compare' | 'validate' | 'history' | 'settings';

export interface SpecContent {
  snapshotId?: string;
  fileName: string;
  filePath?: string;
  format: SpecFormat;
  rawContent: string;
}

export interface LineDiffRow {
  leftLine?: number;
  rightLine?: number;
  leftText: string;
  rightText: string;
  status: LineDiffStatus;
}

export interface Issue {
  severity: Severity;
  category: IssueCategory;
  code: string;
  message: string;
  location?: string;
  line?: number;
  column?: number;
  suggestion?: string;
}

export interface SpecSummary {
  id: string;
  title: string;
  version: string;
  openApiVersion: string;
  format: SpecFormat;
  fileName: string;
  filePath?: string;
  canonicalHash: string;
  endpointCount: number;
  valid: boolean;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  createdAt: string;
}

export interface SpecSnapshot {
  summary: SpecSummary;
  rawContent: string;
  issues: Issue[];
}

export interface ValidationResult {
  snapshotId?: string;
  summary: SpecSummary;
  valid: boolean;
  syntaxValid: boolean;
  openApiValid: boolean;
  issues: Issue[];
}

export interface SchemaChange {
  scope: string;
  target: string;
  changeType: ChangeType;
  before?: string;
  after?: string;
  breaking: boolean;
  reason?: string;
}

export interface EndpointDiff {
  method: string;
  path: string;
  operationId?: string;
  summary?: string;
  changeType: ChangeType;
  breaking: boolean;
  breakingReasons?: string[];
  notes?: string[];
  schemaChanges?: SchemaChange[];
}

export interface EquivalenceResult {
  equal: boolean;
  exactHashMatch: boolean;
  baseFormat: SpecFormat;
  targetFormat: SpecFormat;
  baseHash: string;
  targetHash: string;
  summary: string;
}

export interface DiffSummaryCounts {
  addedEndpoints: number;
  removedEndpoints: number;
  modifiedEndpoints: number;
  breakingChanges: number;
  schemaChanges: number;
}

export interface DiffReport {
  id: string;
  generatedAt: string;
  base: SpecSummary;
  target: SpecSummary;
  equivalence: EquivalenceResult;
  counts: DiffSummaryCounts;
  hasBreaking: boolean;
  endpoints: EndpointDiff[];
}

export interface SpecSourceInput {
  snapshotId?: string;
  filePath?: string;
  fileName?: string;
  rawContent?: string;
}

export interface CompareRequest {
  base: SpecSourceInput;
  target: SpecSourceInput;
}

export interface StorageStats {
  snapshotCount: number;
  databasePath: string;
  sizeBytes: number;
}

export interface CodegenRuleSettings {
  requireOperationId: boolean;
  noInlineSchemas: boolean;
  requireResponseSchema: boolean;
  noUntypedObjects: boolean;
  noDuplicateParameters: boolean;
}

export interface Settings {
  theme: 'dark' | 'light';
  autoSaveHistory: boolean;
  codegenRules: CodegenRuleSettings;
  databasePath?: string;
}
