import fs from "node:fs/promises";
import path from "node:path";
import { getCurrentUser, canUploadTo } from "@/lib/auth";
import { UPLOADS_DIR, mutateDb, newId } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { getSubjectForUser, getDocumentsForSubject } from "@/lib/data";
import { CATEGORIES, MAX_UPLOAD_BYTES } from "@/lib/constants";
import type { DocCategory, StoredDocument } from "@/lib/types";
import { badRequest, cleanText, created, forbidden, ok, unauthorized } from "@/lib/api";
import { safeFilename, stripFileExtension } from "@/lib/utils";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const url = new URL(request.url);
  const subjectId = url.searchParams.get("subjectId");
  if (!subjectId) return badRequest("A subject is required.");
  const subject = getSubjectForUser(subjectId, user);
  if (!subject) return forbidden();

  return ok({ documents: getDocumentsForSubject(subjectId) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest("Could not read the upload. Please try again.");
  }

  const subjectId = cleanText(form.get("subjectId"), 80);
  const category = cleanText(form.get("category"), 40) as DocCategory;
  const subject = getSubjectForUser(subjectId, user);
  if (!subject) return forbidden("You can only upload to subjects in your section.");
  if (!canUploadTo(user, subject.sectionId)) return forbidden("Your role cannot upload documents here.");
  if (!CATEGORIES.some((item) => item.id === category)) return badRequest("Choose a valid folder category.");

  const file = form.get("file");
  if (!(file instanceof File)) return badRequest("Attach a PDF file to upload.");
  if (file.size === 0) return badRequest("That file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) return badRequest("PDFs must be smaller than 25 MB.");

  const buffer = Buffer.from(await file.arrayBuffer());
  const signature = buffer.subarray(0, 5).toString("latin1");
  if (signature !== "%PDF-") return badRequest("Only valid PDF files can be uploaded.");

  const originalName = safeFilename(file.name || "document.pdf");
  const title = cleanText(form.get("title"), 160) || stripFileExtension(originalName);
  const description = cleanText(form.get("description"), 400);
  const pagesRaw = Number(cleanText(form.get("pages"), 8));
  const pages = Number.isFinite(pagesRaw) && pagesRaw > 0 && pagesRaw < 5000 ? Math.round(pagesRaw) : 1;

  const id = newId("doc");
  const storedName = `${id}.pdf`;
  await fs.writeFile(path.join(UPLOADS_DIR, storedName), buffer);

  const document: StoredDocument = {
    id,
    subjectId,
    sectionId: subject.sectionId,
    category,
    title: title || "Untitled document",
    description: description || undefined,
    filename: originalName.toLowerCase().endsWith(".pdf") ? originalName : `${originalName}.pdf`,
    storedName,
    size: buffer.byteLength,
    pages,
    uploaderId: user.id,
    uploaderName: user.name,
    uploaderRole: user.role,
    views: 0,
    downloads: 0,
    createdAt: new Date().toISOString(),
  };

  mutateDb((db) => {
    db.documents.push(document);
    recordAudit(db, user, {
      action: "document.uploaded",
      targetType: "document",
      targetId: document.id,
      targetLabel: document.title,
      summary: `Uploaded a new PDF to ${subject.code}.`,
      metadata: { category, size: document.size, subject: subject.code },
    });
  });

  return created({ document });
}
