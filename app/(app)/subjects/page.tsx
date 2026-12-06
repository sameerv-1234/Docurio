import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, FolderTree, GraduationCap, Settings2, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSection, getSections, getSubjectsForUser } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";
import { SubjectsGrid } from "@/components/subjects/subjects-grid";
import { CATEGORY_META } from "@/components/ui/category";

export const metadata: Metadata = { title: "Subjects" };

export default async function SubjectsPage() {
  const user = await requireUser();
  const section = getSection(user.sectionId);
  const subjects = getSubjectsForUser(user);
  const sections = getSections();
  const sectionCodes = Object.fromEntries(sections.map((item) => [item.id, item.code]));
  const documentCount = subjects.reduce((sum, subject) => sum + subject.documentCount, 0);

  const manageHref =
    user.role === "admin" ? "/admin" : user.role === "teacher" ? "/teacher" : user.role === "cr" ? "/cr" : null;

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Subjects" }]} />

      <PageHeader
        eyebrow={
          <>
            <FolderTree className="h-3.5 w-3.5" />
            Library
            {section ? (
              <>
                <span className="h-2.5 w-px bg-zinc-200 dark:bg-zinc-700" />
                <span className="text-slate-500 dark:text-zinc-400">{section.code}</span>
              </>
            ) : null}
          </>
        }
        title="Subject folders"
        description={
          user.role === "admin"
            ? "Every subject across the institution, organised into assignments, notes and question banks."
            : `All ${subjects.length} subjects for ${section?.name ?? "your section"} — ${documentCount} documents, organised into three folders each.`
        }
        actions={
          manageHref ? (
            <Link href={manageHref} className="btn btn-secondary btn-sm sm:h-9">
              <Settings2 className="h-3.5 w-3.5" />
              Manage library
            </Link>
          ) : null
        }
      />

      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        {(["assignments", "notes", "question-banks"] as const).map((category) => {
          const meta = CATEGORY_META[category];
          const total = subjects.reduce((sum, subject) => sum + subject.counts[category], 0);
          return (
            <div
              key={category}
              className="flex items-center gap-3 rounded-lg border border-zinc-200/80 bg-white/60 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/30"
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${meta.tint}`}>
                <meta.icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-medium text-zinc-700 dark:text-zinc-300">
                  {meta.label}
                </p>
                <p className="text-[10.5px] text-zinc-400 dark:text-zinc-500">
                  {total} document{total === 1 ? "" : "s"} across all subjects
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <SubjectsGrid
          subjects={subjects}
          sectionCodes={sectionCodes}
          showSection={user.role === "admin"}
          emptyAction={
            manageHref ? (
              <Link href={manageHref} className="btn btn-accent btn-sm">
                <ShieldCheck className="h-3.5 w-3.5" />
                Create the first subject
              </Link>
            ) : null
          }
        />
      </div>

      <div className="mt-8 flex flex-col items-start gap-3 rounded-lg border border-dashed border-zinc-200 px-4 py-3.5 text-[11.5px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
          <BookOpen className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          How it is organised
        </div>
        <span className="hidden h-3 w-px bg-zinc-200 dark:bg-zinc-700 sm:block" />
        <p className="leading-relaxed">
          Faculty and CRs upload into <span className="font-medium text-amber-600 dark:text-amber-400">Assignments</span>,{" "}
          <span className="font-medium text-emerald-600 dark:text-emerald-400">Notes</span> and{" "}
          <span className="font-medium text-sky-600 dark:text-sky-400">Question Banks & PYQs</span>. Every PDF is
          downloadable.
        </p>
        <span className="ml-auto hidden items-center gap-1.5 text-[10.5px] text-zinc-400 dark:text-zinc-500 sm:flex">
          <GraduationCap className="h-3.5 w-3.5" />
          {subjects.length} subjects
        </span>
      </div>
    </div>
  );
}
