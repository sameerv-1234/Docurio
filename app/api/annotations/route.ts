import { getCurrentUser } from "@/lib/auth";
import { getDb, mutateDb, newId } from "@/lib/db";
import { getDocumentForUser } from "@/lib/data";
import type { Annotation, HighlightRect } from "@/lib/types";
import { badRequest, cleanText, created, forbidden, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

const ALLOWED_COLORS = new Set(["#fbbf24", "#a3e635", "#38bdf8", "#f472b6", "#a78bfa"]);

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function parseRects(input: unknown): HighlightRect[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((rect): rect is Record<string, number> => !!rect && typeof rect === "object")
    .map((rect) => ({
      x: clamp01(Number(rect.x) || 0),
      y: clamp01(Number(rect.y) || 0),
      w: clamp01(Number(rect.w) || 0),
      h: clamp01(Number(rect.h) || 0),
    }))
    .filter((rect) => rect.w > 0.001 && rect.h > 0.001)
    .slice(0, 40);
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const docId = new URL(request.url).searchParams.get("documentId");
  if (!docId) return badRequest("A document is required.");
  const doc = getDocumentForUser(docId, user);
  if (!doc) return notFound("Document not found.");

  const annotations = getDb()
    .annotations.filter((annotation) => annotation.documentId === doc.id)
    .filter((annotation) => {
      if (user.role === "admin") return true;
      if (annotation.userId === user.id) return true;
      return annotation.isPublic;
    })
    .sort((a, b) => a.page - b.page);

  return ok({ annotations });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const documentId = cleanText(body.documentId, 80);
  const doc = getDocumentForUser(documentId, user);
  if (!doc) return notFound("Document not found.");

  const type = body.type === "note" ? "note" : body.type === "highlight" ? "highlight" : null;
  if (!type) return badRequest("Unknown annotation type.");

  const page = Number(body.page);
  if (!Number.isFinite(page) || page < 1 || page > 2000) return badRequest("Invalid page number.");

  const color = ALLOWED_COLORS.has(String(body.color)) ? String(body.color) : "#fbbf24";
  const quote = cleanText(body.quote, 1200);
  const note = cleanText(body.note, 2000);
  const wantsPublic = body.isPublic === true || body.isPublic === "true";
  const isPublic = user.role === "teacher" || user.role === "admin" ? wantsPublic : false;

  let rects: HighlightRect[] = [];
  let x: number | undefined;
  let y: number | undefined;

  if (type === "highlight") {
    rects = parseRects(body.rects);
    if (!rects.length) return badRequest("Select some text before highlighting.");
  } else {
    x = clamp01(Number(body.x) || 0);
    y = clamp01(Number(body.y) || 0);
    if (!note) return badRequest("Write something in your sticky note first.");
  }

  const now = new Date().toISOString();
  const annotation: Annotation = {
    id: newId("ann"),
    documentId,
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    type,
    page: Math.round(page),
    rects: type === "highlight" ? rects : undefined,
    x,
    y,
    color,
    quote: quote || undefined,
    note: note || undefined,
    isPublic,
    createdAt: now,
    updatedAt: now,
  };

  mutateDb((db) => {
    db.annotations.push(annotation);
  });

  return created({ annotation });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const id = cleanText(body.id, 80);
  const existing = getDb().annotations.find((annotation) => annotation.id === id);
  if (!existing) return notFound("Annotation not found.");
  if (existing.userId !== user.id && user.role !== "admin") {
    return forbidden("You can only edit your own annotations.");
  }

  const isOwner = existing.userId === user.id;
  if (body.isPublic !== undefined && !isOwner) return forbidden("Only the author can change visibility.");
  if ((user.role === "student" || user.role === "cr") && body.isPublic === true) {
    return forbidden("Student annotations are always private.");
  }

  const updated = mutateDb((db) => {
    const record = db.annotations.find((annotation) => annotation.id === id);
    if (!record) return null;
    if (body.isPublic !== undefined) record.isPublic = body.isPublic === true;
    if (body.note !== undefined) record.note = cleanText(body.note, 2000) || undefined;
    if (body.color !== undefined && ALLOWED_COLORS.has(String(body.color))) record.color = String(body.color);
    record.updatedAt = new Date().toISOString();
    return record;
  });

  return ok({ annotation: updated });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("Annotation id is required.");

  const existing = getDb().annotations.find((annotation) => annotation.id === id);
  if (!existing) return notFound("Annotation not found.");
  if (existing.userId !== user.id && user.role !== "admin") {
    return forbidden("You can only remove your own annotations.");
  }

  mutateDb((db) => {
    db.annotations = db.annotations.filter((annotation) => annotation.id !== id);
  });

  return ok({ ok: true, id });
}
