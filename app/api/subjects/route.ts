import { getCurrentUser } from "@/lib/auth";
import { getDb, mutateDb, newId } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { SUBJECT_COLORS } from "@/lib/constants";
import type { Subject } from "@/lib/types";
import { badRequest, cleanText, created, forbidden, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const db = getDb();
  const subjects =
    user.role === "admin" ? db.subjects : db.subjects.filter((subject) => subject.sectionId === user.sectionId);
  return ok({ subjects });
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin" && actor.role !== "teacher") {
    return forbidden("Only faculty and administrators can add subjects.");
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const name = cleanText(body.name, 120);
  const code = cleanText(body.code, 20).toUpperCase();
  const sectionId = actor.role === "admin" ? cleanText(body.sectionId, 80) : actor.sectionId;
  const color = SUBJECT_COLORS.some((item) => item.id === body.color) ? String(body.color) : "slate";

  if (name.length < 2) return badRequest("Enter a subject name.");
  if (code.length < 2) return badRequest("Add a short subject code.");
  if (!sectionId) return badRequest("Choose a section for this subject.");

  const db = getDb();
  if (!db.sections.some((section) => section.id === sectionId)) return badRequest("That section does not exist.");
  if (db.subjects.some((subject) => subject.sectionId === sectionId && subject.code === code)) {
    return badRequest("That subject code already exists in this section.");
  }

  const subject: Subject = {
    id: newId("sub"),
    name,
    code,
    sectionId,
    color,
    createdAt: new Date().toISOString(),
  };

  mutateDb((record) => {
    record.subjects.push(subject);
    recordAudit(record, actor, {
      action: "subject.created",
      targetType: "subject",
      targetId: subject.id,
      targetLabel: `${subject.code} · ${subject.name}`,
      summary: "Added a subject to the section curriculum.",
      metadata: { section: record.sections.find((item) => item.id === sectionId)?.code ?? sectionId },
    });
  });

  return created({ subject });
}

export async function PATCH(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin" && actor.role !== "teacher") {
    return forbidden("Only faculty and administrators can edit subjects.");
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const id = cleanText(body.id, 80);
  if (!id) return badRequest("A subject id is required.");
  const db = getDb();
  const subject = db.subjects.find((item) => item.id === id);
  if (!subject) return notFound("Subject not found.");
  if (actor.role === "teacher" && actor.sectionId !== subject.sectionId) {
    return forbidden("Faculty can only edit subjects in their section.");
  }

  const name = cleanText(body.name, 120);
  const code = cleanText(body.code, 20).toUpperCase();
  const color = SUBJECT_COLORS.some((item) => item.id === body.color) ? String(body.color) : undefined;

  if (name && name.length < 2) return badRequest("Enter a subject name.");
  if (code && code.length < 2) return badRequest("Add a short subject code.");
  if (code && db.subjects.some((item) => item.id !== id && item.sectionId === subject.sectionId && item.code === code)) {
    return badRequest("That subject code already exists in this section.");
  }

  const updated = mutateDb((record) => {
    const target = record.subjects.find((item) => item.id === id);
    if (!target) return null;
    if (name) target.name = name;
    if (code) target.code = code;
    if (color) target.color = color;
    recordAudit(record, actor, {
      action: "subject.updated",
      targetType: "subject",
      targetId: target.id,
      targetLabel: `${target.code} · ${target.name}`,
      summary: "Updated subject details.",
    });
    return target;
  });

  return ok({ subject: updated });
}

export async function DELETE(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("A subject id is required.");

  const db = getDb();
  const subject = db.subjects.find((item) => item.id === id);
  if (!subject) return notFound("Subject not found.");

  const canManage =
    actor.role === "admin" || (actor.role === "teacher" && actor.sectionId === subject.sectionId);
  if (!canManage) return forbidden("You cannot remove this subject.");
  if (db.documents.some((document) => document.subjectId === id)) {
    return badRequest("Remove the documents in this subject first.");
  }

  mutateDb((record) => {
    record.subjects = record.subjects.filter((item) => item.id !== id);
    record.quizzes = record.quizzes.filter((quiz) => quiz.subjectId !== id);
    recordAudit(record, actor, {
      action: "subject.removed",
      targetType: "subject",
      targetId: subject.id,
      targetLabel: `${subject.code} · ${subject.name}`,
      summary: "Removed a subject from the curriculum.",
    });
  });

  return ok({ ok: true, id });
}
