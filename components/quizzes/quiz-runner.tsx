"use client";

import { AlertCircle, CheckCircle2, Clock, Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { QuizView } from "@/lib/data";
import type { QuizAttempt } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatClock(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const rest = Math.max(0, seconds) % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function QuizRunner({
  quiz,
  open,
  onClose,
}: {
  quiz: QuizView;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [answers, setAnswers] = useState<number[]>(() => new Array(quiz.questions.length).fill(-1));
  const [secondsLeft, setSecondsLeft] = useState(quiz.timeLimitMinutes * 60);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizAttempt | null>(null);
  const startedAt = useRef(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setAnswers(new Array(quiz.questions.length).fill(-1));
    setSecondsLeft(quiz.timeLimitMinutes * 60);
    setSubmitting(false);
    setError(null);
    setResult(null);
    startedAt.current = Date.now();
    submittedRef.current = false;
  }, [open, quiz.id, quiz.questions.length, quiz.timeLimitMinutes]);

  useEffect(() => {
    if (!open || result) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, result]);

  useEffect(() => {
    if (!open || result || secondsLeft > 0 || submittedRef.current) return;
    void submit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, open, result]);

  async function submit(auto = false) {
    if (submittedRef.current || submitting) return;
    if (!auto && answers.some((answer) => answer < 0)) {
      setError("Answer every question before submitting.");
      return;
    }
    submittedRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/quizzes/${quiz.id}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers,
          timeTakenSeconds: Math.round((Date.now() - startedAt.current) / 1000),
        }),
      });
      const data = (await response.json()) as { error?: string; attempt?: QuizAttempt; leaderboardLocked?: boolean };
      if (!response.ok || !data.attempt) {
        setError(data.error ?? "Could not submit the attempt.");
        submittedRef.current = false;
        return;
      }
      setResult(data.attempt);
      toast({
        title: auto ? "Time is up — attempt submitted" : "Attempt submitted",
        description: `Scored ${data.attempt.score}/${data.attempt.total}.`,
        tone: "success",
      });
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      submittedRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }

  const answered = answers.filter((answer) => answer >= 0).length;
  const progress = quiz.questions.length ? Math.round((answered / quiz.questions.length) * 100) : 0;
  const urgent = secondsLeft <= 60;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={quiz.title}
      description={result ? undefined : `${quiz.subjectCode} · ${quiz.questions.length} questions · ${quiz.timeLimitMinutes} minutes`}
      footer={
        result ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Done
          </button>
        ) : (
          <>
            <span className="mr-auto text-[11px] text-slate-400 dark:text-zinc-500">
              {answered} of {quiz.questions.length} answered
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={submitting}>
              Leave
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => submit(false)} disabled={submitting}>
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              Submit attempt
            </button>
          </>
        )
      }
    >
      {result ? (
        <div className="space-y-5">
          <div className="border border-slate-200 p-5 text-center dark:border-zinc-800">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-zinc-500">
              Scored attempt
            </p>
            <p className="mt-2 text-[42px] font-semibold leading-none tracking-[-0.04em] text-slate-900 tabular-nums dark:text-white">
              {result.score}
              <span className="text-[22px] font-medium text-slate-400 dark:text-zinc-500">/{result.total}</span>
            </p>
            <p className="mt-2 text-[12.5px] text-slate-500 dark:text-zinc-400">
              {Math.round((result.score / Math.max(1, result.total)) * 100)}% · {formatClock(result.timeTakenSeconds)}{" "}
              taken
            </p>
          </div>

          <div className="flex items-start gap-2.5 border border-slate-200 bg-slate-50 px-3.5 py-3 text-[12px] leading-relaxed text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              The section leaderboard stays locked until this quiz closes. Answers are scored automatically and cannot
              be changed.
            </span>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 dark:divide-zinc-800 dark:border-zinc-800">
            {quiz.questions.map((question, index) => {
              const chosen = result.answers[index];
              const correct = chosen === question.correctIndex;
              return (
                <div key={question.id} className="p-3.5">
                  <div className="flex items-start gap-2">
                    <span
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                        correct
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                          : "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400",
                      )}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-slate-800 dark:text-zinc-200">{question.prompt}</p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                        Correct: {question.options[question.correctIndex]}
                      </p>
                      {!correct ? (
                        <p className="mt-0.5 text-[11px] text-rose-600 dark:text-rose-400">
                          Your answer: {chosen >= 0 ? question.options[chosen] : "Not answered"}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex items-center gap-2 text-[11.5px] text-slate-500 dark:text-zinc-400">
              <span
                className={cn(
                  "inline-flex h-6 items-center gap-1 rounded px-2 font-mono text-[12px] font-semibold tabular-nums",
                  urgent
                    ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-700",
                )}
              >
                <Clock className="h-3 w-3" />
                {formatClock(secondsLeft)}
              </span>
              <span>Time remaining</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
                <span
                  className="block h-full bg-slate-800 transition-[width] dark:bg-zinc-200"
                  style={{ width: `${progress}%` }}
                />
              </span>
              <span className="text-[10.5px] tabular-nums text-slate-400 dark:text-zinc-500">{progress}%</span>
            </div>
          </div>

          {quiz.description ? (
            <p className="text-[12px] leading-relaxed text-slate-500 dark:text-zinc-400">{quiz.description}</p>
          ) : null}

          <div className="space-y-4">
            {quiz.questions.map((question, questionIndex) => (
              <div key={question.id} className="border border-slate-200 p-4 dark:border-zinc-800">
                <p className="text-[13px] font-medium leading-relaxed text-slate-800 dark:text-zinc-200">
                  <span className="mr-2 text-slate-400 tabular-nums dark:text-zinc-500">
                    {String(questionIndex + 1).padStart(2, "0")}
                  </span>
                  {question.prompt}
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {question.options.map((option, optionIndex) => {
                    const selected = answers[questionIndex] === optionIndex;
                    return (
                      <label
                        key={optionIndex}
                        className={cn(
                          "flex cursor-pointer items-center gap-2.5 border px-3 py-2 text-[12.5px] transition-colors",
                          selected
                            ? "border-slate-900 bg-slate-50 text-slate-900 dark:border-zinc-300 dark:bg-zinc-800 dark:text-white"
                            : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-900",
                        )}
                      >
                        <input
                          type="radio"
                          className="h-3.5 w-3.5 accent-zinc-900 dark:accent-white"
                          name={`answer-${question.id}`}
                          checked={selected}
                          onChange={() =>
                            setAnswers((current) =>
                              current.map((value, index) => (index === questionIndex ? optionIndex : value)),
                            )
                          }
                        />
                        <span>{option}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {error ? (
            <div className="flex items-start gap-2 border border-rose-200 bg-rose-50 px-3 py-2.5 text-[12px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
