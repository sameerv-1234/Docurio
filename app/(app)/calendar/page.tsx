import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getDeadlines,
  getQuizzesForUser,
  getSections,
  getSubjectsForUser,
  getTasksFor,
} from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";
import { CalendarBoard } from "@/components/calendar/calendar-board";

export const metadata: Metadata = { title: "Calendar" };

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const user = await requireUser();
  const deadlines = getDeadlines(user.sectionId, { includePast: true });
  const tasks = getTasksFor(user.id);
  const subjects = getSubjectsForUser(user).map(({ id, name, code, sectionId }) => ({
    id,
    name,
    code,
    sectionId,
  }));
  const sections = user.role === "admin" ? getSections() : undefined;
  const quizzes = getQuizzesForUser(user).map(({ id, title, subjectCode, dueAt }) => ({
    id,
    title,
    subjectCode,
    dueAt,
  }));

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Calendar" }]} />

      <PageHeader
        eyebrow={
          <>
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Term schedule</span>
          </>
        }
        title="Academic calendar"
        description="A month view of assignment deadlines, quiz closures and your private tasks. Hover a date to preview what is due."
      />

      <div className="mt-6">
        <CalendarBoard
          deadlines={deadlines}
          quizzes={quizzes}
          tasks={tasks}
          subjects={subjects}
          sections={sections}
          viewer={user}
          canPublish={user.role !== "student"}
        />
      </div>
    </div>
  );
}
