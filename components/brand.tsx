export function LogoMark({
  className = "h-8 w-8",
  rounded = "rounded-[7px]",
}: {
  className?: string;
  rounded?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 ${rounded} ${className}`}
      aria-hidden
    >
      <svg viewBox="0 0 32 32" fill="none" className="h-[62%] w-[62%]">
        <path
          d="M9.5 7.5h7.2a8.5 8.5 0 0 1 0 17H9.5V7.5Z"
          stroke="currentColor"
          strokeWidth="2.15"
          strokeLinejoin="round"
        />
        <path
          d="M13.9 12.1h3a3.9 3.9 0 0 1 0 7.8h-3"
          stroke="currentColor"
          strokeWidth="2.15"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`text-[14px] font-semibold uppercase tracking-[0.14em] text-zinc-900 dark:text-white ${className}`}
    >
      Docurio
    </span>
  );
}
