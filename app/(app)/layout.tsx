import { AppShell } from "@/components/app-shell";
import { requireUser, toPublicUser } from "@/lib/auth";
import {
  getDeadlines,
  getNotifications,
  getSection,
  getSections,
  getSubjectsForUser,
  getTasksFor,
} from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const section = getSection(user.sectionId);
  const subjects = getSubjectsForUser(user);
  const deadlines = getDeadlines(user.sectionId, { includePast: true });
  const tasks = getTasksFor(user.id);
  const sections = getSections();
  const notifications = getNotifications(user);

  return (
    <AppShell
      user={toPublicUser(user)}
      section={section}
      sections={sections.map(({ id, name, code }) => ({ id, name, code }))}
      subjects={subjects.map(({ id, name, code, sectionId }) => ({ id, name, code, sectionId }))}
      deadlines={deadlines}
      tasks={tasks}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
