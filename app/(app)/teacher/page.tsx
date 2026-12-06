import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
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

export const metadata: Metadata = { title: "Faculty console" };

export const dynamic = "force-dynamic";

export default async function TeacherPage() {
  const user = await requireRole(["teacher"]);
  const section = getSection(user.sectionId);
  const subjects = getSubjectsForUser(user);
  const roster = user.sectionId ? getSectionRoster(user.sectionId) : [];
  const deadlines = getDeadlines(user.sectionId, { includePast: true });
  const recent = getRecentDocuments(user, 50);
  const uploadStats = getUploaderStats(user.sectionId);
  const sections = getSections().map(({ id, name, code }) => ({ id, name, code }));

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Faculty console" }]} />

      <PageHeader
        eyebrow={
          <>
            <ShieldCheck className="h-3.5 w-3.5" />
            Faculty
            {section ? (
              <>
                <span className="h-2.5 w-px bg-zinc-200 dark:bg-zinc-700" />
                <span className="text-slate-500 dark:text-zinc-400">{section.code}</span>
              </>
            ) : null}
          </>
        }
        title="Faculty console"
        description="Manage class representatives and students, upload to every subject folder, and publish mandatory deadlines for your section."
      />

      <div className="mt-6">
        <SectionConsole
          mode="teacher"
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
