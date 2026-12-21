import { AlertTriangle, RotateCw } from "lucide-react";

/** Every error shows a warning icon with its words, never colour alone. */
export function ErrorText({ title, className = "", children, onRetry }: { title?: string; className?: string; children: React.ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" data-testid="error" className={`flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 ${className}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-red-300 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100">
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        )}
      </div>
    </div>
  );
}
