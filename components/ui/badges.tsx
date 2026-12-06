import { ROLE_META } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RoleBadge({
  role,
  className,
  full,
}: {
  role: Role;
  className?: string;
  full?: boolean;
}) {
  const meta = ROLE_META[role];
  return (
    <span className={cn("chip", meta.chip, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {full ? meta.label : meta.short}
    </span>
  );
}

export function VisibilityBadge({ isPublic }: { isPublic: boolean }) {
  return isPublic ? (
    <span className="chip bg-sky-50 text-sky-700 ring-sky-200/70 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/20">
      Public
    </span>
  ) : (
    <span className="chip bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700">
      Private
    </span>
  );
}
