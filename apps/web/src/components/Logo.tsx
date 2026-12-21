/** GovReason's mark: a page with a check (a rule met, with its source) and a small sphere (the catalogue). Ours. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-[30%] bg-grad shadow-glow ${className}`} aria-hidden="true">
      <svg viewBox="0 0 512 512" className="h-[78%] w-[78%]" fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="34">
        <path d="M186 132h104l66 66v150a32 32 0 0 1-32 32H186a32 32 0 0 1-32-32V164a32 32 0 0 1 32-32z" opacity=".55" />
        <path d="M206 268l40 40 78-86" />
        <circle cx="356" cy="140" r="36" fill="#fff" stroke="none" />
      </svg>
    </span>
  );
}
