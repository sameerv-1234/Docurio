import fs from "node:fs/promises";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { UPLOADS_DIR, mutateDb } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { getDocumentForUser } from "@/lib/data";
import { forbidden, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const doc = getDocumentForUser(id, user);
  if (!doc) return notFound("That document no longer exists.");

  const isOwner = doc.uploaderId === user.id;
  const canManage =
    user.role === "admin" ||
    (user.role === "teacher" && user.sectionId === doc.sectionId) ||
    isOwner;

  if (!canManage) return forbidden("You can only remove documents you uploaded.");

  mutateDb((db) => {
    db.documents = db.documents.filter((item) => item.id !== id);
    db.annotations = db.annotations.filter((item) => item.documentId !== id);
    recordAudit(db, user, {
      action: "document.removed",
      targetType: "document",
      targetId: doc.id,
      targetLabel: doc.title,
      summary: `Removed a PDF from ${doc.subjectCode}.`,
      metadata: { subject: doc.subjectCode },
    });
  });

  await fs.unlink(path.join(UPLOADS_DIR, doc.storedName)).catch(() => undefined);

  return ok({ ok: true, id });
}
