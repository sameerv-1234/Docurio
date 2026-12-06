import type { Metadata } from "next";
import { UserCog } from "lucide-react";
import { requireRole, toPublicUser } from "@/lib/auth";
import {
  getDeadlines,
  getRecentDocuments,
  getSection,
  getSectionRoster,
  getSections,
  getSubjectsForUser,
  getUploaderStats,
} from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";
import { SectionConsole } from "@/components/panels/section-console";

export const metadata: Metadata = { title: "Class rep console" };

export const dynamic = "force-dynamic";

export default async function CrPage() {
  const user = await requireRole(["cr"]);
  const section = getSection(user.sectionId);
  const subjects = getSubjectsForUser(user);
  const roster = user.sectionId ? getSectionRoster(user.sectionId) : [];
  const deadlines = getDeadlines(user.sectionId, { includePast: true });
  const recent = getRecentDocuments(user, 50);
  const uploadStats = getUploaderStats(user.sectionId);
  const sections = getSections().map(({ id, name, code }) => ({ id, name, code }));

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Class rep console" }]} />

      <PageHeader
        eyebrow={
          <>
            <UserCog className="h-3.5 w-3.5" />
            Class representative
            {section ? (
              <>
                <span className="h-2.5 w-px bg-zinc-200 dark:bg-zinc-700" />
                <span className="text-slate-500 dark:text-zinc-400">{section.code}</span>
              </>
            ) : null}
          </>
        }
        title="Class rep console"
        description="Share notes and previous papers with your classmates, manage the files you uploaded, and keep the class calendar up to date."
      />

      <div className="mt-6">
        <SectionConsole
          mode="cr"
          viewer={toPublicUser(user)}
          section={section}
          subjects={subjects}
          roster={roster}
          deadlines={deadlines}
          recent={recent}
          uploadStats={uploadStats}
          sections={sections}
        />
      </div>
    </div>
  );
}
