import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { FileUp, FolderOpen } from 'lucide-react';
import { backend, isDesktopRuntime } from '../lib/backend';

interface FileDropZoneProps {
  label?: string;
  helperText?: string;
  compact?: boolean;
  disabled?: boolean;
  onNativeFilePathSelected?: (filePath: string) => void;
  onRawFileLoaded: (fileName: string, rawContent: string) => void;
  onError?: (message: string) => void;
}

export function FileDropZone({
  label = 'Drop OpenAPI YAML or JSON file here',
  helperText = 'Supports OpenAPI 3.0 and 3.1 (.yaml, .yml, .json) — processed 100% locally',
  compact = false,
  disabled = false,
  onNativeFilePathSelected,
  onRawFileLoaded,
  onError,
}: FileDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const readBrowserFile = async (file: File) => {
    try {
      const content = await file.text();
      onRawFileLoaded(file.name, content);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Failed to read dropped file');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      void readBrowserFile(file);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void readBrowserFile(file);
    }
    e.target.value = '';
  };

  const handleBrowseClick = async () => {
    if (disabled) return;
    if (isDesktopRuntime() && onNativeFilePathSelected) {
      try {
        const selectedPath = await backend.selectSpecFile();
        if (selectedPath) {
          onNativeFilePathSelected(selectedPath);
        }
        return;
      } catch (err) {
        onError?.(err instanceof Error ? err.message : 'Could not open file picker');
        return;
      }
    }
    fileInputRef.current?.click();
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={handleDrop}
      className={`rounded-lg border-2 border-dashed transition-colors ${
        compact ? 'p-4' : 'p-6'
      } ${
        isDragging
          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/30'
          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".yaml,.yml,.json,application/json,text/yaml"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Choose OpenAPI YAML or JSON file"
      />

      <div className={`flex ${compact ? 'items-center justify-between gap-3' : 'flex-col sm:flex-row sm:items-center justify-between gap-4'}`}>
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-md bg-slate-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <FileUp className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</p>
            {!compact && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={handleBrowseClick}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white transition-colors shrink-0"
        >
          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Select File
        </button>
      </div>
    </div>
  );
}
