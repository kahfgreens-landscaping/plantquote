/**
 * Renders prices using the official UAE Dirham symbol (\u20C3 / SVG emblem)
 * positioned cleanly to the left of the number. Never renders AED beside the symbol.
 */
export default function DirhamPrice({ amount, className = '' }) {
  const formatted = Number(amount || 0).toLocaleString('en-AE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${className}`}>
      <svg
        aria-label="UAE Dirham"
        viewBox="0 0 24 24"
        className="w-[0.92em] h-[0.92em] shrink-0 fill-none stroke-current"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 4v16" />
        <path d="M6 5h5.5a6.5 6.5 0 0 1 0 14H6" />
        <path d="M3 10.5h12" />
        <path d="M3 13.5h12" />
      </svg>
      <span>{formatted}</span>
    </span>
  );
}
