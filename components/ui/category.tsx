import type { DocCategory } from "@/lib/types";
import { BookOpenCheck, ClipboardList, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

export const CATEGORY_META = {
  assignments: {
    icon: ClipboardList,
    label: "Assignments",
    tint: "text-amber-600 bg-amber-50 border-amber-200/70 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/20",
    dot: "bg-amber-500",
  },
  notes: {
    icon: BookOpenCheck,
    label: "Notes",
    tint: "text-emerald-600 bg-emerald-50 border-emerald-200/70 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/20",
    dot: "bg-emerald-500",
  },
  "question-banks": {
    icon: GraduationCap,
    label: "Question Banks & PYQs",
    tint: "text-sky-600 bg-sky-50 border-sky-200/70 dark:text-sky-400 dark:bg-sky-500/10 dark:border-sky-500/20",
    dot: "bg-sky-500",
  },
} satisfies Record<DocCategory, { icon: typeof ClipboardList; label: string; tint: string; dot: string }>;

export function CategoryIcon({
  category,
  className,
  size = "md",
}: {
  category: DocCategory;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const meta = CATEGORY_META[category];
  const Icon = meta.icon;
  const sizes = {
    sm: "h-7 w-7 rounded-lg [&>svg]:h-3.5 [&>svg]:w-3.5",
    md: "h-9 w-9 rounded-md [&>svg]:h-4 [&>svg]:w-4",
    lg: "h-11 w-11 rounded-md [&>svg]:h-5 [&>svg]:w-5",
  };
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center border", meta.tint, sizes[size], className)}>
      <Icon />
    </span>
  );
}

export function CategoryBadge({ category }: { category: DocCategory }) {
  const meta = CATEGORY_META[category];
  return (
    <span className={cn("chip border-0", meta.tint)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}
