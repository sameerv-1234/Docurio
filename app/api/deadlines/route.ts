import { getCurrentUser } from "@/lib/auth";
import { getDb, mutateDb, newId } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { getDeadlines } from "@/lib/data";
import type { Deadline, Role } from "@/lib/types";
import { badRequest, cleanText, created, forbidden, isValidDateString, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

const ALLOWED_ROLES: Role[] = ["admin", "teacher", "cr"];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return ok({ deadlines: getDeadlines(user.sectionId, { includePast: true }) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  if (!ALLOWED_ROLES.includes(user.role)) return forbidden("Students cannot publish class deadlines.");
  if (!user.sectionId && user.role !== "admin") return forbidden("Your account is not assigned to a section.");

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const title = cleanText(body.title, 140);
  const description = cleanText(body.description, 500);
  const subjectId = cleanText(body.subjectId, 80) || undefined;
  const dueAt = body.dueAt;

  if (title.length < 3) return badRequest("Give the deadline a clear title.");
  if (!isValidDateString(dueAt)) return badRequest("Choose a valid due date.");
  if (new Date(dueAt).getTime() < Date.now() - 60_000) return badRequest("The due date must be in the future.");

  const db = getDb();
  let sectionId = user.sectionId;

  if (user.role === "admin") {
    const requested = cleanText(body.sectionId, 80);
    sectionId = requested || user.sectionId;
    if (!sectionId) return badRequest("Choose a section for this deadline.");
  }

  if (!sectionId || !db.sections.some((section) => section.id === sectionId)) {
    return badRequest("That section no longer exists.");
  }

  if (subjectId) {
    const subject = db.subjects.find((item) => item.id === subjectId);
    if (!subject || subject.sectionId !== sectionId) return badRequest("Choose a subject from this section.");
  }

  const deadline: Deadline = {
    id: newId("dl"),
    sectionId,
    subjectId,
    title,
    description: description || undefined,
    dueAt: new Date(dueAt).toISOString(),
    createdBy: user.id,
    creatorName: user.name,
    creatorRole: user.role,
    mandatory: true,
    createdAt: new Date().toISOString(),
  };

  mutateDb((record) => {
    record.deadlines.push(deadline);
    recordAudit(record, user, {
      action: "deadline.created",
      targetType: "deadline",
      targetId: deadline.id,
      targetLabel: deadline.title,
      summary: `Published a class deadline for ${record.sections.find((section) => section.id === sectionId)?.code ?? sectionId}.`,
      metadata: { dueAt: deadline.dueAt, subject: subjectId ?? "general" },
    });
  });

  return created({ deadline });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("A deadline id is required.");

  const deadline = getDb().deadlines.find((item) => item.id === id);
  if (!deadline) return notFound("That deadline no longer exists.");

  const canDelete =
    user.role === "admin" ||
    deadline.createdBy === user.id ||
    (user.role === "teacher" && user.sectionId === deadline.sectionId);

  if (!canDelete) return forbidden("Only faculty can remove class deadlines.");

  mutateDb((db) => {
    db.deadlines = db.deadlines.filter((item) => item.id !== id);
    recordAudit(db, user, {
      action: "deadline.removed",
      targetType: "deadline",
      targetId: deadline.id,
      targetLabel: deadline.title,
      summary: "Removed a class deadline.",
    });
  });

  return ok({ ok: true, id });
}
