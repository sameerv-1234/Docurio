"use client";

import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { DeadlineDialog } from "@/components/deadlines/deadline-dialog";

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  sectionId: string;
}

interface CalendarPanelProps {
  deadlines: DeadlineView[];
  tasks: Task[];
  subjects: SubjectOption[];
  sections?: Array<{ id: string; name: string; code: string }>;
  viewer: { id: string; name: string; role: Role; sectionId: string | null };
  canPublish?: boolean;
  className?: string;
}

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function CalendarPanel({
  deadlines,
  tasks,
  subjects,
  sections,
  viewer,
  canPublish = false,
  className,
}: CalendarPanelProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [deadlineList, setDeadlineList] = useState(deadlines);
  const [taskList, setTaskList] = useState(tasks);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskTime, setTaskTime] = useState("");
  const [addingTask, setAddingTask] = useState(false);
  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    type: "task" | "deadline";
    id: string;
    title: string;
  } | null>(null);

  useEffect(() => setDeadlineList(deadlines), [deadlines]);
  useEffect(() => setTaskList(tasks), [tasks]);

  const cells = useMemo(() => buildMonthGrid(month), [month]);
  const todayKey = dateKey(new Date());

  const eventMap = useMemo(() => {
    const map = new Map<string, { deadline: boolean; task: boolean }>();
    for (const deadline of deadlineList) {
      const key = dateKey(new Date(deadline.dueAt));
      const entry = map.get(key) ?? { deadline: false, task: false };
      entry.deadline = true;
      map.set(key, entry);
    }
    for (const task of taskList) {
      const entry = map.get(task.date) ?? { deadline: false, task: false };
      entry.task = true;
      map.set(task.date, entry);
    }
    return map;
  }, [deadlineList, taskList]);

  const previewMap = useMemo(() => {
    const map = new Map<string, Array<{ title: string; meta: string; kind: "deadline" | "task" }>>();
    for (const deadline of deadlineList) {
      const key = dateKey(new Date(deadline.dueAt));
      const list = map.get(key) ?? [];
      list.push({
        title: deadline.title,
        meta: `${deadline.subjectCode ?? "General"} · ${timeOf(deadline.dueAt)}`,
        kind: "deadline",
      });
      map.set(key, list);
    }
    for (const task of taskList) {
      const list = map.get(task.date) ?? [];
      list.push({ title: task.title, meta: task.time || "All day", kind: "task" });
      map.set(task.date, list);
    }
    return map;
  }, [deadlineList, taskList]);

  const dayDeadlines = useMemo(
    () =>
      selectedDay
        ? deadlineList
            .filter((deadline) => dateKey(new Date(deadline.dueAt)) === selectedDay)
            .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
        : [],
    [deadlineList, selectedDay],
  );

  const dayTasks = useMemo(
    () => (selectedDay ? taskList.filter((task) => task.date === selectedDay) : []),
    [taskList, selectedDay],
  );

  const upNext = useMemo(
    () =>
      [...deadlineList]
        .filter((deadline) => new Date(deadline.dueAt).getTime() >= Date.now() - 60 * 60 * 1000)
        .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
        .slice(0, 2),
    [deadlineList],
  );

  const canDeleteDeadline = (deadline: DeadlineView) =>
    viewer.role === "admin" ||
    deadline.createdBy === viewer.id ||
    (viewer.role === "teacher" && viewer.sectionId === deadline.sectionId);

  const monthLabel = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const selectedDateLabel = selectedDay
    ? formatDate(parseDateKey(selectedDay), { weekday: "long", month: "long", day: "numeric" })
    : "";

  function shiftMonth(offset: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  async function addTask(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedDay || taskTitle.trim().length < 2) return;
    setAddingTask(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: taskTitle, date: selectedDay, time: taskTime || undefined }),
      });
      const data = (await response.json()) as { task?: Task; error?: string };
      if (!response.ok || !data.task) {
        toast({ title: "Could not add task", description: data.error, tone: "error" });
        return;
      }
      setTaskList((current) => [...current, data.task as Task]);
      setTaskTitle("");
      setTaskTime("");
      toast({ title: "Task added", tone: "success" });
      router.refresh();
    } catch {
      toast({ title: "Network error", description: "Please try again.", tone: "error" });
    } finally {
      setAddingTask(false);
    }
  }

  async function toggleTask(task: Task) {
    setTaskList((current) =>
      current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)),
    );
    try {
      await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, done: !task.done }),
      });
      router.refresh();
    } catch {
      setTaskList((current) =>
        current.map((item) => (item.id === task.id ? { ...item, done: task.done } : item)),
      );
      toast({ title: "Could not update task", tone: "error" });
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const endpoint =
      pendingDelete.type === "task"
        ? `/api/tasks?id=${encodeURIComponent(pendingDelete.id)}`
        : `/api/deadlines?id=${encodeURIComponent(pendingDelete.id)}`;

    const response = await fetch(endpoint, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove item", description: data.error, tone: "error" });
      return;
    }

    if (pendingDelete.type === "task") {
      setTaskList((current) => current.filter((task) => task.id !== pendingDelete.id));
    } else {
      setDeadlineList((current) => current.filter((deadline) => deadline.id !== pendingDelete.id));
    }
    toast({ title: pendingDelete.type === "task" ? "Task removed" : "Deadline removed", tone: "success" });
    setPendingDelete(null);
    router.refresh();
  }

  return (
    <>
      <div className={cn("card", className)}>
        <div className="flex items-center justify-between px-4 pb-1 pt-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
              <CalendarDays className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[12.5px] font-semibold leading-tight text-slate-900 dark:text-zinc-100">
                Calendar
              </p>
              <p className="text-[10.5px] text-slate-400 dark:text-zinc-500">Deadlines & personal tasks</p>
            </div>
          </div>
          <button
            type="button"
            className="rounded px-1.5 py-1 text-[10.5px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            onClick={() => setMonth(startOfMonth(new Date()))}
          >
            Today
          </button>
        </div>

        <div className="px-3 pb-2 pt-2">
          <div className="mb-1.5 flex items-center justify-between px-1">
            <p className="text-[12.5px] font-semibold text-zinc-800 dark:text-zinc-200">{monthLabel}</p>
            <div className="flex items-center gap-0.5">
              <button type="button" className="icon-btn h-7 w-7" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button type="button" className="icon-btn h-7 w-7" onClick={() => shiftMonth(1)} aria-label="Next month">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center">
            {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
              <span
                key={`${label}-${index}`}
                className="py-1 text-[9px] font-semibold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500"
              >
                {label}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-0.5">
            {cells.map((cell, cellIndex) => {
              const events = eventMap.get(cell.key);
              const preview = previewMap.get(cell.key) ?? [];
              const isSelected = selectedDay === cell.key;
              const column = cellIndex % 7;
              const tooltipPosition =
                column < 2 ? "left-0" : column > 4 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDay(cell.key)}
                  className={cn(
                    "group relative mx-auto flex h-[29px] w-[29px] flex-col items-center justify-center rounded text-[11px] font-medium transition-colors",
                    cell.inMonth
                      ? "text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800/80"
                      : "text-slate-300 hover:bg-slate-50 dark:text-zinc-700 dark:hover:bg-zinc-900",
                    cell.today &&
                      !isSelected &&
                      "bg-slate-100 font-semibold text-slate-900 ring-1 ring-inset ring-slate-300 dark:bg-zinc-800 dark:text-white dark:ring-zinc-600",
                    isSelected && "bg-slate-900 text-white dark:bg-white dark:text-zinc-900",
                  )}
                  aria-label={`${formatDate(cell.date, { month: "long", day: "numeric", year: "numeric" })}${
                    events ? " — has items" : ""
                  }`}
                >
                  <span className={cn(cell.today && "font-semibold")}>{cell.date.getDate()}</span>
                  {events ? (
                    <span className="absolute bottom-[3px] flex gap-[2px]">
                      {events.deadline ? (
                        <span
                          className={cn(
                            "h-[3px] w-[3px] rounded-full",
                            isSelected ? "bg-white/90 dark:bg-zinc-900/80" : "bg-rose-500",
                          )}
                        />
                      ) : null}
                      {events.task ? (
                        <span
                          className={cn(
                            "h-[3px] w-[3px] rounded-full",
                            isSelected ? "bg-white/60 dark:bg-zinc-900/50" : "bg-sky-500",
                          )}
                        />
                      ) : null}
                    </span>
                  ) : null}

                  {preview.length ? (
                    <span
                      className={cn(
                        "pointer-events-none absolute top-[calc(100%+6px)] z-30 hidden w-[210px] border border-slate-200 bg-white p-2 text-left shadow-lift group-hover:block group-focus-visible:block dark:border-zinc-700 dark:bg-zinc-900",
                        tooltipPosition,
                      )}
                    >
                      <span className="mb-1 block text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-zinc-500">
                        {formatDate(cell.date, { weekday: "short", month: "short", day: "numeric" })}
                      </span>
                      {preview.slice(0, 3).map((item, index) => (
                        <span key={`${item.title}-${index}`} className="flex items-start gap-1.5 py-0.5">
                          <span
                            className={cn(
                              "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                              item.kind === "deadline" ? "bg-rose-500" : "bg-sky-500",
                            )}
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-[10px] font-medium text-slate-800 dark:text-zinc-200">
                              {item.title}
                            </span>
                            <span className="block truncate text-[9px] text-slate-400 dark:text-zinc-500">
                              {item.meta}
                            </span>
                          </span>
                        </span>
                      ))}
                      {preview.length > 3 ? (
                        <span className="block pt-0.5 text-[9px] text-slate-400 dark:text-zinc-500">
                          +{preview.length - 3} more
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-center gap-4 border-t border-slate-100 pt-2 dark:border-zinc-800/70">
            <span className="flex items-center gap-1.5 text-[9.5px] text-slate-400 dark:text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Deadline
            </span>
            <span className="flex items-center gap-1.5 text-[9.5px] text-slate-400 dark:text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> Task
            </span>
          </div>
        </div>

        <div className="border-t border-zinc-200/80 bg-zinc-50/50 px-4 py-3 dark:border-zinc-800/80 dark:bg-zinc-900/30">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
              Up next
            </p>
            <Flag className="h-3 w-3 text-zinc-300 dark:text-zinc-600" />
          </div>
          {upNext.length ? (
            <div className="space-y-2.5">
              {upNext.map((deadline) => {
                const countdown = deadlineCountdown(deadline.dueAt);
                return (
                  <button
                    key={deadline.id}
                    type="button"
                    onClick={() => setSelectedDay(dateKey(new Date(deadline.dueAt)))}
                    className="flex w-full items-start gap-2 text-left"
                  >
                    <span
                      className={cn(
                        "mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full",
                        countdown.urgent ? "bg-rose-500" : "bg-amber-400",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-zinc-700 dark:text-zinc-300">
                        {deadline.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-zinc-400 dark:text-zinc-500">
                        {deadline.subjectCode ?? "General"} ·{" "}
                        <span className={countdown.urgent ? "font-medium text-rose-500" : ""}>{countdown.label}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">No upcoming deadlines — all caught up.</p>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={selectedDateLabel}
        description={
          selectedDay
            ? `${dayDeadlines.length} class deadline${dayDeadlines.length === 1 ? "" : "s"} · ${dayTasks.length} personal task${
                dayTasks.length === 1 ? "" : "s"
              }`
            : undefined
        }
        size="md"
      >
        <div className="space-y-6">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                <Lock className="h-3 w-3" />
                Class deadlines
              </h3>
              {canPublish && selectedDay ? (
                <button
                  type="button"
                  onClick={() => setDeadlineOpen(true)}
                  className="btn btn-ghost btn-sm h-7 px-2 text-[11.5px] text-slate-600 dark:text-zinc-300"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Add
                </button>
              ) : null}
            </div>

            {dayDeadlines.length ? (
              <div className="space-y-2">
                {dayDeadlines.map((deadline) => {
                  const countdown = deadlineCountdown(deadline.dueAt);
                  return (
                    <div
                      key={deadline.id}
                      className="group rounded-lg border border-zinc-200/90 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400">
                          <Flag className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium leading-snug text-zinc-900 dark:text-zinc-100">
                            {deadline.title}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                            {deadline.subjectName ? `${deadline.subjectName} · ` : ""}
                            {timeOf(deadline.dueAt)}
                          </p>
                          {deadline.description ? (
                            <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                              {deadline.description}
                            </p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="chip bg-rose-50 text-rose-600 ring-rose-200/60 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20">
                              <Lock className="h-2.5 w-2.5" />
                              Mandatory
                            </span>
                            {countdown.urgent ? (
                              <span className="chip bg-amber-50 text-amber-700 ring-amber-200/60 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20">
                                {countdown.label}
                              </span>
                            ) : null}
                            <span className="text-[10.5px] text-zinc-400 dark:text-zinc-500">
                              by {deadline.creatorName}
                            </span>
                          </div>
                        </div>
                        {canDeleteDeadline(deadline) ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({ type: "deadline", id: deadline.id, title: deadline.title })
                            }
                            className="rounded-md p-1 text-zinc-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100 dark:text-zinc-600 dark:hover:bg-rose-500/10"
                            aria-label="Remove deadline"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-center text-[12px] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                No class deadlines on this day.
              </p>
            )}
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                <Check className="h-3 w-3" />
                My tasks
              </h3>
              <span className="text-[10.5px] text-zinc-400 dark:text-zinc-500">Private to you</span>
            </div>

            {dayTasks.length ? (
              <div className="space-y-1">
                {dayTasks.map((task) => (
                  <div
                    key={task.id}
                    className="group flex items-start gap-2.5 rounded-lg px-1.5 py-2 transition hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition",
                        task.done
                          ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                          : "border-slate-300 hover:border-slate-500 dark:border-zinc-600",
                      )}
                      aria-label={task.done ? "Mark task incomplete" : "Mark task complete"}
                    >
                      {task.done ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-[12.5px] leading-snug",
                          task.done
                            ? "text-zinc-400 line-through dark:text-zinc-500"
                            : "text-zinc-700 dark:text-zinc-300",
                        )}
                      >
                        {task.title}
                      </p>
                      {task.notes ? (
                        <p className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">{task.notes}</p>
                      ) : null}
                      {task.time ? (
                        <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-zinc-400 dark:text-zinc-500">
                          <Clock className="h-2.5 w-2.5" />
                          {task.time}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingDelete({ type: "task", id: task.id, title: task.title })}
                      className="rounded-md p-1 text-zinc-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100 dark:text-zinc-600 dark:hover:bg-rose-500/10"
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-center text-[12px] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                Nothing planned yet. Add your first task below.
              </p>
            )}

            <form onSubmit={addTask} className="mt-2.5 flex gap-2">
              <input
                className="input h-9 flex-1 text-[12.5px]"
                placeholder="Add a personal task…"
                value={taskTitle}
                onChange={(event) => setTaskTitle(event.target.value)}
                maxLength={160}
                aria-label="Task title"
              />
              <input
                type="time"
                className="input h-9 w-[104px] px-2 text-[11.5px]"
                value={taskTime}
                onChange={(event) => setTaskTime(event.target.value)}
                aria-label="Task time"
              />
              <button
                type="submit"
                className="btn btn-accent h-9 w-9 shrink-0 px-0"
                disabled={addingTask || !taskTitle.trim()}
                aria-label="Add task"
              >
                {addingTask ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-4 w-4" />}
              </button>
            </form>
          </section>
        </div>
      </Modal>

      <DeadlineDialog
        open={deadlineOpen}
        onClose={() => setDeadlineOpen(false)}
        subjects={subjects}
        sections={sections}
        defaultDate={selectedDay ?? undefined}
        defaultSectionId={viewer.sectionId}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title={pendingDelete?.type === "task" ? "Delete this task?" : "Remove this deadline?"}
        description={
          pendingDelete?.type === "task"
            ? `“${pendingDelete?.title}” will be removed from your private calendar.`
            : `“${pendingDelete?.title}” will disappear for every student in the section.`
        }
        confirmLabel={pendingDelete?.type === "task" ? "Delete task" : "Remove deadline"}
      />
    </>
  );
}
