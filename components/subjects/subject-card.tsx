import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { SubjectCard as SubjectCardData } from "@/lib/data";
import { cn, formatDate } from "@/lib/utils";

export function SubjectCard({
  subject,
  sectionCode,
  className,
}: {
  subject: SubjectCardData;
  sectionCode?: string;
  className?: string;
}) {
  return (
    <Link
      href={`/subjects/${subject.id}`}
      className={cn("card card-hover group flex min-h-[132px] flex-col p-4 focus-visible:ring-2", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
          {subject.code}
        </span>
        <span className="flex h-6 w-6 items-center justify-center rounded text-slate-300 transition group-hover:bg-slate-50 group-hover:text-slate-600 dark:text-zinc-600 dark:group-hover:bg-zinc-800 dark:group-hover:text-zinc-300">
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>

      <h3 className="mt-2.5 line-clamp-2 text-[13.5px] font-semibold leading-snug text-slate-900 group-hover:text-slate-950 dark:text-zinc-100 dark:group-hover:text-white">
        {subject.name}
      </h3>

      <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400 dark:text-zinc-500">
        {sectionCode ? `${sectionCode} · ` : ""}
        {subject.documentCount} PDF{subject.documentCount === 1 ? "" : "s"} ·{" "}
        {subject.lastUpdated ? `updated ${formatDate(subject.lastUpdated)}` : "new this term"}
      </p>

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-[10px] text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
        <span>
          <span className="font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
            {subject.counts.assignments}
          </span>{" "}
          assignments
        </span>
        <span>
          <span className="font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
            {subject.counts.notes}
          </span>{" "}
          notes
        </span>
        <span>
          <span className="font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
            {subject.counts["question-banks"]}
          </span>{" "}
          q-banks
        </span>
      </div>
    </Link>
  );
}
