"use client";

import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { LeaderboardRow, QuizView } from "@/lib/data";
import type { User } from "@/lib/types";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { QuizDialog } from "@/components/quizzes/quiz-dialog";
import { QuizRunner } from "@/components/quizzes/quiz-runner";
import { cn, formatDateTime } from "@/lib/utils";

type Viewer = Pick<User, "id" | "name" | "role" | "sectionId">;

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  sectionId: string;
}

type Filter = "open" | "closed" | "all";

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}m ${String(rest).padStart(2, "0")}s`;
}

export function QuizBoard({
  viewer,
  quizzes,
  subjects,
  leaderboards,
  now,
}: {
  viewer: Viewer;
  quizzes: QuizView[];
  subjects: SubjectOption[];
  leaderboards: Record<string, LeaderboardRow[]>;
  now: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const canManage = viewer.role === "admin" || viewer.role === "teacher";
  const [filter, setFilter] = useState<Filter>(canManage ? "all" : "open");
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<QuizView | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuizView | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      open: quizzes.filter((quiz) => new Date(quiz.dueAt).getTime() >= now).length,
      closed: quizzes.filter((quiz) => new Date(quiz.dueAt).getTime() < now).length,
      all: quizzes.length,
    }),
    [quizzes, now],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return quizzes
      .filter((quiz) => {
        const due = new Date(quiz.dueAt).getTime();
        if (filter === "open") return due >= now;
        if (filter === "closed") return due < now;
        return true;
      })
      .filter((quiz) =>
        needle
          ? `${quiz.title} ${quiz.subjectCode} ${quiz.subjectName}`.toLowerCase().includes(needle)
          : true,
      );
  }, [quizzes, filter, query, now]);

  async function removeQuiz() {
    if (!deleteTarget) return;
    const response = await fetch(`/api/quizzes?id=${deleteTarget.id}`, { method: "DELETE" });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      toast({ title: "Could not remove quiz", description: data.error ?? "Try again.", tone: "error" });
      return;
    }
    toast({ title: "Quiz removed", description: deleteTarget.title, tone: "success" });
    router.refresh();
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex border border-slate-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
          {(["open", "closed", "all"] as Filter[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[11.5px] font-medium capitalize transition-colors",
                filter === value
                  ? "bg-slate-900 text-white dark:bg-white dark:text-zinc-900"
                  : "text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white",
              )}
            >
              {value}
              <span
                className={cn(
                  "tabular-nums",
                  filter === value ? "text-white/60 dark:text-zinc-900/60" : "text-slate-400 dark:text-zinc-500",
                )}
              >
                {counts[value]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-1 items-center justify-end gap-2">
          <div className="relative w-full max-w-[220px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              className="input h-8 pl-8 text-[12px]"
              placeholder="Search quizzes"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {canManage ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create quiz
            </button>
          ) : null}
        </div>
      </div>

      {visible.length ? (
        <div className="space-y-3">
          {visible.map((quiz) => {
            const due = new Date(quiz.dueAt);
            const closed = due.getTime() < now;
            const locked = due.getTime() > now;
            const board = leaderboards[quiz.id] ?? [];
            const open = expanded === quiz.id;
            const attempt = quiz.myAttempt;
            const percent = attempt && attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;

            return (
              <article key={quiz.id} className="card overflow-hidden">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                        {quiz.subjectCode}
                      </span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset",
                          !quiz.published
                            ? "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
                            : closed
                              ? "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
                              : "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20",
                        )}
                      >
                        {!quiz.published ? "Draft" : closed ? "Closed" : "Open"}
                      </span>
                      {attempt ? (
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          {attempt.score}/{attempt.total}
                        </span>
                      ) : null}
                    </div>

                    <h3 className="mt-2 text-[14px] font-semibold leading-snug text-slate-900 dark:text-zinc-100">
                      {quiz.title}
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      {quiz.subjectName} · {quiz.questions.length} questions · {quiz.timeLimitMinutes} min · Closes{" "}
                      {formatDateTime(due)}
                    </p>
                    {quiz.description ? (
                      <p className="mt-1.5 line-clamp-2 max-w-2xl text-[11.5px] leading-relaxed text-slate-400 dark:text-zinc-500">
                        {quiz.description}
                      </p>
                    ) : null}

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-slate-400 dark:text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {quiz.attemptCount} attempt{quiz.attemptCount === 1 ? "" : "s"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BarChart3 className="h-3 w-3" />
                        {quiz.attemptCount ? `${quiz.averagePercent}% average` : "No scores yet"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Closure {formatDateTime(due)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    {viewer.role === "student" ? (
                      attempt ? (
                        <span className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-200 px-2.5 text-[11.5px] font-medium text-slate-600 dark:border-zinc-700 dark:text-zinc-300">
                          <Trophy className="h-3.5 w-3.5" />
                          {percent}%
                        </span>
                      ) : closed ? (
                        <span className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-200 px-2.5 text-[11.5px] text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
                          <Lock className="h-3.5 w-3.5" />
                          Closed
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setActiveQuiz(quiz)}
                        >
                          Start quiz
                        </button>
                      )
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : quiz.id)}
                      className="inline-flex h-8 items-center gap-1 rounded border border-slate-200 px-2.5 text-[11.5px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      Leaderboard
                      <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} />
                    </button>

                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(quiz)}
                        className="icon-btn h-8 w-8 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        aria-label={`Remove ${quiz.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>

                {open ? (
                  <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/40">
                    {locked && viewer.role === "student" ? (
                      <div className="flex items-center gap-2.5 text-[11.5px] text-slate-500 dark:text-zinc-400">
                        <Lock className="h-3.5 w-3.5" />
                        The leaderboard unlocks after the deadline on {formatDateTime(due)}.
                      </div>
                    ) : board.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[420px] text-left">
                          <thead>
                            <tr className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-zinc-500">
                              <th className="pb-2 pr-3 font-semibold">Rank</th>
                              <th className="pb-2 pr-3 font-semibold">Student</th>
                              <th className="pb-2 pr-3 font-semibold">Score</th>
                              <th className="pb-2 pr-3 font-semibold">Time</th>
                              <th className="pb-2 font-semibold">Submitted</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                            {board.slice(0, 8).map((row) => (
                              <tr key={`${row.userId}-${row.submittedAt}`} className="text-[11.5px]">
                                <td className="py-1.5 pr-3 tabular-nums text-slate-500 dark:text-zinc-400">
                                  {String(row.rank).padStart(2, "0")}
                                </td>
                                <td className="py-1.5 pr-3 font-medium text-slate-800 dark:text-zinc-200">
                                  {row.userName}
                                  {row.userId === viewer.id ? (
                                    <span className="ml-1.5 text-[9.5px] uppercase tracking-wider text-slate-400">
                                      you
                                    </span>
                                  ) : null}
                                </td>
                                <td className="py-1.5 pr-3 tabular-nums text-slate-600 dark:text-zinc-300">
                                  {row.score}/{row.total} · {row.percent}%
                                </td>
                                <td className="py-1.5 pr-3 tabular-nums text-slate-500 dark:text-zinc-400">
                                  {formatDuration(row.timeTakenSeconds)}
                                </td>
                                <td className="py-1.5 text-slate-400 dark:text-zinc-500">
                                  {formatDateTime(row.submittedAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-[11.5px] text-slate-400 dark:text-zinc-500">
                        No attempts have been recorded yet.
                      </p>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={Trophy}
            title={quizzes.length ? "Nothing in this view" : "No quizzes published"}
            description={
              canManage
                ? "Create a quiz with four-option questions, a time limit and a closing deadline."
                : "Your faculty will publish graded quizzes for this section here."
            }
          />
        </div>
      )}

      <QuizDialog open={createOpen} onClose={() => setCreateOpen(false)} subjects={subjects} />
      {activeQuiz ? (
        <QuizRunner quiz={activeQuiz} open onClose={() => setActiveQuiz(null)} />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeQuiz}
        title="Remove this quiz?"
        description="The quiz and every recorded attempt will be deleted. This action is written to the audit log."
        confirmLabel="Remove quiz"
      />
    </>
  );
}

export type { SubjectOption };
