"use client";

import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Flag,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { DeadlineView } from "@/lib/data";
import type { Role, Task } from "@/lib/types";
import {
  buildMonthGrid,
  cn,
  dateKey,
  deadlineCountdown,
  formatDate,
  parseDateKey,
  startOfMonth,
} from "@/lib/utils";
import { DeadlineDialog } from "@/components/deadlines/deadline-dialog";

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  sectionId: string;
}

interface QuizOption {
  id: string;
  title: string;
  subjectCode: string;
  dueAt: string;
}

interface CalendarEvent {
  key: string;
  kind: "deadline" | "quiz" | "task";
  title: string;
  subjectCode?: string;
  time: string;
  detail?: string;
  href?: string;
  done?: boolean;
}

export function CalendarBoard({
  deadlines,
  quizzes,
  tasks,
  subjects,
  sections,
  viewer,
  canPublish,
}: {
  deadlines: DeadlineView[];
  quizzes: QuizOption[];
  tasks: Task[];
  subjects: SubjectOption[];
  sections?: Array<{ id: string; name: string; code: string }>;
  viewer: { id: string; name: string; role: Role; sectionId: string | null };
  canPublish: boolean;
}) {
  const router = useRouter();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => dateKey(new Date()));
  const [deadlineOpen, setDeadlineOpen] = useState(false);

  const cells = useMemo(() => buildMonthGrid(month), [month]);
  const monthLabel = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const eventMap = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const push = (key: string, event: CalendarEvent) => {
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    };

    for (const deadline of deadlines) {
      const due = new Date(deadline.dueAt);
      push(dateKey(due), {
        key: `deadline-${deadline.id}`,
        kind: "deadline",
        title: deadline.title,
        subjectCode: deadline.subjectCode,
        time: due.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
        detail: deadline.description,
        href: deadline.subjectId ? `/subjects/${deadline.subjectId}` : undefined,
      });
    }

    for (const quiz of quizzes) {
      const due = new Date(quiz.dueAt);
      push(dateKey(due), {
        key: `quiz-${quiz.id}`,
        kind: "quiz",
        title: quiz.title,
        subjectCode: quiz.subjectCode,
        time: due.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
        detail: "Graded quiz closes",
        href: "/quizzes",
      });
    }

    for (const task of tasks) {
      push(task.date, {
        key: `task-${task.id}`,
        kind: "task",
        title: task.title,
        time: task.time ?? "All day",
        detail: task.notes,
        done: task.done,
      });
    }

    for (const list of map.values()) {
      list.sort((a, b) => a.time.localeCompare(b.time));
    }
    return map;
  }, [deadlines, quizzes, tasks]);

  const dayEvents = eventMap.get(selectedDay) ?? [];
  const selectedLabel = formatDate(parseDateKey(selectedDay), {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  function shiftMonth(offset: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  return (
    <>
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-slate-900 dark:text-zinc-100">{monthLabel}</p>
              <p className="text-[10.5px] text-slate-400 dark:text-zinc-500">
                Assignment deadlines, quiz closures and personal tasks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMonth(startOfMonth(new Date()))}>
              Today
            </button>
            <button type="button" className="icon-btn h-8 w-8 border border-slate-200 dark:border-zinc-800" onClick={() => shiftMonth(-1)} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" className="icon-btn h-8 w-8 border border-slate-200 dark:border-zinc-800" onClick={() => shiftMonth(1)} aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </button>
            {canPublish ? (
              <button type="button" className="btn btn-primary btn-sm ml-1" onClick={() => setDeadlineOpen(true)}>
                <CalendarPlus className="h-3.5 w-3.5" />
                Add deadline
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-zinc-800">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
            <div
              key={label}
              className="px-2 py-2 text-center text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500"
            >
              <span className="hidden sm:inline">{label}</span>
              <span className="sm:hidden">{label.slice(0, 1)}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell, index) => {
            const events = eventMap.get(cell.key) ?? [];
            const isSelected = selectedDay === cell.key;
            const column = index % 7;
            const tooltipPosition =
              column < 2 ? "left-0" : column > 4 ? "right-0" : "left-1/2 -translate-x-1/2";

            return (
              <div
                key={cell.key}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedDay(cell.key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedDay(cell.key);
                  }
                }}
                className={cn(
                  "group relative min-h-[74px] cursor-pointer border-b border-r border-slate-200 p-1.5 outline-none transition-colors last:border-r-0 sm:min-h-[104px] dark:border-zinc-800",
                  !cell.inMonth && "bg-slate-50/60 dark:bg-zinc-900/30",
                  isSelected
                    ? "bg-slate-100 ring-1 ring-inset ring-slate-300 dark:bg-zinc-900 dark:ring-zinc-700"
                    : "bg-white hover:bg-slate-50 dark:bg-zinc-950 dark:hover:bg-zinc-900/60",
                )}
                aria-label={`${formatDate(cell.date, { month: "long", day: "numeric", year: "numeric" })}${
                  events.length ? ` — ${events.length} items` : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "flex h-5 min-w-5 items-center justify-center rounded px-1 text-[11px] tabular-nums",
                      cell.today
                        ? "bg-slate-900 font-semibold text-white dark:bg-white dark:text-zinc-900"
                        : cell.inMonth
                          ? "text-slate-700 dark:text-zinc-300"
                          : "text-slate-400 dark:text-zinc-600",
                    )}
                  >
                    {cell.date.getDate()}
                  </span>
                  {events.length > 0 ? (
                    <span className="text-[9px] tabular-nums text-slate-400 dark:text-zinc-500">
                      {events.length}
                    </span>
                  ) : null}
                </div>

                <div className="mt-1 space-y-0.5">
                  {events.slice(0, 2).map((event) => (
                    <div
                      key={event.key}
                      className={cn(
                        "flex items-center gap-1 truncate rounded px-1 py-0.5 text-[9.5px] font-medium",
                        event.kind === "deadline"
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                          : event.kind === "quiz"
                            ? "bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300"
                            : "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300",
                        event.done && "line-through opacity-60",
                      )}
                    >
                      <span className="h-1 w-1 shrink-0 rounded-full bg-current" />
                      <span className="truncate">{event.title}</span>
                    </div>
                  ))}
                  {events.length > 2 ? (
                    <p className="px-1 text-[9px] font-medium text-slate-400 dark:text-zinc-500">
                      +{events.length - 2} more
                    </p>
                  ) : null}
                </div>

                {events.length ? (
                  <div
                    className={cn(
                      "pointer-events-none absolute top-[calc(100%+6px)] z-30 hidden w-[232px] border border-slate-200 bg-white p-2.5 text-left shadow-lift group-hover:block group-focus-visible:block dark:border-zinc-700 dark:bg-zinc-900",
                      tooltipPosition,
                    )}
                  >
                    <p className="mb-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
                      {formatDate(cell.date, { weekday: "short", month: "short", day: "numeric" })}
                    </p>
                    <div className="space-y-1.5">
                      {events.slice(0, 4).map((event) => (
                        <div key={event.key} className="flex items-start gap-1.5">
                          <span
                            className={cn(
                              "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                              event.kind === "deadline"
                                ? "bg-rose-500"
                                : event.kind === "quiz"
                                  ? "bg-slate-500 dark:bg-zinc-400"
                                  : "bg-sky-500",
                            )}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[10.5px] font-medium text-slate-800 dark:text-zinc-200">
                              {event.title}
                            </p>
                            <p className="truncate text-[9.5px] text-slate-400 dark:text-zinc-500">
                              {event.kind === "deadline"
                                ? "Deadline"
                                : event.kind === "quiz"
                                  ? "Quiz closes"
                                  : "Task"}
                              {event.subjectCode ? ` · ${event.subjectCode}` : ""} · {event.time}
                            </p>
                          </div>
                        </div>
                      ))}
                      {events.length > 4 ? (
                        <p className="text-[9px] text-slate-400 dark:text-zinc-500">+{events.length - 4} more</p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 text-[10px] text-slate-400 dark:text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Assignment deadline
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-500 dark:bg-zinc-400" /> Quiz closes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> Personal task
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="card p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
                Selected day
              </p>
              <h2 className="mt-1 text-[15px] font-semibold text-slate-900 dark:text-zinc-100">{selectedLabel}</h2>
            </div>
            <span className="rounded border border-slate-200 px-2 py-1 text-[10.5px] text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
              {dayEvents.length} item{dayEvents.length === 1 ? "" : "s"}
            </span>
          </div>

          {dayEvents.length ? (
            <div className="mt-4 space-y-2">
              {dayEvents.map((event) => {
                const countdown =
                  event.kind === "task"
                    ? null
                    : deadlineCountdown(
                        event.kind === "deadline"
                          ? (deadlines.find((deadline) => `deadline-${deadline.id}` === event.key)?.dueAt ?? new Date().toISOString())
                          : (quizzes.find((quiz) => `quiz-${quiz.id}` === event.key)?.dueAt ?? new Date().toISOString()),
                      );

                const content = (
                  <>
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded border",
                        event.kind === "deadline"
                          ? "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
                          : event.kind === "quiz"
                            ? "border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                            : "border-sky-200 bg-sky-50 text-sky-600 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-400",
                      )}
                    >
                      {event.kind === "deadline" ? (
                        <Flag className="h-3.5 w-3.5" />
                      ) : event.kind === "quiz" ? (
                        <Trophy className="h-3.5 w-3.5" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[12.5px] font-medium text-slate-800 dark:text-zinc-200">
                          {event.title}
                        </span>
                        {event.subjectCode ? (
                          <span className="rounded border border-slate-200 px-1 py-0.5 text-[9px] uppercase tracking-[0.06em] text-slate-400 dark:border-zinc-700 dark:text-zinc-500">
                            {event.subjectCode}
                          </span>
                        ) : null}
                        {countdown ? (
                          <span
                            className={cn(
                              "text-[10px]",
                              countdown.urgent
                                ? "font-medium text-rose-600 dark:text-rose-400"
                                : "text-slate-400 dark:text-zinc-500",
                            )}
                          >
                            {countdown.label}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-400 dark:text-zinc-500">
                        <Clock className="h-2.5 w-2.5" />
                        {event.time}
                        {event.detail ? ` · ${event.detail}` : ""}
                      </span>
                    </span>
                    {event.href ? <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-zinc-600" /> : null}
                  </>
                );

                return event.href ? (
                  <Link
                    key={event.key}
                    href={event.href}
                    className="flex items-start gap-3 border border-slate-200 p-2.5 transition hover:bg-slate-50 dark:border-zinc-800 dark:hover:bg-zinc-900/60"
                  >
                    {content}
                  </Link>
                ) : (
                  <div
                    key={event.key}
                    className="flex items-start gap-3 border border-slate-200 p-2.5 dark:border-zinc-800"
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 border border-dashed border-slate-200 px-4 py-10 text-center dark:border-zinc-800">
              <CalendarDays className="mx-auto h-5 w-5 text-slate-300 dark:text-zinc-600" />
              <p className="mt-2 text-[12px] font-medium text-slate-600 dark:text-zinc-300">No items on this day</p>
              <p className="mt-0.5 text-[10.5px] text-slate-400 dark:text-zinc-500">
                Pick another date or publish a deadline.
              </p>
            </div>
          )}
        </section>

        <aside className="card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
            This month
          </p>
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-zinc-800">
              <span className="flex items-center gap-2 text-[11.5px] text-slate-500 dark:text-zinc-400">
                <FileText className="h-3.5 w-3.5" />
                Deadlines
              </span>
              <span className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">
                {
                  deadlines.filter((deadline) => {
                    const due = new Date(deadline.dueAt);
                    return due.getFullYear() === month.getFullYear() && due.getMonth() === month.getMonth();
                  }).length
                }
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-zinc-800">
              <span className="flex items-center gap-2 text-[11.5px] text-slate-500 dark:text-zinc-400">
                <Trophy className="h-3.5 w-3.5" />
                Quiz closures
              </span>
              <span className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">
                {
                  quizzes.filter((quiz) => {
                    const due = new Date(quiz.dueAt);
                    return due.getFullYear() === month.getFullYear() && due.getMonth() === month.getMonth();
                  }).length
                }
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[11.5px] text-slate-500 dark:text-zinc-400">
                <Check className="h-3.5 w-3.5" />
                Personal tasks
              </span>
              <span className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">
                {
                  tasks.filter((task) => {
                    const date = parseDateKey(task.date);
                    return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
                  }).length
                }
              </span>
            </div>
          </div>

          <p className="mt-4 border-t border-slate-100 pt-3 text-[10.5px] leading-relaxed text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
            Hover any date for a preview. Everything here is scoped to{" "}
            {viewer.sectionId ? "your section" : "the institution"} and written to the audit trail when published.
          </p>
        </aside>
      </div>

      <DeadlineDialog
        open={deadlineOpen}
        onClose={() => setDeadlineOpen(false)}
        subjects={subjects}
        sections={sections}
        defaultDate={selectedDay}
        defaultSectionId={viewer.sectionId}
        onCreated={() => router.refresh()}
      />
    </>
  );
}
