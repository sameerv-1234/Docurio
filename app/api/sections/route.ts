import { getCurrentUser } from "@/lib/auth";
import { getDb, mutateDb, newId } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import type { Section } from "@/lib/types";
import { badRequest, cleanText, created, forbidden, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

function parseSemester(input: unknown, fallback: number): number {
  const value = Number(input);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(12, Math.max(1, Math.round(value)));
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const db = getDb();
  return ok({
    sections: db.sections.map((section) => ({
      ...section,
      userCount: db.users.filter((person) => person.sectionId === section.id).length,
      subjectCount: db.subjects.filter((subject) => subject.sectionId === section.id).length,
    })),
  });
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin") return forbidden("Only administrators can create sections.");

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const name = cleanText(body.name, 100);
  const code = cleanText(body.code, 20).toUpperCase();
  const program = cleanText(body.program, 120);
  const semester = parseSemester(body.semester, 1);

  if (name.length < 3) return badRequest("Enter a section name.");
  if (code.length < 2) return badRequest("Add a short section code, e.g. CSE-3A.");
  if (getDb().sections.some((section) => section.code.toLowerCase() === code.toLowerCase())) {
    return badRequest("A section with that code already exists.");
  }

  const section: Section = {
    id: newId("sec"),
    name,
    code,
    program: program || "General programme",
    semester,
    createdAt: new Date().toISOString(),
  };

  mutateDb((db) => {
    db.sections.push(section);
    recordAudit(db, actor, {
      action: "section.created",
      targetType: "section",
      targetId: section.id,
      targetLabel: section.code,
      summary: `Created ${section.name}.`,
      metadata: { program: section.program, semester: section.semester },
    });
  });

  return created({ section });
}

export async function PATCH(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin" && actor.role !== "teacher") {
    return forbidden("Only faculty and administrators can update section structure.");
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const id = cleanText(body.id, 80);
  if (!id) return badRequest("A section id is required.");
  if (actor.role === "teacher" && actor.sectionId !== id) {
    return forbidden("Faculty can only update their own section.");
  }

  const db = getDb();
  const section = db.sections.find((item) => item.id === id);
  if (!section) return notFound("Section not found.");

  const name = cleanText(body.name, 100);
  const code = cleanText(body.code, 20).toUpperCase();
  const program = cleanText(body.program, 120);
  const semester = body.semester !== undefined ? parseSemester(body.semester, section.semester) : section.semester;

  if (name.length > 0 && name.length < 3) return badRequest("Enter a section name.");
  if (code.length > 0 && code.length < 2) return badRequest("Add a short section code.");
  if (code && db.sections.some((item) => item.id !== id && item.code.toLowerCase() === code.toLowerCase())) {
    return badRequest("A section with that code already exists.");
  }

  const updated = mutateDb((record) => {
    const target = record.sections.find((item) => item.id === id);
    if (!target) return null;
    if (name) target.name = name;
    if (code) target.code = code;
    if (program) target.program = program;
    if (body.semester !== undefined) target.semester = semester;

    recordAudit(record, actor, {
      action: "section.updated",
      targetType: "section",
      targetId: target.id,
      targetLabel: target.code,
      summary: "Updated semester and course structure.",
      metadata: { program: target.program, semester: target.semester },
    });
    return target;
  });

  return ok({ section: updated });
}

export async function DELETE(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin") return forbidden("Only administrators can remove sections.");

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("A section id is required.");

  const db = getDb();
  const section = db.sections.find((item) => item.id === id);
  if (!section) return notFound("Section not found.");
  if (db.users.some((person) => person.sectionId === id)) {
    return badRequest("Reassign or remove the people in this section first.");
  }
  if (db.subjects.some((subject) => subject.sectionId === id)) {
    return badRequest("Remove the subjects in this section first.");
  }

  mutateDb((record) => {
    record.sections = record.sections.filter((item) => item.id !== id);
    recordAudit(record, actor, {
      action: "section.removed",
      targetType: "section",
      targetId: section.id,
      targetLabel: section.code,
      summary: `Removed ${section.name}.`,
    });
  });

  return ok({ ok: true, id });
}
