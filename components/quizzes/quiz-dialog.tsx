"use client";

import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  sectionId: string;
}

interface DraftQuestion {
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
}

function emptyQuestion(): DraftQuestion {
  return { prompt: "", options: ["", "", "", ""], correctIndex: 0 };
}

function localDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultDue(): string {
  const date = new Date(Date.now() + 7 * 86_400_000);
  date.setHours(23, 59, 0, 0);
  return localDateTime(date);
}

export function QuizDialog({
  open,
  onClose,
  subjects,
}: {
  open: boolean;
  onClose: () => void;
  subjects: SubjectOption[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [timeLimit, setTimeLimit] = useState("10");
  const [dueAt, setDueAt] = useState(defaultDue());
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setSubjectId(subjects[0]?.id ?? "");
    setDescription("");
    setTimeLimit("10");
    setDueAt(defaultDue());
    setQuestions([emptyQuestion()]);
    setError(null);
    setLoading(false);
  }, [open, subjects]);

  function updateQuestion(index: number, patch: Partial<DraftQuestion>) {
    setQuestions((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }

  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    setQuestions((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== questionIndex) return item;
        const options = [...item.options] as DraftQuestion["options"];
        options[optionIndex] = value;
        return { ...item, options };
      }),
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!subjectId) {
      setError("Choose a subject for this quiz.");
      return;
    }
    if (questions.some((question) => question.prompt.trim().length < 3)) {
      setError("Every question needs a prompt.");
      return;
    }
    if (questions.some((question) => question.options.some((option) => !option.trim()))) {
      setError("Fill all four options for every question.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          subjectId,
          description,
          timeLimitMinutes: Number(timeLimit),
          dueAt: new Date(dueAt).toISOString(),
          questions: questions.map((question) => ({
            prompt: question.prompt,
            options: question.options,
            correctIndex: question.correctIndex,
          })),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not publish the quiz.");
        return;
      }
      toast({
        title: "Quiz published",
        description: "Students in the section can now see it.",
        tone: "success",
      });
      onClose();
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Create a quiz"
      description="Manual questions, four options each, automatic scoring. The leaderboard unlocks after the deadline."
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" form="quiz-form" className="btn btn-primary btn-sm" disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Publish quiz
          </button>
        </>
      }
    >
      <form id="quiz-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="quiz-title">
              Quiz title
            </label>
            <input
              id="quiz-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Graph traversal checkpoint"
              maxLength={140}
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="quiz-subject">
              Subject
            </label>
            <select
              id="quiz-subject"
              className="input"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
            >
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} · {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="quiz-limit">
              Time limit (minutes)
            </label>
            <input
              id="quiz-limit"
              type="number"
              min={1}
              max={180}
              className="input"
              value={timeLimit}
              onChange={(event) => setTimeLimit(event.target.value)}
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="quiz-due">
              Closes at
            </label>
            <input
              id="quiz-due"
              type="datetime-local"
              className="input"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="quiz-description">
              Instructions <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="quiz-description"
              className="textarea min-h-[70px]"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Scope, allowed material, attempt policy…"
              maxLength={600}
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                Questions ({questions.length})
              </p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                Four options per question. Select the correct answer.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setQuestions((current) => [...current, emptyQuestion()])}
            >
              <Plus className="h-3.5 w-3.5" />
              Add question
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {questions.map((question, questionIndex) => (
              <div key={questionIndex} className="border border-slate-200 p-3.5 dark:border-zinc-800">
                <div className="flex items-start gap-2">
                  <span className="mt-2.5 text-[11px] font-semibold tabular-nums text-slate-400 dark:text-zinc-500">
                    {String(questionIndex + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1 space-y-3">
                    <textarea
                      className="textarea min-h-[56px]"
                      value={question.prompt}
                      onChange={(event) => updateQuestion(questionIndex, { prompt: event.target.value })}
                      placeholder="Question prompt"
                      maxLength={500}
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      {question.options.map((option, optionIndex) => (
                        <label
                          key={optionIndex}
                          className={cn(
                            "flex items-center gap-2 border px-2.5 py-1.5",
                            question.correctIndex === optionIndex
                              ? "border-slate-900 bg-slate-50 dark:border-zinc-300 dark:bg-zinc-800"
                              : "border-slate-200 dark:border-zinc-800",
                          )}
                        >
                          <input
                            type="radio"
                            name={`correct-${questionIndex}`}
                            checked={question.correctIndex === optionIndex}
                            onChange={() => updateQuestion(questionIndex, { correctIndex: optionIndex })}
                            className="h-3.5 w-3.5 accent-zinc-900 dark:accent-white"
                            aria-label={`Mark option ${optionIndex + 1} correct`}
                          />
                          <input
                            className="w-full bg-transparent text-[12.5px] text-slate-700 outline-none placeholder:text-slate-400 dark:text-zinc-200 dark:placeholder:text-zinc-500"
                            value={option}
                            onChange={(event) => updateOption(questionIndex, optionIndex, event.target.value)}
                            placeholder={`Option ${optionIndex + 1}`}
                            maxLength={240}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                  {questions.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== questionIndex))
                      }
                      className="icon-btn h-8 w-8 shrink-0 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                      aria-label={`Remove question ${questionIndex + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        {error ? (
          <p className="border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
