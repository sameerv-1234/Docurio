import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CheckCircle2, ClipboardCheck, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getLeaderboard,
  getQuizStats,
  getQuizzesForUser,
  getSubjectsForUser,
} from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";
import { QuizBoard } from "@/components/quizzes/quiz-board";

export const metadata: Metadata = { title: "Quizzes" };

export const dynamic = "force-dynamic";

export default async function QuizzesPage() {
  const user = await requireUser();
  const quizzes = getQuizzesForUser(user);
  const stats = getQuizStats(user);
  const subjects = getSubjectsForUser(user).map(({ id, name, code, sectionId }) => ({
    id,
    name,
    code,
    sectionId,
  }));

  const now = Date.now();
  const leaderboards = Object.fromEntries(
    quizzes.map((quiz) => [
      quiz.id,
      user.role === "student" && new Date(quiz.dueAt).getTime() > now ? [] : getLeaderboard(quiz.id),
    ]),
  );

  const cards =
    user.role === "student"
      ? [
          { label: "Open now", value: stats.open, hint: "attempt before the deadline" },
          { label: "Completed", value: stats.completed, hint: `of ${stats.total} published quizzes` },
          { label: "Your average", value: `${stats.average}%`, hint: "across scored attempts" },
        ]
      : [
          { label: "Open now", value: stats.open, hint: `of ${stats.total} published` },
          { label: "Section attempts", value: stats.attempts, hint: "graded submissions" },
          { label: "Section average", value: `${stats.sectionAverage}%`, hint: "across all quizzes" },
        ];

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Quizzes" }]} />

      <PageHeader
        eyebrow={
          <>
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Graded checkpoints</span>
          </>
        }
        title="Quizzes"
        description="Manual four-option questions, a fixed time limit and automatic scoring. Leaderboards stay locked until each quiz closes."
        actions={
          <Link href="/calendar" className="btn btn-secondary btn-sm sm:h-9">
            <CalendarDays className="h-3.5 w-3.5" />
            Academic calendar
          </Link>
        }
      />

      <div className="mt-5 grid grid-cols-3 gap-3">
        {cards.map((card) => (
          <div key={card.label} className="card px-4 py-3">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
              {card.label}
            </p>
            <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.03em] text-slate-900 tabular-nums dark:text-white">
              {card.value}
            </p>
            <p className="mt-1 truncate text-[10px] text-slate-400 dark:text-zinc-500">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-slate-400 dark:text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3" />
          One attempt per student
        </span>
        <span className="inline-flex items-center gap-1">
          <Trophy className="h-3 w-3" />
          Ranked by score, then time taken
        </span>
      </div>

      <div className="mt-6">
        <QuizBoard
          viewer={user}
          quizzes={quizzes}
          subjects={subjects}
          leaderboards={leaderboards}
          now={now}
        />
      </div>
    </div>
  );
}
