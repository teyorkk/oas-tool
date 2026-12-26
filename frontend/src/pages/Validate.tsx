import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  FileCode2,
  FilePlus2,
  Play,
  RotateCcw,
  Save,
  WrapText,
} from 'lucide-react';
import { CodeSpecEditor } from '../components/CodeSpecEditor';
import { FileDropZone } from '../components/FileDropZone';
import { ValidationDiagnosticsPanel } from '../components/ValidationDiagnosticsPanel';
import { backend } from '../lib/backend';
import type { SpecFormat, ValidationResult } from '../types/domain';

interface ValidatePageProps {
  initialResult?: ValidationResult | null;
  initialRawContent?: string | null;
  onValidated?: (res: ValidationResult, rawContent: string) => void;
}

const STARTER_OPENAPI = `openapi: 3.0.3
info:
  title: My New Service API
  version: 1.0.0
paths:
  /health:
    get:
      operationId: getHealth
      summary: Service health check
      responses:
        '200':
          description: Healthy
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/HealthStatus'
components:
  schemas:
    HealthStatus:
      type: object
      required: [status]
      properties:
        status:
          type: string
`;

function detectFormat(fileName: string, content: string): SpecFormat {
  if (fileName.toLowerCase().endsWith('.json')) return 'json';
  if (fileName.toLowerCase().endsWith('.yaml') || fileName.toLowerCase().endsWith('.yml')) {
    return 'yaml';
  }
  return content.trimStart().startsWith('{') ? 'json' : 'yaml';
}

export function ValidatePage({
  initialResult,
  initialRawContent,
  onValidated,
}: ValidatePageProps) {
  const [result, setResult] = useState<ValidationResult | null>(initialResult ?? null);
  const [fileName, setFileName] = useState(initialResult?.summary.fileName ?? 'openapi.yaml');
  const [editorContent, setEditorContent] = useState(initialRawContent ?? '');
  const [savedBaseline, setSavedBaseline] = useState(initialRawContent ?? '');
  const [wordWrap, setWordWrap] = useState(false);
  const [jumpLine, setJumpLine] = useState<number | undefined>(undefined);
  const [jumpRevision, setJumpRevision] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!initialResult) return;
    setResult(initialResult);
    setFileName(initialResult.summary.fileName || 'openapi.yaml');
    setErrorMsg(null);

    if (initialRawContent !== undefined && initialRawContent !== null) {
      setEditorContent(initialRawContent);
      setSavedBaseline(initialRawContent);
      return;
    }

    if (initialResult.snapshotId) {
      backend
        .loadSpecContent({ snapshotId: initialResult.snapshotId })
        .then((loaded) => {
          setEditorContent(loaded.rawContent);
          setSavedBaseline(loaded.rawContent);
        })
        .catch(() => {});
    } else if (initialResult.summary.filePath) {
      backend
        .loadSpecContent({ filePath: initialResult.summary.filePath })
        .then((loaded) => {
          setEditorContent(loaded.rawContent);
          setSavedBaseline(loaded.rawContent);
        })
        .catch(() => {});
    }
  }, [initialResult, initialRawContent]);

  const handleNativePath = async (filePath: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const [loaded, res] = await Promise.all([
        backend.loadSpecContent({ filePath }),
        backend.importAndValidate(filePath),
      ]);
      setFileName(loaded.fileName);
      setEditorContent(loaded.rawContent);
      setSavedBaseline(loaded.rawContent);
      setResult(res);
      onValidated?.(res, loaded.rawContent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Validation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleValidateContent = async (name: string, rawContent: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await backend.validateRaw(name, rawContent);
      setFileName(name);
      setEditorContent(rawContent);
      setSavedBaseline(rawContent);
      setResult(res);
      onValidated?.(res, rawContent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Validation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveAs = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const savedPath = await backend.saveSpecFile(fileName, editorContent);
      if (savedPath) {
        setStatusMsg(`Saved specification to ${savedPath}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save As failed');
    }
  };

  const handleLoadStarter = () => {
    void handleValidateContent('starter-api.yaml', STARTER_OPENAPI);
  };

  const handleConvertFormat = async () => {
    const targetFormat: SpecFormat = format === 'yaml' ? 'json' : 'yaml';
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const converted = await backend.convertSpecFormat(fileName, editorContent, targetFormat);
      setFileName(converted.fileName);
      setEditorContent(converted.rawContent);
      setStatusMsg(
        `Converted to ${converted.format.toUpperCase()} (${converted.fileName}). Click "Validate & Snapshot" or "Save As" to persist.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Failed to convert to ${targetFormat.toUpperCase()}`);
    }
  };

  const isDirty = editorContent !== savedBaseline;
  const format = detectFormat(fileName, editorContent);
  const errorLines = result
    ? result.issues.filter((i) => i.severity === 'error' && i.line && i.line > 0).map((i) => i.line!)
    : [];
  const hasDocument = Boolean(editorContent || result);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1">
          <FileDropZone
            compact={hasDocument}
            label={
              hasDocument
                ? 'Load another OpenAPI YAML or JSON file (drop or select)'
                : 'Drop OpenAPI YAML or JSON file here to inspect, edit, and validate'
            }
            disabled={isLoading}
            onNativeFilePathSelected={(p) => void handleNativePath(p)}
            onRawFileLoaded={(name, content) => void handleValidateContent(name, content)}
            onError={setErrorMsg}
          />
        </div>

        {!hasDocument && (
          <button
            type="button"
            disabled={isLoading}
            onClick={handleLoadStarter}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <FilePlus2 className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            Open Starter Editor
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800/80 dark:bg-rose-950/50 p-3.5 text-xs text-rose-800 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-teal-200 bg-teal-50/80 dark:border-teal-800 dark:bg-teal-950/40 p-3.5 text-xs text-teal-900 dark:text-teal-200 font-mono"
        >
          {statusMsg}
        </div>
      )}

      {!hasDocument && !isLoading && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <FileCode2 className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No specification open
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Select or drag an OpenAPI 3.0/3.1 YAML or JSON file above — or click &ldquo;Open Starter Editor&rdquo; — to inspect and edit the source side by side with live diagnostics.
          </p>
        </div>
      )}

      {hasDocument && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <section
            aria-label="OpenAPI Source Editor"
            className="xl:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
          >
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <label htmlFor="validate-filename" className="sr-only">
                  Specification file name
                </label>
                <input
                  id="validate-filename"
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-mono w-48 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <span className="px-1.5 py-0.5 rounded text-[11px] font-mono uppercase bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {format}
                </span>
                {isDirty && (
                  <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                    Modified
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={isLoading || !editorContent.trim()}
                  onClick={() => void handleConvertFormat()}
                  title={`Convert to ${format === 'yaml' ? 'JSON' : 'YAML'}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  To {format === 'yaml' ? 'JSON' : 'YAML'}
                </button>

                <button
                  type="button"
                  onClick={() => setWordWrap((prev) => !prev)}
                  aria-pressed={wordWrap}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    wordWrap
                      ? 'border-teal-500 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <WrapText className="h-3.5 w-3.5" aria-hidden="true" />
                  Wrap
                </button>

                {isDirty && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => setEditorContent(savedBaseline)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Revert
                  </button>
                )}

                <button
                  type="button"
                  disabled={isLoading || !editorContent.trim()}
                  onClick={() => void handleSaveAs()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Save As
                </button>

                <button
                  type="button"
                  disabled={isLoading || !editorContent.trim()}
                  onClick={() => void handleValidateContent(fileName, editorContent)}
                  title="Validate and snapshot current editor content (Ctrl/Cmd + Enter)"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  {isLoading ? 'Validating...' : 'Validate & Snapshot'}
                </button>
              </div>
            </div>

            <CodeSpecEditor
              value={editorContent}
              format={format}
              wordWrap={wordWrap}
              errorLines={errorLines}
              jumpToLine={jumpLine}
              jumpRevision={jumpRevision}
              onChange={setEditorContent}
              onSubmitShortcut={() => void handleValidateContent(fileName, editorContent)}
              minHeightClass="h-[580px]"
              ariaLabel={`OpenAPI source editor (${fileName})`}
            />
          </section>

          <div className="xl:col-span-5">
            {result ? (
              <ValidationDiagnosticsPanel
                result={result}
                isDirty={isDirty}
                onJumpToLine={(line) => {
                  setJumpLine(line);
                  setJumpRevision((r) => r + 1);
                }}
              />
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Click <strong>Validate &amp; Snapshot</strong> to check syntax, OpenAPI compliance, and codegen diagnostics.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
