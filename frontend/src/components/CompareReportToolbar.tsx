import { useState } from 'react';
import { Check, Copy, Download, MessageSquareShare, X } from 'lucide-react';
import { backend } from '../lib/backend';
import type { CompareRequest, DiffReport } from '../types/domain';

interface CompareReportToolbarProps {
  request: CompareRequest;
  report: DiffReport;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export function CompareReportToolbar({
  request,
  report,
  onStatus,
  onError,
}: CompareReportToolbarProps) {
  const [teamsMessage, setTeamsMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleExport = async (format: 'md' | 'html') => {
    try {
      const savedPath = await backend.exportReport(request, format);
      if (savedPath) {
        onStatus(`Exported ${format.toUpperCase()} report to ${savedPath}`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : `Failed to export ${format} report`);
    }
  };

  const handleTeamsPreview = async () => {
    setCopied(false);
    try {
      const msg = await backend.generateTeamsAnnouncement(request);
      setTeamsMessage(msg);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to build Teams announcement');
    }
  };

  const handleCopy = async () => {
    if (!teamsMessage) return;
    await navigator.clipboard.writeText(teamsMessage);
    setCopied(true);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {report.base.title} ({report.base.version ? `v${report.base.version}` : 'base'}) →{' '}
            {report.target.title} ({report.target.version ? `v${report.target.version}` : 'target'})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
            {report.base.fileName} vs {report.target.fileName}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void handleExport('md')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Markdown
          </button>
          <button
            type="button"
            onClick={() => void handleExport('html')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export HTML
          </button>
          <button
            type="button"
            onClick={() => void handleTeamsPreview()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-teal-600 hover:bg-teal-700 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <MessageSquareShare className="h-3.5 w-3.5" aria-hidden="true" />
            Teams Announcement
          </button>
        </div>
      </div>

      {teamsMessage && (
        <div className="rounded-md border border-teal-200 dark:border-teal-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Microsoft Teams Announcement (Ready to Paste)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-teal-600 hover:bg-teal-700 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Text
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Close Teams announcement preview"
                onClick={() => setTeamsMessage(null)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <pre className="text-xs font-mono whitespace-pre-wrap text-slate-800 dark:text-slate-200 max-h-56 overflow-y-auto">
            {teamsMessage}
          </pre>
        </div>
      )}
    </div>
  );
}
