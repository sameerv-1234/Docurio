import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  Library,
  Lock,
  Sparkles,
  Trophy,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getDeadlines,
  getPerformance,
  getQuizStats,
  getQuizzesForUser,
  getRecentDocuments,
  getSection,
  getSections,
  getStudentStats,
  getSubjectsForUser,
} from "@/lib/data";
import { PageHeader, SectionHeading } from "@/components/page-header";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";
import { SubjectCard } from "@/components/subjects/subject-card";
import { PerformanceCard } from "@/components/dashboard/performance-card";
import { CategoryIcon } from "@/components/ui/category";
import { RoleBadge } from "@/components/ui/badges";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, deadlineCountdown, formatBytes, formatNumber, relativeTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tint,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof Library;
  tint: string;
}) {
  return (
    <div className="card px-4 py-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-zinc-500">
          {label}
        </p>
        <span className={cn("flex h-6 w-6 items-center justify-center rounded-md", tint)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.03em] text-zinc-900 tabular-nums dark:text-white">
        {value}
      </p>
      <p className="mt-1.5 truncate text-[10.5px] text-zinc-400 dark:text-zinc-500">{hint}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  const section = getSection(user.sectionId);
  const stats = getStudentStats(user);
  const subjects = getSubjectsForUser(user);
  const deadlines = getDeadlines(user.sectionId, { limit: 3 });
  const recent = getRecentDocuments(user, 5);
  const sections = getSections();
  const performance = getPerformance(user);
  const quizzes = getQuizzesForUser(user).slice(0, 3);
  const quizStats = getQuizStats(user);

  const firstName = user.name.split(" ")[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const sectionCodes = new Map(sections.map((item) => [item.id, item.code]));
  const sectionCode = section?.code;

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Dashboard" }]} />

      <PageHeader
        eyebrow={
          <>
            <span>{today}</span>
            {sectionCode ? (
              <>
                <span className="h-2.5 w-px bg-zinc-200 dark:bg-zinc-700" />
                <span className="text-slate-500 dark:text-zinc-400">{sectionCode}</span>
              </>
            ) : null}
          </>
        }
        title={
          <>
            {greeting}, {firstName}.
          </>
        }
        description={
          user.role === "admin"
            ? "A quiet overview of every section, document and deadline across the institution."
            : `Everything for ${section?.name ?? "your class"} — notes, assignments and question banks in one place.`
        }
        actions={
          <>
            <Link href="/subjects" className="btn btn-primary btn-sm sm:h-9">
              <Library className="h-3.5 w-3.5" />
              Browse subjects
            </Link>
            <Link href="/quizzes" className="btn btn-secondary btn-sm hidden sm:h-9 sm:inline-flex">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Quizzes
            </Link>
          </>
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Subjects"
          value={stats.subjects}
          hint={sectionCode ?? "All sections"}
          icon={Library}
          tint="bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
        />
        <StatCard
          label="Documents"
          value={stats.documents}
          hint="across three folders"
          icon={FileText}
          tint="bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
        />
        <StatCard
          label="Class downloads"
          value={formatNumber(stats.downloads)}
          hint={`${formatNumber(stats.views)} total views`}
          icon={Download}
          tint="bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
        />
        <StatCard
          label="Due this week"
          value={stats.deadlineCount}
          hint="mandatory deadlines"
          icon={CalendarClock}
          tint="bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <PerformanceCard performance={performance} />

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                <Trophy className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">Quiz checkpoints</h2>
                <p className="text-[10.5px] text-slate-400 dark:text-zinc-500">
                  {quizStats.open} open · {user.role === "student" ? `${quizStats.completed} completed` : `${quizStats.attempts} section attempts`}
                </p>
              </div>
            </div>
            <Link
              href="/quizzes"
              className="flex items-center gap-0.5 text-[10.5px] font-medium text-slate-500 transition hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              All
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>

          {quizzes.length ? (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {quizzes.map((quiz) => {
                const due = new Date(quiz.dueAt);
                const closed = due.getTime() < Date.now();
                const percent = quiz.myAttempt && quiz.myAttempt.total
                  ? Math.round((quiz.myAttempt.score / quiz.myAttempt.total) * 100)
                  : null;
                return (
                  <Link
                    key={quiz.id}
                    href="/quizzes"
                    className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50 dark:hover:bg-zinc-900/50"
                  >
                    <span className="flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded border border-slate-200 dark:border-zinc-700">
                      <span className="text-[7.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                        {due.toLocaleDateString("en-US", { month: "short" })}
                      </span>
                      <span className="text-[11.5px] font-semibold leading-none text-slate-700 tabular-nums dark:text-zinc-200">
                        {due.getDate()}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium text-slate-800 dark:text-zinc-200">
                        {quiz.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-slate-400 dark:text-zinc-500">
                        {quiz.subjectCode} · {quiz.questions.length} questions · {quiz.timeLimitMinutes} min
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-medium ring-1 ring-inset",
                        percent !== null
                          ? "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
                          : closed
                            ? "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
                            : "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20",
                      )}
                    >
                      {percent !== null ? `${percent}%` : closed ? "Closed" : "Open"}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardCheck}
              title="No quizzes yet"
              description="Graded checkpoints will appear here when faculty publish them."
              className="py-10"
            />
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* Up next -------------------------------------------------- */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-4 pb-1 pt-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400">
                <CalendarClock className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">Up next</h2>
                <p className="text-[10.5px] text-zinc-400 dark:text-zinc-500">Closed by faculty & CRs</p>
              </div>
            </div>
            <span className="chip bg-zinc-100 text-zinc-500 ring-zinc-200/60 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700">
              <Lock className="h-2.5 w-2.5" />
              Mandatory
            </span>
          </div>

          {deadlines.length ? (
            <div className="px-1.5 pb-2 pt-1">
              {deadlines.map((deadline) => {
                const countdown = deadlineCountdown(deadline.dueAt);
                const due = new Date(deadline.dueAt);
                const content = (
                  <>
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900">
                      <span className="text-[8px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                        {due.toLocaleDateString("en-US", { month: "short" })}
                      </span>
                      <span className="text-[13px] font-semibold leading-none text-zinc-800 tabular-nums dark:text-zinc-200">
                        {due.getDate()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-zinc-800 dark:text-zinc-200">
                        {deadline.title}
                      </p>
                      <p className="mt-0.5 truncate text-[10.5px] text-zinc-400 dark:text-zinc-500">
                        {deadline.subjectCode ? `${deadline.subjectCode} · ` : ""}
                        {deadline.creatorName}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "chip shrink-0",
                        countdown.overdue
                          ? "bg-zinc-100 text-zinc-500 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
                          : countdown.urgent
                            ? "bg-rose-50 text-rose-600 ring-rose-200/70 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20"
                            : "bg-zinc-50 text-zinc-500 ring-zinc-200/70 dark:bg-zinc-800/50 dark:text-zinc-400 dark:ring-zinc-700/60",
                      )}
                    >
                      {countdown.label}
                    </span>
                  </>
                );

                return deadline.subjectId ? (
                  <Link
                    key={deadline.id}
                    href={`/subjects/${deadline.subjectId}`}
                    className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    {content}
                  </Link>
                ) : (
                  <div key={deadline.id} className="flex items-center gap-3 px-2.5 py-2.5">
                    {content}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Sparkles}
              title="All caught up"
              description="No mandatory deadlines in the next few days."
              className="py-10"
            />
          )}
        </section>

        {/* Recent --------------------------------------------------- */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-4 pb-1 pt-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                <FileText className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">Recently added</h2>
                <p className="text-[10.5px] text-zinc-400 dark:text-zinc-500">Fresh in your folders</p>
              </div>
            </div>
            <Link
              href="/subjects"
              className="flex items-center gap-0.5 text-[10.5px] font-medium text-slate-500 transition hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Browse all
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="px-1.5 pb-2 pt-1">
            {recent.map((doc) => (
              <Link
                key={doc.id}
                href={`/viewer/${doc.id}`}
                className="group flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
              >
                <CategoryIcon category={doc.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-zinc-800 dark:text-zinc-200">
                    {doc.title}
                  </p>
                  <p className="mt-0.5 truncate text-[10.5px] text-zinc-400 dark:text-zinc-500">
                    {doc.subjectCode} · {formatBytes(doc.size)} · {relativeTime(doc.createdAt)}
                  </p>
                </div>
                <RoleBadge role={doc.uploaderRole} className="hidden sm:inline-flex" />
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-300 transition group-hover:text-zinc-500 dark:text-zinc-600" />
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Subject folders ------------------------------------------ */}
      <section className="mt-8">
        <SectionHeading
          title="Subject folders"
          description={
            subjects.length
              ? `${subjects.length} subjects · ${stats.documents} documents ready to download`
              : "Nothing has been published yet"
          }
          icon={<BookOpen className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />}
          action={
            <Link
              href="/subjects"
              className="flex items-center gap-1 text-[11.5px] font-medium text-slate-500 transition hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />

        {subjects.length ? (
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {subjects.slice(0, 6).map((subject) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                sectionCode={user.role === "admin" ? sectionCodes.get(subject.sectionId) : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="card">
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              description="Your faculty or administrator will publish subjects for this section soon."
            />
          </div>
        )}
      </section>
    </div>
  );
}
