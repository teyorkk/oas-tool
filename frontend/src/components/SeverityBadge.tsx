import { AlertCircle, AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { ChangeType, Severity } from '../types/domain';

export function SeverityBadge({ severity }: { severity: Severity }) {
  if (severity === 'error') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Error
      </span>
    );
  }
  if (severity === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80">
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Info
    </span>
  );
}

export function ChangeTypeBadge({
  changeType,
  breaking,
}: {
  changeType: ChangeType;
  breaking?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {breaking && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-rose-600 text-white dark:bg-rose-600">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Breaking
        </span>
      )}
      {changeType === 'added' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          Added
        </span>
      )}
      {changeType === 'removed' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80">
          Removed
        </span>
      )}
      {changeType === 'modified' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80">
          Modified
        </span>
      )}
    </span>
  );
}
