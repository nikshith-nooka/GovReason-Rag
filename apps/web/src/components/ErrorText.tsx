import { AlertTriangle } from "lucide-react";

/** Every error shows a warning icon with its words, never colour alone. */
export function ErrorText({ title, className = "", children }: { title?: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="alert" className={`flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 ${className}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
