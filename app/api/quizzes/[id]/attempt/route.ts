import { getCurrentUser } from "@/lib/auth";
import { mutateDb, newId } from "@/lib/db";
import { isQuizLocked } from "@/lib/data";
import { recordAudit } from "@/lib/audit";
import type { QuizAttempt } from "@/lib/types";
import { badRequest, forbidden, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  if (user.role !== "student") return forbidden("Only students can submit quiz attempts.");

  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const answers = Array.isArray(body.answers)
    ? body.answers.map((value) => (Number.isInteger(value) ? Number(value) : -1))
    : [];
  const timeTakenSeconds = Math.max(0, Math.round(Number(body.timeTakenSeconds) || 0));

  const result = mutateDb((db) => {
    const quiz = db.quizzes.find((item) => item.id === id);
    if (!quiz) return { status: "notfound" as const };
    if (quiz.sectionId !== user.sectionId) return { status: "forbidden" as const };
    if (!quiz.published) return { status: "draft" as const };

    const now = Date.now();
    if (quiz.opensAt && now < new Date(quiz.opensAt).getTime()) return { status: "early" as const };
    if (now > new Date(quiz.dueAt).getTime()) return { status: "closed" as const };

    if (db.quizAttempts.some((attempt) => attempt.quizId === quiz.id && attempt.userId === user.id)) {
      return { status: "attempted" as const };
    }

    if (answers.length > quiz.questions.length) {
      return { status: "incomplete" as const };
    }

    const normalized = quiz.questions.map((_, index) => {
      const value = answers[index];
      return Number.isInteger(value) && value >= 0 && value < 4 ? value : -1;
    });

    const score = quiz.questions.reduce(
      (sum, question, index) => sum + (question.correctIndex === normalized[index] ? 1 : 0),
      0,
    );

    const attempt: QuizAttempt = {
      id: newId("att"),
      quizId: quiz.id,
      quizTitle: quiz.title,
      sectionId: quiz.sectionId,
      userId: user.id,
      userName: user.name,
      answers: normalized,
      score,
      total: quiz.questions.length,
      timeTakenSeconds: Math.min(timeTakenSeconds, quiz.timeLimitMinutes * 60),
      submittedAt: new Date().toISOString(),
    };

    db.quizAttempts.push(attempt);
    recordAudit(db, user, {
      action: "quiz.submitted",
      targetType: "submission",
      targetId: attempt.id,
      targetLabel: quiz.title,
      summary: `Scored ${score}/${attempt.total} on a graded quiz.`,
      metadata: { quizId: quiz.id, score, total: attempt.total },
    });

    return { status: "ok" as const, attempt, locked: isQuizLocked(quiz) };
  });

  if (result.status === "notfound") return notFound("Quiz not found.");
  if (result.status === "forbidden") return forbidden("This quiz belongs to another section.");
  if (result.status === "draft") return forbidden("This quiz has not been published yet.");
  if (result.status === "early") return badRequest("This quiz has not opened yet.");
  if (result.status === "closed") return badRequest("The quiz deadline has passed.");
  if (result.status === "attempted") return badRequest("You have already submitted this quiz.");
  if (result.status === "incomplete") return badRequest("Answer every question before submitting.");

  return ok({
    attempt: result.attempt,
    leaderboardLocked: result.locked,
    message: "Attempt submitted and scored.",
  });
}
