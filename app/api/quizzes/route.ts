import { getCurrentUser } from "@/lib/auth";
import { getDb, mutateDb, newId } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { getQuizForUser, getQuizzesForUser, getQuizStats } from "@/lib/data";
import type { Quiz, QuizQuestion } from "@/lib/types";
import { badRequest, cleanText, created, forbidden, isValidDateString, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

const MAX_QUESTIONS = 30;
const MAX_OPTIONS = 4;

function parseQuestions(input: unknown): QuizQuestion[] | string {
  if (!Array.isArray(input)) return "Add at least one question.";
  if (input.length < 1) return "Add at least one question.";
  if (input.length > MAX_QUESTIONS) return `A quiz can hold at most ${MAX_QUESTIONS} questions.`;

  const questions: QuizQuestion[] = [];
  for (const raw of input) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const prompt = cleanText(item.prompt, 500);
    const options = Array.isArray(item.options)
      ? item.options.map((option) => cleanText(option, 240)).filter(Boolean).slice(0, MAX_OPTIONS)
      : [];
    const correctIndex = Number(item.correctIndex);

    if (prompt.length < 3) return "Every question needs a prompt.";
    if (options.length !== MAX_OPTIONS) return "Every question needs exactly four options.";
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= MAX_OPTIONS) {
      return "Mark the correct option for every question.";
    }

    questions.push({
      id: newId("q"),
      prompt,
      options,
      correctIndex,
    });
  }

  return questions;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const url = new URL(request.url);
  const subjectId = url.searchParams.get("subjectId") ?? undefined;
  return ok({
    quizzes: getQuizzesForUser(user, { subjectId }),
    stats: getQuizStats(user),
  });
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin" && actor.role !== "teacher") {
    return forbidden("Only faculty and administrators can create quizzes.");
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const title = cleanText(body.title, 140);
  const description = cleanText(body.description, 600);
  const subjectId = cleanText(body.subjectId, 80);
  const subject = getDb().subjects.find((item) => item.id === subjectId);
  if (!subject) return badRequest("Choose a subject for this quiz.");
  if (actor.role === "teacher" && actor.sectionId !== subject.sectionId) {
    return forbidden("Faculty can only create quizzes for their own section.");
  }

  const questions = parseQuestions(body.questions);
  if (typeof questions === "string") return badRequest(questions);

  const timeLimitMinutes = Math.min(180, Math.max(1, Math.round(Number(body.timeLimitMinutes) || 10)));
  if (!isValidDateString(body.dueAt)) return badRequest("Choose a deadline for this quiz.");
  const dueAt = new Date(body.dueAt as string);
  if (dueAt.getTime() <= Date.now()) return badRequest("The deadline must be in the future.");
  const opensAt = isValidDateString(body.opensAt) ? new Date(body.opensAt as string) : undefined;
  if (opensAt && opensAt.getTime() >= dueAt.getTime()) {
    return badRequest("The quiz must open before it closes.");
  }

  if (title.length < 3) return badRequest("Give the quiz a clear title.");

  const quiz: Quiz = {
    id: newId("quiz"),
    sectionId: subject.sectionId,
    subjectId: subject.id,
    title,
    description: description || undefined,
    questions,
    timeLimitMinutes,
    opensAt: opensAt?.toISOString(),
    dueAt: dueAt.toISOString(),
    published: body.published !== false,
    createdBy: actor.id,
    creatorName: actor.name,
    createdAt: new Date().toISOString(),
  };

  mutateDb((record) => {
    record.quizzes.push(quiz);
    recordAudit(record, actor, {
      action: "quiz.created",
      targetType: "quiz",
      targetId: quiz.id,
      targetLabel: quiz.title,
      summary: `Published a ${questions.length}-question quiz for ${subject.code}.`,
      metadata: { questions: questions.length, minutes: timeLimitMinutes },
    });
  });

  return created({ quiz });
}

export async function DELETE(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role === "student" || actor.role === "cr") {
    return forbidden("Only faculty and administrators can remove quizzes.");
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("A quiz id is required.");
  const quiz = getQuizForUser(id, actor);
  if (!quiz) return notFound("Quiz not found.");
  if (actor.role === "teacher" && actor.sectionId !== quiz.sectionId) {
    return forbidden("Faculty can only remove quizzes in their section.");
  }

  mutateDb((record) => {
    record.quizzes = record.quizzes.filter((item) => item.id !== id);
    record.quizAttempts = record.quizAttempts.filter((attempt) => attempt.quizId !== id);
    recordAudit(record, actor, {
      action: "quiz.removed",
      targetType: "quiz",
      targetId: quiz.id,
      targetLabel: quiz.title,
      summary: "Removed a quiz and its attempts.",
    });
  });

  return ok({ ok: true, id });
}
